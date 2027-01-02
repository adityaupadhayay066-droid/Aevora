'use strict';

const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const {
  Booking,
  HotelReservation,
  TransportBooking,
  Transaction,
  PaymentLog,
  User,
  sequelize,
} = require('../../models');
const {
  transitionBookingState,
  BOOKING_STATUSES,
  PAYMENT_STATUSES,
} = require('../bookingLifecycleService');
const { processBookingConfirmationSideEffects } = require('../bookingConfirmationService');
const {
  assertMockGatewayAllowed,
  validateMockMethod,
  validateBookingForMockPayment,
} = require('./PaymentValidationService');
const { MOCK_STATUSES, deriveMockStatus } = require('./PaymentStateService');
const { executeScenario } = require('./PaymentSimulator');
const MockAuthOtpService = require('./MockAuthOtpService');

const SESSION_TTL_MS = 5 * 60 * 1000; // 5-minute simulated checkout window

// Stores non-rail entity sessions (HotelReservation / TransportBooking) whose FKs live in their own tables
const entityMockSessions = new Map();
const entityIdempotencyIndex = new Map();

function generateMockId(prefix) {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

function getSessionExpiry(txn) {
  const base = txn?.created_at ? new Date(txn.created_at).getTime() : Date.now();
  return new Date(base + SESSION_TTL_MS).toISOString();
}

function isSessionExpired(txn) {
  if (!txn) return false;
  const createdMs = txn.created_at ? new Date(txn.created_at).getTime() : Date.now();
  return Date.now() - createdMs > SESSION_TTL_MS;
}

async function recordMockPaymentLog({ userId, eventType, paymentMethod, detailsObj, transaction }) {
  try {
    await PaymentLog.create(
      {
        user_id: Number(userId),
        event_type: String(eventType),
        payment_method: paymentMethod ? String(paymentMethod) : null,
        details: JSON.stringify(detailsObj || {}),
      },
      transaction ? { transaction } : undefined
    );
  } catch (err) {
    console.warn('[MockPaymentService] PaymentLog write warning:', err.message);
  }
}

async function resolveHotelOrTransportTarget({ hotelReservationId, transportBookingId, user }) {
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  if (hotelReservationId) {
    const raw = String(hotelReservationId).trim();
    const isInt = Number.isInteger(Number(raw)) && Number(raw) > 0;
    const hr = await HotelReservation.findOne({
      where: isInt ? { id: Number(raw) } : { reservation_code: raw },
    });
    if (!hr) {
      const err = new Error('Hotel reservation not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!isAdmin && Number(hr.user_id) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this hotel reservation.');
      err.statusCode = 403;
      throw err;
    }
    const statusUpper = String(hr.status || '').toUpperCase();
    if (statusUpper === 'CANCELLED') {
      const err = new Error('Cannot initiate payment for a cancelled hotel reservation.');
      err.statusCode = 400;
      throw err;
    }
    if (String(hr.payment_status || '').toUpperCase() === 'PAID') {
      const err = new Error('This hotel reservation has already been paid.');
      err.statusCode = 400;
      throw err;
    }
    const amount = Number(Number(hr.grand_total || 0).toFixed(2));
    if (!Number.isFinite(amount) || amount <= 0) {
      const err = new Error('Invalid authoritative hotel reservation total.');
      err.statusCode = 400;
      throw err;
    }
    return {
      entityType: 'HOTEL',
      entityId: hr.id,
      entityRef: hr.reservation_code,
      amount,
      record: hr,
    };
  }

  if (transportBookingId) {
    const tb = await TransportBooking.findByPk(Number(transportBookingId));
    if (!tb) {
      const err = new Error('Transport booking not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!isAdmin && Number(tb.user_id) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this transport booking.');
      err.statusCode = 403;
      throw err;
    }
    if (tb.booking_status === 'Cancelled') {
      const err = new Error('Cannot pay for a cancelled transport booking.');
      err.statusCode = 400;
      throw err;
    }
    if (tb.payment_status === 'Paid') {
      const err = new Error('This transport booking has already been paid.');
      err.statusCode = 400;
      throw err;
    }
    const amount = Number(Number(tb.total_amount || 0).toFixed(2));
    if (!Number.isFinite(amount) || amount <= 0) {
      const err = new Error('Invalid authoritative transport fare.');
      err.statusCode = 400;
      throw err;
    }
    return {
      entityType: 'TRANSPORT',
      entityId: tb.id,
      entityRef: tb.booking_reference,
      amount,
      record: tb,
    };
  }

  return null;
}

function buildEntitySessionPayload(sess, reused = false) {
  return {
    payment_id: sess.paymentId,
    order_id: sess.orderId,
    gateway_payment_id: sess.gatewayPaymentId,
    booking_id: sess.entityType === 'BOOKING' ? sess.entityId : null,
    hotel_reservation_id: sess.entityType === 'HOTEL' ? sess.entityId : null,
    transport_booking_id: sess.entityType === 'TRANSPORT' ? sess.entityId : null,
    entity_type: sess.entityType,
    booking_reference: sess.entityRef,
    amount: Number(sess.amount),
    currency: 'INR',
    payment_method: sess.paymentMethod,
    status: deriveMockStatus(
      sess.entityType === 'HOTEL'
        ? {
            booking_status: sess.status === 'Success' ? 'Confirmed' : 'Pending',
            payment_status: sess.status === 'Success' ? 'Paid' : 'Unpaid',
          }
        : null,
      { status: sess.status }
    ),
    mock_status: deriveMockStatus(null, { status: sess.status }),
    expires_at: new Date(sess.createdAt + SESSION_TTL_MS).toISOString(),
    demo_mode: true,
    reused,
    demo_qr_payload: `aveora-demo://simulated-upi?ref=${encodeURIComponent(sess.paymentId)}&amount=${Number(sess.amount)}`,
  };
}

/**
 * Create (or idempotently reuse) a backend-authoritative mock payment session.
 */
async function createMockPaymentSession({
  bookingId = null,
  hotelReservationId = null,
  transportBookingId = null,
  user,
  paymentMethod,
  idempotencyKey = null,
}) {
  assertMockGatewayAllowed();
  const normalizedMethod = validateMockMethod(paymentMethod || 'MOCK_CARD');

  // Non-rail entities (HotelReservation or TransportBooking)
  if (!bookingId && (hotelReservationId || transportBookingId)) {
    const target = await resolveHotelOrTransportTarget({
      hotelReservationId,
      transportBookingId,
      user,
    });

    if (idempotencyKey) {
      const existingPid = entityIdempotencyIndex.get(`${user.id}:${String(idempotencyKey)}`);
      const existingSess = existingPid ? entityMockSessions.get(existingPid) : null;
      if (existingSess && Date.now() - existingSess.createdAt <= SESSION_TTL_MS) {
        return buildEntitySessionPayload(existingSess, true);
      }
    }

    for (const s of entityMockSessions.values()) {
      if (
        s.entityType === target.entityType &&
        Number(s.entityId) === Number(target.entityId) &&
        Number(s.userId) === Number(user.id) &&
        ['Pending', 'Authentication Required', 'Authenticated'].includes(s.status)
      ) {
        if (Date.now() - s.createdAt <= SESSION_TTL_MS) {
          if (s.paymentMethod !== normalizedMethod) {
            MockAuthOtpService.consumeChallenge(s.paymentId);
            s.paymentMethod = normalizedMethod;
            s.status = 'Pending';
            s.signature = null;
          }
          return buildEntitySessionPayload(s, true);
        }
        MockAuthOtpService.consumeChallenge(s.paymentId);
        s.status = 'Expired';
      }
    }

    const paymentId = generateMockId(target.entityType === 'HOTEL' ? 'AVM-HTL' : 'AVM-TRN');
    const orderId = generateMockId('AVM-ORD');
    const sess = {
      paymentId,
      orderId,
      gatewayPaymentId: null,
      entityType: target.entityType,
      entityId: target.entityId,
      entityRef: target.entityRef,
      userId: Number(user.id),
      amount: target.amount,
      paymentMethod: normalizedMethod,
      status: 'Pending',
      signature: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    entityMockSessions.set(paymentId, sess);
    if (idempotencyKey) {
      entityIdempotencyIndex.set(`${user.id}:${String(idempotencyKey)}`, paymentId);
    }

    await recordMockPaymentLog({
      userId: user.id,
      eventType: 'MOCK_SESSION_CREATED',
      paymentMethod: normalizedMethod,
      detailsObj: {
        mode: 'DEMO_SIMULATION',
        entity_type: target.entityType,
        entity_id: target.entityId,
        payment_id: paymentId,
        order_id: orderId,
        amount: target.amount,
      },
    });

    return buildEntitySessionPayload(sess, false);
  }

  // Default Booking path (rail bookings persisted in `transactions` + `bookings`)
  const result = await sequelize.transaction(async (t) => {
    const booking = await Booking.findByPk(bookingId, {
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    const authoritativeAmount = validateBookingForMockPayment(booking, user);

    if (idempotencyKey) {
      const existingByKey = await Transaction.findOne({
        where: { idempotency_key: String(idempotencyKey), user_id: user.id },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (existingByKey) {
        return { booking, transaction: existingByKey, reused: true };
      }
    }

    const existingPending = await Transaction.findOne({
      where: {
        booking_id: booking.id,
        user_id: user.id,
        status: ['Pending', 'Authentication Required', 'Authenticated'],
      },
      order: [['created_at', 'DESC']],
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (existingPending && !isSessionExpired(existingPending)) {
      if (existingPending.payment_method !== normalizedMethod) {
        MockAuthOtpService.consumeChallenge(existingPending.transaction_id);
        await existingPending.update({ payment_method: normalizedMethod, status: 'Pending', signature: null }, { transaction: t });
      }
      return { booking, transaction: existingPending, reused: true };
    }

    if (existingPending && isSessionExpired(existingPending)) {
      MockAuthOtpService.consumeChallenge(existingPending.transaction_id);
      await existingPending.update({ status: 'Expired' }, { transaction: t });
    }

    const txn = await Transaction.create(
      {
        booking_id: booking.id,
        user_id: user.id,
        transaction_id: generateMockId('AVM-TXN'),
        order_id: generateMockId('AVM-ORD'),
        amount: authoritativeAmount,
        currency: 'INR',
        payment_method: normalizedMethod,
        status: 'Pending',
        idempotency_key: idempotencyKey ? String(idempotencyKey) : null,
      },
      { transaction: t }
    );

    await recordMockPaymentLog({
      userId: user.id,
      eventType: 'MOCK_SESSION_CREATED',
      paymentMethod: normalizedMethod,
      detailsObj: {
        mode: 'DEMO_SIMULATION',
        booking_id: booking.id,
        payment_id: txn.transaction_id,
        order_id: txn.order_id,
        amount: authoritativeAmount,
      },
      transaction: t,
    });

    return { booking, transaction: txn, reused: false };
  });

  return {
    payment_id: result.transaction.transaction_id,
    order_id: result.transaction.order_id,
    booking_id: result.booking.id,
    booking_reference: result.booking.booking_reference,
    amount: Number(result.transaction.amount),
    currency: result.transaction.currency || 'INR',
    payment_method: result.transaction.payment_method,
    status: deriveMockStatus(result.booking, result.transaction),
    expires_at: getSessionExpiry(result.transaction),
    demo_mode: true,
    reused: result.reused,
    demo_qr_payload: `aveora-demo://simulated-upi?ref=${encodeURIComponent(result.transaction.transaction_id)}&amount=${Number(result.transaction.amount)}`,
  };
}

/**
 * Retrieve mock payment status (auto-expiring stale pending sessions).
 */
async function getMockPaymentStatus({ paymentId, user }) {
  assertMockGatewayAllowed();
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }
    if (['Pending', 'Authentication Required', 'Authenticated'].includes(sess.status) && Date.now() - sess.createdAt > SESSION_TTL_MS) {
      MockAuthOtpService.consumeChallenge(sess.paymentId);
      sess.status = 'Expired';
    }
    return buildEntitySessionPayload(sess, false);
  }

  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Mock payment session not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this payment session.');
    err.statusCode = 403;
    throw err;
  }

  if (['Pending', 'Authentication Required', 'Authenticated'].includes(txn.status) && isSessionExpired(txn)) {
    MockAuthOtpService.consumeChallenge(txn.transaction_id);
    await txn.update({ status: 'Expired' });
  }

  const booking = await Booking.findByPk(txn.booking_id);
  return {
    payment_id: txn.transaction_id,
    order_id: txn.order_id,
    gateway_payment_id: txn.payment_id,
    booking_id: txn.booking_id,
    booking_reference: booking?.booking_reference,
    amount: Number(txn.amount),
    currency: txn.currency || 'INR',
    payment_method: txn.payment_method,
    mock_status: deriveMockStatus(booking, txn),
    booking_status: booking?.booking_status,
    payment_status: booking?.payment_status,
    expires_at: getSessionExpiry(txn),
    demo_mode: true,
    created_at: txn.created_at,
  };
}

/**
 * Initiate simulated bank/UPI authentication (Card OTP, UPI Demo PIN, or Bank Auth) for a payment session.
 */
async function initiateMockPaymentAuth({
  paymentId,
  user,
  paymentMethod = null,
  targetLabel = null,
  ttlMs,
  cooldownMs,
  maxAttempts,
  customTestCode,
}) {
  assertMockGatewayAllowed();
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  // Entity session path (Hotel / Transport)
  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }
    if (sess.status === 'Success') {
      const err = new Error('This reservation has already been paid.');
      err.statusCode = 409;
      throw err;
    }
    if (Date.now() - sess.createdAt > SESSION_TTL_MS || sess.status === 'Expired') {
      sess.status = 'Expired';
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
    }
    const nextMethod = paymentMethod ? validateMockMethod(paymentMethod) : sess.paymentMethod;
    if (nextMethod === 'TRAVEL_WALLET') {
      const err = new Error('Internal Aveora Wallet spending does not require bank OTP authentication.');
      err.statusCode = 400;
      throw err;
    }
    sess.paymentMethod = nextMethod;
    sess.status = 'Authentication Required';
    sess.signature = null;
    sess.updatedAt = Date.now();

    const challenge = MockAuthOtpService.initiateChallenge({
      sessionId: sess.paymentId,
      userId: sess.userId,
      method: nextMethod,
      amount: sess.amount,
      targetLabel,
      ttlMs,
      cooldownMs,
      maxAttempts,
      customTestCode,
    });

    await recordMockPaymentLog({
      userId: user.id,
      eventType: 'MOCK_AUTH_INITIATED',
      paymentMethod: nextMethod,
      detailsObj: { mode: 'DEMO_SIMULATION', entity_type: sess.entityType, entity_id: sess.entityId, payment_id: sess.paymentId, challenge_id: challenge.challenge_id },
    });

    return {
      payment_id: sess.paymentId,
      order_id: sess.orderId,
      mock_status: MOCK_STATUSES.AUTHENTICATION_REQUIRED,
      challenge,
    };
  }

  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Mock payment session not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this payment session.');
    err.statusCode = 403;
    throw err;
  }

  const booking = await Booking.findByPk(txn.booking_id);
  if (!booking) {
    const err = new Error('Associated reservation not found.');
    err.statusCode = 404;
    throw err;
  }

  if (txn.status === 'Success' || booking.payment_status === 'Paid') {
    const err = new Error('This reservation has already been paid.');
    err.statusCode = 409;
    throw err;
  }

  if (isSessionExpired(txn) || txn.status === 'Expired') {
    await txn.update({ status: 'Expired' });
    const err = new Error('Payment session expired. Please start a new payment attempt.');
    err.statusCode = 400;
    throw err;
  }

  const nextMethod = paymentMethod ? validateMockMethod(paymentMethod) : txn.payment_method;
  if (nextMethod === 'TRAVEL_WALLET') {
    const err = new Error('Internal Aveora Wallet spending does not require bank OTP authentication.');
    err.statusCode = 400;
    throw err;
  }

  await txn.update({ payment_method: nextMethod, status: 'Authentication Required', signature: null });

  const challenge = MockAuthOtpService.initiateChallenge({
    sessionId: txn.transaction_id,
    userId: txn.user_id,
    method: nextMethod,
    amount: Number(txn.amount),
    targetLabel,
    ttlMs,
    cooldownMs,
    maxAttempts,
    customTestCode,
  });

  await recordMockPaymentLog({
    userId: user.id,
    eventType: 'MOCK_AUTH_INITIATED',
    paymentMethod: nextMethod,
    detailsObj: { mode: 'DEMO_SIMULATION', booking_id: booking.id, payment_id: txn.transaction_id, challenge_id: challenge.challenge_id },
  });

  return {
    payment_id: txn.transaction_id,
    order_id: txn.order_id,
    booking_id: booking.id,
    mock_status: MOCK_STATUSES.AUTHENTICATION_REQUIRED,
    challenge,
  };
}

/**
 * Resend simulated OTP/challenge respecting cooldown and invalidating prior code.
 */
async function resendMockPaymentAuth({ paymentId, user, ttlMs, cooldownMs, maxAttempts, customTestCode }) {
  assertMockGatewayAllowed();
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }
    if (sess.status === 'Success') {
      const err = new Error('This payment has already completed.');
      err.statusCode = 409;
      throw err;
    }
    if (Date.now() - sess.createdAt > SESSION_TTL_MS || sess.status === 'Expired') {
      sess.status = 'Expired';
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
    }
    const challenge = MockAuthOtpService.resendChallenge({
      sessionId: sess.paymentId,
      userId: sess.userId,
      ttlMs,
      cooldownMs,
      maxAttempts,
      customTestCode,
    });
    sess.status = 'Authentication Required';
    sess.signature = null;
    return { payment_id: sess.paymentId, mock_status: MOCK_STATUSES.AUTHENTICATION_REQUIRED, challenge };
  }

  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Mock payment session not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this payment session.');
    err.statusCode = 403;
    throw err;
  }

  if (txn.status === 'Success') {
    const err = new Error('This payment has already completed.');
    err.statusCode = 409;
    throw err;
  }

  if (isSessionExpired(txn) || txn.status === 'Expired') {
    await txn.update({ status: 'Expired' });
    const err = new Error('Payment session expired. Please start a new payment attempt.');
    err.statusCode = 400;
    throw err;
  }

  const challenge = MockAuthOtpService.resendChallenge({
    sessionId: txn.transaction_id,
    userId: txn.user_id,
    ttlMs,
    cooldownMs,
    maxAttempts,
    customTestCode,
  });

  await txn.update({ status: 'Authentication Required', signature: null });

  return {
    payment_id: txn.transaction_id,
    mock_status: MOCK_STATUSES.AUTHENTICATION_REQUIRED,
    challenge,
  };
}

/**
 * Verify submitted demo OTP / PIN / bank code on the backend before payment capture is unlocked.
 */
async function verifyMockPaymentAuth({ paymentId, user, challengeId = null, code }) {
  assertMockGatewayAllowed();
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }
    if (sess.status === 'Success') {
      const err = new Error('Payment session has already been settled.');
      err.statusCode = 409;
      throw err;
    }
    if (Date.now() - sess.createdAt > SESSION_TTL_MS || sess.status === 'Expired') {
      sess.status = 'Expired';
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
    }

    let authResult;
    try {
      authResult = MockAuthOtpService.verifyChallenge({
        sessionId: sess.paymentId,
        challengeId,
        userId: sess.userId,
        code,
      });
    } catch (err) {
      if (err.code === 'OTP_EXPIRED') sess.status = 'Expired';
      else if (err.code === 'OTP_MAX_ATTEMPTS') sess.status = 'Failed';
      throw err;
    }

    sess.status = 'Authenticated';
    sess.signature = crypto.createHash('sha256').update(authResult.verification_token).digest('hex');
    sess.updatedAt = Date.now();

    await recordMockPaymentLog({
      userId: user.id,
      eventType: 'MOCK_AUTH_SUCCESS',
      paymentMethod: sess.paymentMethod,
      detailsObj: { mode: 'DEMO_SIMULATION', entity_type: sess.entityType, entity_id: sess.entityId, payment_id: sess.paymentId, challenge_id: authResult.challenge_id },
    });

    return {
      success: true,
      payment_id: sess.paymentId,
      mock_status: MOCK_STATUSES.AUTHENTICATION_SUCCESS,
      challenge_id: authResult.challenge_id,
      verification_token: authResult.verification_token,
      demo_mode: true,
    };
  }

  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Mock payment session not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this payment session.');
    err.statusCode = 403;
    throw err;
  }

  if (txn.status === 'Success') {
    const err = new Error('Payment session has already been settled.');
    err.statusCode = 409;
    throw err;
  }

  if (isSessionExpired(txn) || txn.status === 'Expired') {
    await txn.update({ status: 'Expired' });
    const err = new Error('Payment session expired. Please start a new payment attempt.');
    err.statusCode = 400;
    throw err;
  }

  let authResult;
  try {
    authResult = MockAuthOtpService.verifyChallenge({
      sessionId: txn.transaction_id,
      challengeId,
      userId: txn.user_id,
      code,
    });
  } catch (err) {
    if (err.code === 'OTP_EXPIRED') {
      await txn.update({ status: 'Expired' }).catch(() => {});
    } else if (err.code === 'OTP_MAX_ATTEMPTS') {
      await txn.update({ status: 'Failed' }).catch(() => {});
    }
    throw err;
  }

  const tokenDigest = crypto.createHash('sha256').update(authResult.verification_token).digest('hex');
  await txn.update({
    status: 'Authenticated',
    signature: tokenDigest,
  });

  await recordMockPaymentLog({
    userId: user.id,
    eventType: 'MOCK_AUTH_SUCCESS',
    paymentMethod: txn.payment_method,
    detailsObj: { mode: 'DEMO_SIMULATION', booking_id: txn.booking_id, payment_id: txn.transaction_id, challenge_id: authResult.challenge_id },
  });

  return {
    success: true,
    payment_id: txn.transaction_id,
    mock_status: MOCK_STATUSES.AUTHENTICATION_SUCCESS,
    challenge_id: authResult.challenge_id,
    verification_token: authResult.verification_token,
    demo_mode: true,
  };
}

/**
 * Simulate a deterministic payment outcome on the backend inside an atomic DB transaction.
 */
async function simulateMockPaymentOutcome({ paymentId, user, scenario, methodMeta = {}, verificationToken = null }) {
  assertMockGatewayAllowed();

  const scenarioUpper = String(scenario || 'SUCCESS').trim().toUpperCase();
  const isSuccessScenario = scenarioUpper === 'SUCCESS' || scenarioUpper === 'DELAYED_SUCCESS';
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  // Entity path (Hotel / Transport)
  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }
    if (sess.status === 'Success') {
      const err = new Error('Duplicate payment attempt: This reservation has already been paid.');
      err.statusCode = 409;
      throw err;
    }
    if (Date.now() - sess.createdAt > SESSION_TTL_MS || sess.status === 'Expired') {
      MockAuthOtpService.consumeChallenge(sess.paymentId);
      sess.status = 'Expired';
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
    }
    if (isSuccessScenario && sess.paymentMethod !== 'TRAVEL_WALLET') {
      const isAuthed = MockAuthOtpService.hasVerifiedChallenge({
        sessionId: sess.paymentId,
        userId: sess.userId,
        verificationToken,
      });
      if (!isAuthed || !sess.signature) {
        const err = new Error('Authentication required before payment capture. Complete simulated OTP/PIN verification first.');
        err.statusCode = 403;
        throw err;
      }
      if (verificationToken) {
        const digest = crypto.createHash('sha256').update(String(verificationToken)).digest('hex');
        if (digest !== sess.signature) {
          const err = new Error('Invalid authentication verification token for this payment session.');
          err.statusCode = 403;
          throw err;
        }
      }
    }

    sess.status = 'Processing';
    const simResult = await executeScenario(scenario);

    const entityOutcome = await sequelize.transaction(async (t) => {
      if (sess.entityType === 'HOTEL') {
        const hr = await HotelReservation.findByPk(sess.entityId, { lock: t.LOCK.UPDATE, transaction: t });
        if (!hr) {
          const err = new Error('Hotel reservation not found.');
          err.statusCode = 404;
          throw err;
        }
        if (String(hr.payment_status || '').toUpperCase() === 'PAID') {
          const err = new Error('Duplicate payment attempt: Hotel reservation has already been paid.');
          err.statusCode = 409;
          throw err;
        }
        if (simResult.outcome === 'SUCCESS') {
          sess.gatewayPaymentId = generateMockId('AVM-PAY');
          sess.status = 'Success';
          await hr.update(
            {
              payment_status: 'PAID',
              status: 'CONFIRMED',
              payment_method: `${sess.paymentMethod} (SIMULATED)`,
            },
            { transaction: t }
          );
          MockAuthOtpService.consumeChallenge(sess.paymentId);
        } else {
          MockAuthOtpService.consumeChallenge(sess.paymentId);
          sess.status = simResult.txStatus;
          await hr.update(
            {
              payment_status: simResult.txStatus === 'Cancelled' ? 'CANCELLED' : 'FAILED',
              status: 'PENDING',
            },
            { transaction: t }
          );
        }
        await recordMockPaymentLog({
          userId: user.id,
          eventType: `MOCK_PAYMENT_${simResult.outcome}`,
          paymentMethod: sess.paymentMethod,
          detailsObj: {
            mode: 'DEMO_SIMULATION',
            entity_type: 'HOTEL',
            hotel_reservation_id: hr.id,
            reservation_code: hr.reservation_code,
            payment_id: sess.paymentId,
            gateway_payment_id: sess.gatewayPaymentId,
            scenario,
            ...methodMeta,
          },
          transaction: t,
        });
        return { entityStatus: hr.status, paymentStatus: hr.payment_status };
      }

      // TransportBooking
      const tb = await TransportBooking.findByPk(sess.entityId, { lock: t.LOCK.UPDATE, transaction: t });
      if (!tb) {
        const err = new Error('Transport booking not found.');
        err.statusCode = 404;
        throw err;
      }
      if (tb.payment_status === 'Paid') {
        const err = new Error('Duplicate payment attempt: Transport booking has already been paid.');
        err.statusCode = 409;
        throw err;
      }
      if (simResult.outcome === 'SUCCESS') {
        sess.gatewayPaymentId = generateMockId('AVM-PAY');
        sess.status = 'Success';
        await tb.update({ payment_status: 'Paid', booking_status: 'Confirmed' }, { transaction: t });
        MockAuthOtpService.consumeChallenge(sess.paymentId);
      } else {
        MockAuthOtpService.consumeChallenge(sess.paymentId);
        sess.status = simResult.txStatus;
        await tb.update({ payment_status: simResult.txStatus === 'Cancelled' ? 'Cancelled' : 'Failed' }, { transaction: t });
      }
      await recordMockPaymentLog({
        userId: user.id,
        eventType: `MOCK_PAYMENT_${simResult.outcome}`,
        paymentMethod: sess.paymentMethod,
        detailsObj: {
          mode: 'DEMO_SIMULATION',
          entity_type: 'TRANSPORT',
          transport_booking_id: tb.id,
          booking_reference: tb.booking_reference,
          payment_id: sess.paymentId,
          gateway_payment_id: sess.gatewayPaymentId,
          scenario,
          ...methodMeta,
        },
        transaction: t,
      });
      return { entityStatus: tb.booking_status, paymentStatus: tb.payment_status };
    });

    sess.updatedAt = Date.now();
    return {
      success: simResult.outcome === 'SUCCESS',
      payment_id: sess.paymentId,
      gateway_payment_id: sess.gatewayPaymentId,
      order_id: sess.orderId,
      hotel_reservation_id: sess.entityType === 'HOTEL' ? sess.entityId : null,
      transport_booking_id: sess.entityType === 'TRANSPORT' ? sess.entityId : null,
      entity_type: sess.entityType,
      booking_reference: sess.entityRef,
      amount: Number(sess.amount),
      currency: 'INR',
      payment_method: sess.paymentMethod,
      mock_status: simResult.outcome === 'SUCCESS' ? MOCK_STATUSES.CONFIRMED : deriveMockStatus(null, { status: sess.status }),
      booking_status: entityOutcome.entityStatus,
      payment_status: entityOutcome.paymentStatus,
      message: simResult.reason,
      demo_mode: true,
    };
  }

  // Booking path
  const preCheckTxn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (preCheckTxn && Number(preCheckTxn.user_id) === Number(user?.id) && preCheckTxn.status !== 'Success') {
    const canProceedProcessing =
      !isSuccessScenario ||
      preCheckTxn.payment_method === 'TRAVEL_WALLET' ||
      (preCheckTxn.status === 'Authenticated' &&
        Boolean(preCheckTxn.signature) &&
        MockAuthOtpService.hasVerifiedChallenge({
          sessionId: preCheckTxn.transaction_id,
          userId: preCheckTxn.user_id,
          verificationToken,
        }));
    if (canProceedProcessing && preCheckTxn.status !== 'Expired') {
      await preCheckTxn.update({ status: 'Processing' }).catch(() => {});
    }
  }

  const simResult = await executeScenario(scenario);

  const outcome = await sequelize.transaction(async (t) => {
    const txn = await Transaction.findOne({
      where: { transaction_id: String(paymentId) },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!txn) {
      const err = new Error('Mock payment session not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
      const err = new Error('Forbidden: You do not own this payment session.');
      err.statusCode = 403;
      throw err;
    }

    const booking = await Booking.findByPk(txn.booking_id, {
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!booking) {
      const err = new Error('Associated reservation not found.');
      err.statusCode = 404;
      throw err;
    }

    // Prevent duplicate deductions/confirmations on already-paid orders
    if (txn.status === 'Success' || booking.payment_status === 'Paid') {
      const err = new Error('Duplicate payment attempt: This reservation has already been paid.');
      err.statusCode = 409;
      throw err;
    }

    if (isSessionExpired(txn) || txn.status === 'Expired') {
      MockAuthOtpService.consumeChallenge(txn.transaction_id);
      await txn.update({ status: 'Expired' }, { transaction: t });
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
    }

    // Strict backend enforcement: frontend cannot directly mark a payment successful without completed backend auth
    if (isSuccessScenario && txn.payment_method !== 'TRAVEL_WALLET') {
      const isAuthed = MockAuthOtpService.hasVerifiedChallenge({
        sessionId: txn.transaction_id,
        userId: txn.user_id,
        verificationToken,
      });
      if (!isAuthed || !txn.signature) {
        const err = new Error('Authentication required before payment capture. Complete simulated OTP/PIN verification first.');
        err.statusCode = 403;
        throw err;
      }
      if (verificationToken) {
        const digest = crypto.createHash('sha256').update(String(verificationToken)).digest('hex');
        if (digest !== txn.signature) {
          const err = new Error('Invalid authentication verification token for this payment session.');
          err.statusCode = 403;
          throw err;
        }
      }
    }

    if (simResult.outcome === 'SUCCESS') {
      const mockGatewayPayId = generateMockId('AVM-PAY');
      await txn.update(
        {
          status: 'Success',
          payment_id: mockGatewayPayId,
        },
        { transaction: t }
      );

      await transitionBookingState({
        bookingId: booking.id,
        targetBookingStatus: BOOKING_STATUSES.CONFIRMED,
        targetPaymentStatus: PAYMENT_STATUSES.PAID,
        actor: { id: user.id, role: user.role || 'USER' },
        reason: `Simulated mock payment (${txn.payment_method}) verified in TEST MODE`,
        existingTransaction: t,
      });

      await booking.update({ payment_method: txn.payment_method }, { transaction: t });

      await recordMockPaymentLog({
        userId: user.id,
        eventType: 'MOCK_PAYMENT_SUCCESS',
        paymentMethod: txn.payment_method,
        detailsObj: {
          mode: 'DEMO_SIMULATION',
          booking_id: booking.id,
          payment_id: txn.transaction_id,
          gateway_payment_id: mockGatewayPayId,
          scenario,
          amount: Number(txn.amount),
          ...methodMeta,
        },
        transaction: t,
      });

      const refreshedBooking = await Booking.findByPk(booking.id, { transaction: t });
      MockAuthOtpService.consumeChallenge(txn.transaction_id);
      return { booking: refreshedBooking, txn, mockStatus: MOCK_STATUSES.CONFIRMED };
    }

    // Non-success outcome (FAILURE, CANCELLED, EXPIRED) — never overwrite a paid booking
    MockAuthOtpService.consumeChallenge(txn.transaction_id);
    await txn.update({ status: simResult.txStatus }, { transaction: t });
    if (booking.payment_status !== 'Paid') {
      await transitionBookingState({
        bookingId: booking.id,
        targetBookingStatus: BOOKING_STATUSES.PENDING,
        targetPaymentStatus: simResult.txStatus === 'Cancelled' ? 'Cancelled' : PAYMENT_STATUSES.FAILED,
        actor: { id: user.id, role: user.role || 'USER' },
        reason: simResult.reason,
        existingTransaction: t,
      }).catch(() => {});
    }

    await recordMockPaymentLog({
      userId: user.id,
      eventType: `MOCK_PAYMENT_${simResult.outcome}`,
      paymentMethod: txn.payment_method,
      detailsObj: { mode: 'DEMO_SIMULATION', booking_id: booking.id, payment_id: txn.transaction_id, scenario, reason: simResult.reason },
      transaction: t,
    });

    const refreshedBooking = await Booking.findByPk(booking.id, { transaction: t });
    return { booking: refreshedBooking, txn, mockStatus: deriveMockStatus(refreshedBooking, txn) };
  });

  // Trigger email & analytics side effects independently outside transaction
  let emailNote = null;
  if (outcome.mockStatus === MOCK_STATUSES.CONFIRMED) {
    processBookingConfirmationSideEffects({ bookingId: outcome.booking.id, user }).catch((e) => {
      emailNote = e.message;
    });
  }

  return {
    success: simResult.outcome === 'SUCCESS',
    payment_id: outcome.txn.transaction_id,
    gateway_payment_id: outcome.txn.payment_id,
    order_id: outcome.txn.order_id,
    booking_id: outcome.booking.id,
    booking_reference: outcome.booking.booking_reference,
    amount: Number(outcome.txn.amount),
    currency: outcome.txn.currency || 'INR',
    payment_method: outcome.txn.payment_method,
    mock_status: outcome.mockStatus,
    booking_status: outcome.booking.booking_status,
    payment_status: outcome.booking.payment_status,
    message: simResult.reason,
    demo_mode: true,
    ...(emailNote ? { email_warning: emailNote } : {}),
  };
}

/**
 * Retrieve all payment sessions and summary for a reservation.
 */
async function getReservationPayments({ reservationId, user }) {
  const booking = await Booking.findByPk(reservationId);
  if (!booking) {
    const err = new Error('Reservation not found.');
    err.statusCode = 404;
    throw err;
  }

  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';
  if (!isAdmin && Number(booking.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this reservation.');
    err.statusCode = 403;
    throw err;
  }

  const transactions = await Transaction.findAll({
    where: { booking_id: booking.id },
    order: [['created_at', 'DESC']],
  });

  const latestTxn = transactions[0] || null;
  return {
    reservation_id: booking.id,
    booking_reference: booking.booking_reference,
    booking_status: booking.booking_status,
    payment_status: booking.payment_status,
    mock_status: deriveMockStatus(booking, latestTxn),
    amount: Number(booking.ticket_fare || 0),
    transactions,
  };
}

/**
 * Generate a clearly labeled DEMO / SIMULATED PAYMENT receipt PDF.
 */
async function generateMockReceiptPdfBuffer({ paymentId, user }) {
  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';

  let receiptMeta = null;
  if (entityMockSessions.has(String(paymentId))) {
    const sess = entityMockSessions.get(String(paymentId));
    if (!isAdmin && Number(sess.userId) !== Number(user?.id)) {
      const err = new Error('Forbidden: You are not authorized to view this receipt.');
      err.statusCode = 403;
      throw err;
    }
    if (sess.status !== 'Success') {
      const err = new Error('Payment receipt PDF is only available after a successful simulated payment.');
      err.statusCode = 403;
      throw err;
    }
    receiptMeta = {
      paymentId: sess.paymentId,
      orderId: sess.orderId,
      ref: sess.entityRef,
      userName: user?.name || 'Member',
      method: sess.paymentMethod,
      amount: sess.amount,
      reservationStatus: 'CONFIRMED',
      updatedAt: sess.updatedAt || sess.createdAt,
    };
  } else {
    const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
    if (!txn) {
      const err = new Error('Payment transaction not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
      const err = new Error('Forbidden: You are not authorized to view this receipt.');
      err.statusCode = 403;
      throw err;
    }
    if (txn.status !== 'Success') {
      const err = new Error('Payment receipt PDF is only available after a successful simulated payment.');
      err.statusCode = 403;
      throw err;
    }
    const booking = await Booking.findByPk(txn.booking_id, {
      include: [{ model: User, attributes: ['name', 'email'] }],
    });
    receiptMeta = {
      paymentId: txn.transaction_id,
      orderId: txn.order_id,
      ref: booking?.booking_reference || `#${txn.booking_id}`,
      userName: booking?.User?.name || user?.name || 'Member',
      method: txn.payment_method,
      amount: txn.amount,
      reservationStatus: booking?.booking_status || 'Confirmed',
      updatedAt: txn.updated_at || txn.created_at,
    };
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, doc.page.width, 92).fill('#0B100D');
    doc.fillColor('#C7AD85').fontSize(10).text('DEMO / SIMULATED PAYMENT RECEIPT — TEST MODE ONLY', 48, 24);
    doc.fillColor('#FFFFFF').fontSize(20).text('AVEORA TRAVEL INTELLIGENCE', 48, 44);

    doc.moveDown(2.5);
    doc.fillColor('#111827').fontSize(14).text('Simulated Payment Receipt', { underline: true });
    doc.moveDown(0.8);

    const rows = [
      ['Transaction ID', receiptMeta.paymentId],
      ['Order Reference', receiptMeta.orderId || 'N/A'],
      ['Reservation Reference', receiptMeta.ref],
      ['Passenger / Account', receiptMeta.userName],
      ['Payment Method', `${receiptMeta.method} (Simulated)`],
      ['Amount Paid', `INR ${Number(receiptMeta.amount).toFixed(2)}`],
      ['Payment Status', 'PAYMENT_SUCCESS (DEMO)'],
      ['Reservation Status', receiptMeta.reservationStatus],
      ['Payment Date', new Date(receiptMeta.updatedAt).toISOString()],
    ];

    doc.fontSize(11);
    for (const [label, val] of rows) {
      doc.fillColor('#4B5563').text(`${label}: `, { continued: true });
      doc.fillColor('#111827').text(String(val));
      doc.moveDown(0.35);
    }

    doc.moveDown(1.5);
    doc
      .fillColor('#991B1B')
      .fontSize(10)
      .text(
        'NOTICE: This receipt is generated by Aveora Internal Mock Payment Gateway for development and demonstration purposes only. No real money was charged.',
        { align: 'left' }
      );

    doc.end();
  });
}

module.exports = {
  createMockPaymentSession,
  getMockPaymentStatus,
  initiateMockPaymentAuth,
  resendMockPaymentAuth,
  verifyMockPaymentAuth,
  simulateMockPaymentOutcome,
  getReservationPayments,
  generateMockReceiptPdfBuffer,
};
