'use strict';

const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const {
  Booking,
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

const SESSION_TTL_MS = 5 * 60 * 1000; // 5-minute simulated checkout window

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

/**
 * Create (or idempotently reuse) a backend-authoritative mock payment session.
 */
async function createMockPaymentSession({ bookingId, user, paymentMethod, idempotencyKey }) {
  assertMockGatewayAllowed();
  const normalizedMethod = validateMockMethod(paymentMethod || 'MOCK_CARD');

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
        status: 'Pending',
      },
      order: [['created_at', 'DESC']],
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (existingPending && !isSessionExpired(existingPending)) {
      if (existingPending.payment_method !== normalizedMethod) {
        await existingPending.update({ payment_method: normalizedMethod }, { transaction: t });
      }
      return { booking, transaction: existingPending, reused: true };
    }

    if (existingPending && isSessionExpired(existingPending)) {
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

    await PaymentLog.create(
      {
        booking_id: booking.id,
        user_id: user.id,
        event_type: 'MOCK_SESSION_CREATED',
        status: 'Pending',
        amount: authoritativeAmount,
        gateway_ref: txn.transaction_id,
        details: {
          mode: 'DEMO_SIMULATION',
          payment_method: normalizedMethod,
          order_id: txn.order_id,
        },
      },
      { transaction: t }
    ).catch(() => {});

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

  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Mock payment session not found.');
    err.statusCode = 404;
    throw err;
  }

  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';
  if (!isAdmin && Number(txn.user_id) !== Number(user?.id)) {
    const err = new Error('Forbidden: You do not own this payment session.');
    err.statusCode = 403;
    throw err;
  }

  if (txn.status === 'Pending' && isSessionExpired(txn)) {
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
 * Simulate a deterministic payment outcome on the backend inside an atomic DB transaction.
 */
async function simulateMockPaymentOutcome({ paymentId, user, scenario, methodMeta = {} }) {
  assertMockGatewayAllowed();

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

    const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';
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

    if (txn.status === 'Pending' && isSessionExpired(txn)) {
      await txn.update({ status: 'Expired' }, { transaction: t });
      const err = new Error('Payment session expired. Please start a new payment attempt.');
      err.statusCode = 400;
      throw err;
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

      await PaymentLog.create(
        {
          booking_id: booking.id,
          user_id: user.id,
          event_type: 'MOCK_PAYMENT_SUCCESS',
          status: 'Success',
          amount: txn.amount,
          gateway_ref: mockGatewayPayId,
          details: {
            mode: 'DEMO_SIMULATION',
            scenario,
            payment_method: txn.payment_method,
            ...methodMeta,
          },
        },
        { transaction: t }
      ).catch(() => {});

      const refreshedBooking = await Booking.findByPk(booking.id, { transaction: t });
      return { booking: refreshedBooking, txn, mockStatus: MOCK_STATUSES.CONFIRMED };
    }

    // Non-success outcome (FAILURE, CANCELLED, EXPIRED) — never overwrite a paid booking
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

    await PaymentLog.create(
      {
        booking_id: booking.id,
        user_id: user.id,
        event_type: `MOCK_PAYMENT_${simResult.outcome}`,
        status: simResult.txStatus,
        amount: txn.amount,
        gateway_ref: txn.transaction_id,
        details: { mode: 'DEMO_SIMULATION', scenario, reason: simResult.reason },
      },
      { transaction: t }
    ).catch(() => {});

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
  const txn = await Transaction.findOne({ where: { transaction_id: String(paymentId) } });
  if (!txn) {
    const err = new Error('Payment transaction not found.');
    err.statusCode = 404;
    throw err;
  }

  const isAdmin = user?.role === 'admin' || user?.admin_role === 'super_admin';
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
      ['Transaction ID', txn.transaction_id],
      ['Order Reference', txn.order_id || 'N/A'],
      ['Reservation Reference', booking?.booking_reference || `#${txn.booking_id}`],
      ['Passenger / Account', booking?.User?.name || user?.name || 'Member'],
      ['Payment Method', `${txn.payment_method} (Simulated)`],
      ['Amount Paid', `INR ${Number(txn.amount).toFixed(2)}`],
      ['Payment Status', 'PAYMENT_SUCCESS (DEMO)'],
      ['Reservation Status', booking?.booking_status || 'Confirmed'],
      ['Payment Date', new Date(txn.updated_at || txn.created_at).toISOString()],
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
  simulateMockPaymentOutcome,
  getReservationPayments,
  generateMockReceiptPdfBuffer,
};
