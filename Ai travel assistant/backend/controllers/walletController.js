const crypto = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');
const { sequelize, Wallet, WalletTransaction, Booking, HotelReservation, PaymentLog } = require('../models');
const MockAuthOtpService = require('../services/payment/MockAuthOtpService');

const ALLOWED_TOPUP_METHODS = new Set(['INSTANT_TOPUP', 'UPI', 'CARD', 'NETBANKING']);
const pendingTopUpOrders = new Map();
const TOPUP_ORDER_TTL_MS = 5 * 60 * 1000;

function generateReference(prefix = 'AVW') {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function formatWallet(wallet) {
  return {
    id: wallet.id,
    balance: Number(Number(wallet.balance || 0).toFixed(2)),
    currency: wallet.currency || 'INR',
    status: wallet.status || 'ACTIVE',
    updated_at: wallet.updated_at,
  };
}

function formatTransaction(tx) {
  return {
    id: tx.id,
    type: tx.type,
    amount: Number(Number(tx.amount).toFixed(2)),
    balance_after: Number(Number(tx.balance_after).toFixed(2)),
    reference: tx.reference,
    description: tx.description,
    method: tx.method,
    created_at: tx.created_at,
  };
}

async function getOrCreateWallet(userId, transaction) {
  const [wallet] = await Wallet.findOrCreate({
    where: { user_id: userId },
    defaults: {
      user_id: userId,
      balance: 0.00,
      currency: 'INR',
      status: 'ACTIVE',
    },
    transaction,
  });
  return wallet;
}

exports.getWallet = async (req, res) => {
  try {
    const userId = req.user.id;
    const wallet = await getOrCreateWallet(userId);
    const transactions = await WalletTransaction.findAll({
      where: { wallet_id: wallet.id },
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      limit: 25,
    });

    res.json({
      wallet: formatWallet(wallet),
      transactions: transactions.map(formatTransaction),
    });
  } catch (err) {
    console.error('[Wallet] getWallet error:', err);
    res.status(500).json({ message: 'Failed to load wallet details' });
  }
};

exports.topUpWallet = async (req, res) => {
  const rawAmount = Number(req.body?.amount);
  const methodInput = String(req.body?.method || 'INSTANT_TOPUP').toUpperCase();
  const method = ALLOWED_TOPUP_METHODS.has(methodInput) ? methodInput : 'INSTANT_TOPUP';
  const description = String(req.body?.description || 'Aveora Wallet Top-up').trim().slice(0, 250);

  if (!Number.isFinite(rawAmount) || rawAmount < 100 || rawAmount > 100000) {
    return res.status(400).json({
      message: 'Top-up amount must be between ₹100 and ₹1,00,000.',
    });
  }

  const amount = Number(rawAmount.toFixed(2));
  const t = await sequelize.transaction();

  try {
    await getOrCreateWallet(req.user.id, t);

    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!wallet || wallet.status !== 'ACTIVE') {
      await t.rollback();
      return res.status(403).json({ message: 'Wallet is currently frozen or unavailable.' });
    }

    const currentBalance = Number(wallet.balance || 0);
    const nextBalance = Number((currentBalance + amount).toFixed(2));

    await wallet.update({ balance: nextBalance }, { transaction: t });

    const tx = await WalletTransaction.create({
      wallet_id: wallet.id,
      user_id: req.user.id,
      type: 'CREDIT',
      amount,
      balance_after: nextBalance,
      reference: generateReference('AVW-CR'),
      description: description || 'Aveora Wallet Top-up',
      method,
    }, { transaction: t });

    await t.commit();

    res.status(201).json({
      message: `Added ₹${amount.toLocaleString('en-IN')} to your Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] topUpWallet error:', err);
    res.status(500).json({ message: 'Failed to process wallet top-up' });
  }
};

exports.payWithWallet = async (req, res) => {
  const rawAmount = Number(req.body?.amount);
  const description = String(req.body?.description || 'Aveora Travel Booking').trim().slice(0, 250);

  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 500000) {
    return res.status(400).json({ message: 'Invalid payment amount.' });
  }

  const amount = Number(rawAmount.toFixed(2));
  const t = await sequelize.transaction();

  try {
    await getOrCreateWallet(req.user.id, t);

    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!wallet || wallet.status !== 'ACTIVE') {
      await t.rollback();
      return res.status(403).json({ message: 'Wallet is currently frozen or unavailable.' });
    }

    const currentBalance = Number(wallet.balance || 0);
    if (currentBalance < amount) {
      await t.rollback();
      return res.status(400).json({
        message: 'Insufficient Aveora Wallet balance.',
        required: amount,
        available: currentBalance,
      });
    }

    const nextBalance = Number((currentBalance - amount).toFixed(2));
    await wallet.update({ balance: nextBalance }, { transaction: t });

    const tx = await WalletTransaction.create({
      wallet_id: wallet.id,
      user_id: req.user.id,
      type: 'DEBIT',
      amount,
      balance_after: nextBalance,
      reference: generateReference('AVW-DB'),
      description: description || 'Aveora Travel Booking',
      method: 'TRAVEL_WALLET',
    }, { transaction: t });

    await t.commit();

    res.json({
      message: `Paid ₹${amount.toLocaleString('en-IN')} via Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] payWithWallet error:', err);
    res.status(500).json({ message: 'Failed to process wallet payment' });
  }
};

exports.toggleWalletStatus = async (req, res) => {
  const requested = String(req.body?.status || '').toUpperCase();
  if (requested && requested !== 'ACTIVE' && requested !== 'FROZEN') {
    return res.status(400).json({ message: 'Status must be ACTIVE or FROZEN.' });
  }

  try {
    const wallet = await getOrCreateWallet(req.user.id);
    const nextStatus = requested || (wallet.status === 'ACTIVE' ? 'FROZEN' : 'ACTIVE');
    await wallet.update({ status: nextStatus });

    return res.json({
      message:
        nextStatus === 'FROZEN'
          ? 'Aveora Wallet frozen. Debits and top-ups are paused.'
          : 'Aveora Wallet unfrozen and ready for payments.',
      wallet: formatWallet(wallet),
    });
  } catch (err) {
    console.error('[Wallet] toggleWalletStatus error:', err);
    return res.status(500).json({ message: 'Failed to update wallet status.' });
  }
};

exports.exportWalletStatement = async (req, res) => {
  try {
    const wallet = await getOrCreateWallet(req.user.id);
    const transactions = await WalletTransaction.findAll({
      where: { wallet_id: wallet.id },
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      limit: 500,
    });

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['Date', 'Reference', 'Type', 'Method', 'Description', 'Amount (INR)', 'Balance After (INR)'];
    const rows = transactions.map((tx) =>
      [
        tx.created_at ? new Date(tx.created_at).toISOString() : '',
        tx.reference || '',
        tx.type || '',
        tx.method || '',
        tx.description || '',
        Number(tx.amount || 0).toFixed(2),
        Number(tx.balance_after || 0).toFixed(2),
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="aveora_wallet_statement_${dateStamp}.csv"`);
    return res.status(200).send(csv);
  } catch (err) {
    console.error('[Wallet] exportWalletStatement error:', err);
    return res.status(500).json({ message: 'Failed to export wallet statement.' });
  }
};

exports.payBookingWithWallet = async (req, res) => {
  const bookingId = req.body?.booking_id ? Number(req.body.booking_id) : null;
  const hotelResRaw = req.body?.hotel_reservation_id;
  const hotelResId = hotelResRaw ? (Number.isInteger(Number(hotelResRaw)) ? Number(hotelResRaw) : String(hotelResRaw).trim()) : null;

  if (!bookingId && !hotelResId) {
    return res.status(400).json({ message: 'booking_id or hotel_reservation_id is required.' });
  }

  const t = await sequelize.transaction();
  try {
    await getOrCreateWallet(req.user.id, t);
    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!wallet || wallet.status !== 'ACTIVE') {
      await t.rollback();
      return res.status(403).json({ message: 'Wallet is frozen. Unfreeze your wallet to pay.' });
    }

    if (bookingId) {
      const booking = await Booking.findByPk(bookingId, { lock: t.LOCK.UPDATE, transaction: t });
      if (!booking || Number(booking.user_id) !== Number(req.user.id)) {
        await t.rollback();
        return res.status(404).json({ message: 'Booking not found.' });
      }
      if (booking.booking_status === 'Cancelled') {
        await t.rollback();
        return res.status(400).json({ message: 'Cannot pay for a cancelled booking.' });
      }
      if (booking.payment_status === 'Paid') {
        await t.rollback();
        return res.status(400).json({ message: 'Booking is already paid.' });
      }

      const amount = Number(Number(booking.ticket_fare || 0).toFixed(2));
      if (!Number.isFinite(amount) || amount <= 0) {
        await t.rollback();
        return res.status(400).json({ message: 'Invalid authoritative booking fare.' });
      }

      const currentBalance = Number(wallet.balance || 0);
      if (currentBalance < amount) {
        await t.rollback();
        return res.status(400).json({
          message: 'Insufficient Aveora Wallet balance for this booking.',
          required: amount,
          available: currentBalance,
        });
      }

      const nextBalance = Number((currentBalance - amount).toFixed(2));
      await wallet.update({ balance: nextBalance }, { transaction: t });
      await booking.update(
        {
          booking_status: 'Confirmed',
          payment_status: 'Paid',
          payment_method: 'TRAVEL_WALLET',
        },
        { transaction: t }
      );

      const tx = await WalletTransaction.create(
        {
          wallet_id: wallet.id,
          user_id: req.user.id,
          type: 'DEBIT',
          amount,
          balance_after: nextBalance,
          reference: generateReference('AVW-BK'),
          description: `Rail Booking ${booking.booking_reference || `#${booking.id}`} (${booking.source_station_code} → ${booking.destination_station_code})`,
          method: 'TRAVEL_WALLET',
        },
        { transaction: t }
      );

      await t.commit();

      // Trigger ticket email & confirmation side effects non-blockingly after commit
      const { processBookingConfirmationSideEffects } = require('../services/bookingConfirmationService');
      processBookingConfirmationSideEffects({ bookingId: booking.id, user: req.user }).catch((e) => {
        console.warn('[Wallet] Confirmation side effects notice:', e.message);
      });

      return res.json({
        success: true,
        message: `Booking ${booking.booking_reference || `#${booking.id}`} confirmed & paid via Aveora Wallet.`,
        wallet: formatWallet(wallet),
        transaction: formatTransaction(tx),
        booking,
      });
    }

    const rawHotelRef = req.body?.hotel_reservation_id;
    const isNumericHotelId = Number.isInteger(Number(rawHotelRef)) && Number(rawHotelRef) > 0;
    const reservation = await HotelReservation.findOne({
      where: isNumericHotelId
        ? { id: Number(rawHotelRef) }
        : { reservation_code: String(rawHotelRef || '').trim() },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });
    if (!reservation || Number(reservation.user_id) !== Number(req.user.id)) {
      await t.rollback();
      return res.status(404).json({ message: 'Hotel reservation not found.' });
    }
    const statusUpper = String(reservation.status || '').toUpperCase();
    if (statusUpper === 'CANCELLED' || statusUpper === 'REFUNDED') {
      await t.rollback();
      return res.status(400).json({ message: 'Cannot pay for a cancelled reservation.' });
    }
    if (String(reservation.payment_status || '').toUpperCase() === 'PAID') {
      await t.rollback();
      return res.status(400).json({ message: 'Hotel reservation is already paid.' });
    }

    const amount = Number(Number(reservation.grand_total ?? reservation.total_price ?? 0).toFixed(2));
    if (!Number.isFinite(amount) || amount <= 0) {
      await t.rollback();
      return res.status(400).json({ message: 'Invalid authoritative reservation total.' });
    }

    const currentBalance = Number(wallet.balance || 0);
    if (currentBalance < amount) {
      await t.rollback();
      return res.status(400).json({
        message: 'Insufficient Aveora Wallet balance for this stay.',
        required: amount,
        available: currentBalance,
      });
    }

    const nextBalance = Number((currentBalance - amount).toFixed(2));
    await wallet.update({ balance: nextBalance }, { transaction: t });
    await reservation.update(
      {
        status: 'CONFIRMED',
        payment_status: 'PAID',
        payment_method: 'TRAVEL_WALLET',
      },
      { transaction: t }
    );

    const tx = await WalletTransaction.create(
      {
        wallet_id: wallet.id,
        user_id: req.user.id,
        type: 'DEBIT',
        amount,
        balance_after: nextBalance,
        reference: generateReference('AVW-HT'),
        description: `Stay ${reservation.hotel_name || `#${reservation.id}`} (${reservation.city || 'India'})`,
        method: 'TRAVEL_WALLET',
      },
      { transaction: t }
    );

    await PaymentLog.create(
      {
        user_id: req.user.id,
        event_type: 'WALLET_HOTEL_DEBIT',
        payment_method: 'TRAVEL_WALLET',
        details: JSON.stringify({
          hotel_reservation_id: reservation.id,
          reservation_code: reservation.reservation_code,
          amount,
          reference: tx.reference,
        }),
      },
      { transaction: t }
    );

    await t.commit();
    return res.json({
      success: true,
      message: `Stay reservation confirmed & paid via Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
      reservation,
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] payBookingWithWallet error:', err);
    return res.status(500).json({ message: 'Failed to settle booking with wallet.' });
  }
};

exports.refundBookingToWallet = async (req, res) => {
  const bookingId = Number(req.body?.booking_id);
  if (!bookingId) {
    return res.status(400).json({ message: 'booking_id is required.' });
  }

  const t = await sequelize.transaction();
  try {
    const booking = await Booking.findByPk(bookingId, { lock: t.LOCK.UPDATE, transaction: t });
    if (!booking || Number(booking.user_id) !== Number(req.user.id)) {
      await t.rollback();
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (booking.booking_status === 'Cancelled') {
      await t.rollback();
      return res.status(400).json({ message: 'Booking is already cancelled.' });
    }
    if (booking.payment_status !== 'Paid') {
      await t.rollback();
      return res.status(400).json({ message: 'Only paid bookings can be refunded to wallet.' });
    }

    const amount = Number(Number(booking.ticket_fare || 0).toFixed(2));
    await getOrCreateWallet(req.user.id, t);
    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    const nextBalance = Number((Number(wallet.balance || 0) + amount).toFixed(2));
    await wallet.update({ balance: nextBalance }, { transaction: t });
    await booking.update(
      {
        booking_status: 'Cancelled',
        payment_status: 'Refunded',
      },
      { transaction: t }
    );

    const tx = await WalletTransaction.create(
      {
        wallet_id: wallet.id,
        user_id: req.user.id,
        type: 'CREDIT',
        amount,
        balance_after: nextBalance,
        reference: generateReference('AVW-RF'),
        description: `Instant Refund: ${booking.booking_reference || `Booking #${booking.id}`}`,
        method: 'INSTANT_REFUND',
      },
      { transaction: t }
    );

    await t.commit();
    return res.json({
      success: true,
      message: `₹${amount.toLocaleString('en-IN')} credited instantly to your Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
      booking,
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] refundBookingToWallet error:', err);
    return res.status(500).json({ message: 'Failed to refund booking to wallet.' });
  }
};

exports.createTopUpOrder = async (req, res) => {
  const rawAmount = Number(req.body?.amount);
  const methodInput = String(req.body?.method || 'UPI').trim().toUpperCase();
  if (!ALLOWED_TOPUP_METHODS.has(methodInput)) {
    return res.status(400).json({ message: `Unsupported wallet top-up method: ${methodInput}.` });
  }
  const method = methodInput;
  const useSimulated = Boolean(req.body?.simulated);

  if (!Number.isFinite(rawAmount) || rawAmount < 100 || rawAmount > 100000) {
    return res.status(400).json({ message: 'Top-up amount must be between ₹100 and ₹1,00,000.' });
  }

  try {
    const wallet = await getOrCreateWallet(req.user.id);
    if (wallet.status !== 'ACTIVE') {
      return res.status(403).json({ message: 'Wallet is frozen. Unfreeze your wallet to add funds.' });
    }

    const amount = Number(rawAmount.toFixed(2));
    const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

    if (hasRazorpayKeys && !useSimulated) {
      const authHeader =
        'Basic ' +
        Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRes = await axios.post(
        'https://api.razorpay.com/v1/orders',
        {
          amount: Math.round(amount * 100),
          currency: 'INR',
          receipt: generateReference('AVW-RCPT'),
          notes: { user_id: String(req.user.id), method },
        },
        {
          headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
          timeout: 10000,
        }
      );

      return res.status(201).json({
        is_live: true,
        key_id: process.env.RAZORPAY_KEY_ID,
        order_id: rzpRes.data.id,
        amount,
        amount_in_paise: rzpRes.data.amount,
        currency: rzpRes.data.currency || 'INR',
        method,
      });
    }

    MockAuthOtpService.assertSimulatedAuthAllowed();
    const orderId = generateReference('AVW-ORD');
    const now = Date.now();
    const demoQrPayload =
      method === 'UPI'
        ? `aveora-demo://simulated-upi?order=${encodeURIComponent(orderId)}&amount=${amount}&mode=TEST`
        : null;
    pendingTopUpOrders.set(orderId, {
      orderId,
      userId: Number(req.user.id),
      amount,
      method,
      demoQrPayload,
      createdAt: now,
      expiresAt: now + TOPUP_ORDER_TTL_MS,
      status: 'PENDING',
    });

    return res.status(201).json({
      is_live: false,
      simulated: true,
      demo_mode: true,
      auth_required: true,
      payment_state: 'PENDING_PAYMENT',
      status: 'PENDING',
      order_id: orderId,
      amount,
      amount_in_paise: Math.round(amount * 100),
      currency: 'INR',
      method,
      demo_qr_payload: demoQrPayload,
      expires_at: new Date(now + TOPUP_ORDER_TTL_MS).toISOString(),
    });
  } catch (err) {
    console.error('[Wallet] createTopUpOrder error:', err);
    return res.status(err.statusCode || 500).json({
      message: err.statusCode ? err.message : 'Failed to create wallet top-up order.',
    });
  }
};

exports.initiateTopUpAuth = async (req, res) => {
  try {
    MockAuthOtpService.assertSimulatedAuthAllowed();
    const { order_id, method: reqMethod, target_label, card_number, cvv } = req.body || {};
    if (card_number || cvv) {
      return res.status(400).json({
        message: 'Never submit real card numbers or CVV. Use fictional test tokens only.',
      });
    }
    if (!order_id || !pendingTopUpOrders.has(String(order_id))) {
      return res.status(404).json({ message: 'Wallet top-up order not found or expired.' });
    }
    const order = pendingTopUpOrders.get(String(order_id));
    if (Number(order.userId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Forbidden: You do not own this top-up order.' });
    }
    if (Date.now() > order.expiresAt) {
      pendingTopUpOrders.delete(order.orderId);
      return res.status(400).json({ message: 'Wallet top-up session expired. Please start again.' });
    }

    if (reqMethod && String(reqMethod).trim().toUpperCase() !== order.method) {
      return res.status(400).json({
        success: false,
        message: `Payment method mismatch: session is locked to ${order.method}, not ${String(reqMethod).toUpperCase()}.`,
      });
    }

    const activeMethod = order.method;
    order.status = 'AUTHENTICATION_REQUIRED';

    const ttlMs =
      process.env.NODE_ENV === 'test' && Number(req.body?.test_ttl_ms) > 0
        ? Math.min(Number(req.body.test_ttl_ms), 300000)
        : undefined;

    const challenge = MockAuthOtpService.initiateChallenge({
      sessionId: order.orderId,
      userId: order.userId,
      method: activeMethod,
      amount: order.amount,
      targetLabel: target_label,
      ttlMs,
    });

    return res.status(200).json({
      success: true,
      order_id: order.orderId,
      method: activeMethod,
      status: 'AUTHENTICATION_REQUIRED',
      challenge,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to initiate simulated wallet top-up auth.',
    });
  }
};

exports.resendTopUpAuth = async (req, res) => {
  try {
    MockAuthOtpService.assertSimulatedAuthAllowed();
    const { order_id } = req.body || {};
    const order = order_id ? pendingTopUpOrders.get(String(order_id)) : null;
    if (!order) {
      return res.status(404).json({ message: 'Wallet top-up order not found or expired.' });
    }
    if (Number(order.userId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Forbidden: You do not own this top-up order.' });
    }
    const challenge = MockAuthOtpService.resendChallenge({
      sessionId: order.orderId,
      userId: order.userId,
    });
    return res.status(200).json({
      success: true,
      order_id: order.orderId,
      status: 'AUTHENTICATION_REQUIRED',
      challenge,
    });
  } catch (err) {
    if (err.retryAfterSeconds) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    return res.status(err.statusCode || 500).json({
      success: false,
      retry_after_seconds: err.retryAfterSeconds,
      message: err.statusCode ? err.message : 'Unable to resend wallet top-up OTP.',
    });
  }
};

exports.verifyTopUpAuth = async (req, res) => {
  try {
    MockAuthOtpService.assertSimulatedAuthAllowed();
    const { order_id, challenge_id, otp, pin, code } = req.body || {};
    const order = order_id ? pendingTopUpOrders.get(String(order_id)) : null;
    if (!order) {
      return res.status(404).json({ message: 'Wallet top-up order not found or expired.' });
    }
    if (Number(order.userId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Forbidden: You do not own this top-up order.' });
    }

    const result = MockAuthOtpService.verifyChallenge({
      sessionId: order.orderId,
      challengeId: challenge_id,
      userId: order.userId,
      code: otp ?? pin ?? code,
    });
    order.status = 'AUTHENTICATION_SUCCESS';

    return res.status(200).json({
      success: true,
      order_id: order.orderId,
      status: 'AUTHENTICATION_SUCCESS',
      verification_token: result.verification_token,
      challenge_id: result.challenge_id,
      demo_mode: true,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code,
      remaining_attempts: err.remainingAttempts,
      message: err.statusCode ? err.message : 'Wallet top-up authentication failed.',
    });
  }
};

exports.verifyTopUpOrder = async (req, res) => {
  const {
    order_id,
    amount: rawAmount,
    method: methodInput,
    payment_account,
    verification_token,
    simulated,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body || {};

  const isMockOrder = Boolean(simulated) || String(order_id || '').startsWith('AVW-ORD-');
  const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  let authoritativeAmount = Number(Number(rawAmount).toFixed(2));
  let method = ALLOWED_TOPUP_METHODS.has(String(methodInput || 'UPI').toUpperCase())
    ? String(methodInput || 'UPI').toUpperCase()
    : 'UPI';

  if (hasRazorpayKeys && !isMockOrder) {
    if (!Number.isFinite(authoritativeAmount) || authoritativeAmount < 100 || authoritativeAmount > 100000) {
      return res.status(400).json({ message: 'Top-up amount must be between ₹100 and ₹1,00,000.' });
    }
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay payment signature.' });
    }
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    if (expectedSig !== razorpay_signature) {
      return res.status(400).json({ message: 'Invalid payment signature.' });
    }
  } else {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Simulated wallet top-up endpoints are disabled in production.' });
    }
    if (!order_id || !String(order_id).startsWith('AVW-ORD-')) {
      return res.status(400).json({ message: 'Valid simulated top-up order_id is required.' });
    }
    const pendingOrder = pendingTopUpOrders.get(String(order_id));
    if (!pendingOrder) {
      return res.status(404).json({ message: 'Top-up order not found, already settled, or expired.' });
    }
    if (Number(pendingOrder.userId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Forbidden: You do not own this top-up order.' });
    }
    if (Date.now() > pendingOrder.expiresAt) {
      pendingTopUpOrders.delete(pendingOrder.orderId);
      MockAuthOtpService.consumeChallenge(pendingOrder.orderId);
      return res.status(400).json({ message: 'Top-up order expired. Please start a new top-up.' });
    }

    const authed = MockAuthOtpService.hasVerifiedChallenge({
      sessionId: pendingOrder.orderId,
      userId: req.user.id,
      verificationToken: verification_token || null,
    });
    if (!authed) {
      return res.status(403).json({
        message: 'Simulated payment authentication is required before crediting Aveora Wallet.',
      });
    }

    // Use server-authoritative order amount and method (never trust client amount override)
    authoritativeAmount = pendingOrder.amount;
    method = pendingOrder.method;
  }

  const t = await sequelize.transaction();
  try {
    const existingRef = razorpay_payment_id || String(order_id);
    if (existingRef) {
      const duplicate = await WalletTransaction.findOne({
        where: { reference: existingRef },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (duplicate) {
        await t.rollback();
        return res.status(409).json({ message: 'Duplicate top-up request: Order has already been credited.' });
      }
    }

    await getOrCreateWallet(req.user.id, t);
    const wallet = await Wallet.findOne({
      where: { user_id: req.user.id },
      lock: t.LOCK.UPDATE,
      transaction: t,
    });

    if (!wallet || wallet.status !== 'ACTIVE') {
      await t.rollback();
      return res.status(403).json({ message: 'Wallet is frozen or unavailable.' });
    }

    const nextBalance = Number((Number(wallet.balance || 0) + authoritativeAmount).toFixed(2));
    await wallet.update({ balance: nextBalance }, { transaction: t });

    const accountLabel = payment_account ? ` · ${String(payment_account).trim().slice(0, 40)}` : '';
    const tx = await WalletTransaction.create(
      {
        wallet_id: wallet.id,
        user_id: req.user.id,
        type: 'CREDIT',
        amount: authoritativeAmount,
        balance_after: nextBalance,
        reference: existingRef || generateReference('AVW-CR'),
        description: `Wallet Top-up (${method}${accountLabel}) [SIMULATED]`,
        method,
      },
      { transaction: t }
    );

    await PaymentLog.create(
      {
        user_id: req.user.id,
        event_type: isMockOrder ? 'MOCK_WALLET_TOPUP_SUCCESS' : 'WALLET_TOPUP_SUCCESS',
        payment_method: method,
        details: JSON.stringify({
          order_id: existingRef,
          amount: authoritativeAmount,
          balance_after: nextBalance,
          simulated: isMockOrder,
        }),
      },
      { transaction: t }
    );

    await t.commit();
    if (isMockOrder) {
      pendingTopUpOrders.delete(String(order_id));
      MockAuthOtpService.consumeChallenge(String(order_id));
    }

    return res.status(201).json({
      success: true,
      demo_mode: isMockOrder,
      status: 'PAYMENT_SUCCESS',
      message: `Simulated payment verified. Added ₹${authoritativeAmount.toLocaleString('en-IN')} to your Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] verifyTopUpOrder error:', err);
    return res.status(500).json({ message: 'Failed to verify and credit wallet.' });
  }
};

exports.simulateTopUpOutcome = async (req, res) => {
  try {
    MockAuthOtpService.assertSimulatedAuthAllowed();
    const { order_id, scenario = 'FAILURE', payment_account, upi_mode, verification_token } = req.body || {};
    const normalizedScenario = String(scenario || 'FAILURE').trim().toUpperCase();
    if (!['SUCCESS', 'FAILURE', 'CANCELLED', 'EXPIRED'].includes(normalizedScenario)) {
      return res.status(400).json({ success: false, message: `Unsupported simulation scenario: ${normalizedScenario}.` });
    }

    const pendingOrder = order_id ? pendingTopUpOrders.get(String(order_id)) : null;
    if (!pendingOrder) {
      return res.status(404).json({ success: false, message: 'Top-up order not found, already settled, or expired.' });
    }
    if (Number(pendingOrder.userId) !== Number(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: You do not own this top-up order.' });
    }

    if (normalizedScenario === 'SUCCESS') {
      const authed = MockAuthOtpService.hasVerifiedChallenge({
        sessionId: pendingOrder.orderId,
        userId: req.user.id,
        verificationToken: verification_token || null,
      });
      const allowUpiQrScenario = pendingOrder.method === 'UPI' && String(upi_mode || '').toUpperCase() === 'DEMO_QR';
      if (!authed && !allowUpiQrScenario) {
        return res.status(403).json({
          success: false,
          message: `Simulated OTP/bank authentication is required before confirming ${pendingOrder.method} top-up.`,
        });
      }

      if (Date.now() > pendingOrder.expiresAt) {
        pendingTopUpOrders.delete(pendingOrder.orderId);
        MockAuthOtpService.consumeChallenge(pendingOrder.orderId);
        return res.status(400).json({
          success: false,
          status: 'PAYMENT_EXPIRED',
          message: 'Top-up session expired. Please start a new top-up.',
        });
      }

      const t = await sequelize.transaction();
      try {
        const duplicate = await WalletTransaction.findOne({
          where: { reference: pendingOrder.orderId },
          lock: t.LOCK.UPDATE,
          transaction: t,
        });
        if (duplicate) {
          await t.rollback();
          return res.status(409).json({ success: false, message: 'Duplicate top-up request: Order has already been credited.' });
        }

        await getOrCreateWallet(req.user.id, t);
        const wallet = await Wallet.findOne({
          where: { user_id: req.user.id },
          lock: t.LOCK.UPDATE,
          transaction: t,
        });
        if (!wallet || wallet.status !== 'ACTIVE') {
          await t.rollback();
          return res.status(403).json({ success: false, message: 'Wallet is frozen or unavailable.' });
        }

        const nextBalance = Number((Number(wallet.balance || 0) + pendingOrder.amount).toFixed(2));
        await wallet.update({ balance: nextBalance }, { transaction: t });
        const accountLabel = payment_account ? ` · ${String(payment_account).trim().slice(0, 40)}` : ' · Demo QR';
        const tx = await WalletTransaction.create(
          {
            wallet_id: wallet.id,
            user_id: req.user.id,
            type: 'CREDIT',
            amount: pendingOrder.amount,
            balance_after: nextBalance,
            reference: pendingOrder.orderId,
            description: `Wallet Top-up (${pendingOrder.method}${accountLabel}) [SIMULATED]`,
            method: pendingOrder.method,
          },
          { transaction: t }
        );

        await PaymentLog.create(
          {
            user_id: req.user.id,
            event_type: 'MOCK_WALLET_TOPUP_SUCCESS',
            payment_method: pendingOrder.method,
            details: JSON.stringify({
              order_id: pendingOrder.orderId,
              amount: pendingOrder.amount,
              balance_after: nextBalance,
              simulated: true,
              upi_mode: allowUpiQrScenario ? 'DEMO_QR' : 'AUTH_VERIFIED',
            }),
          },
          { transaction: t }
        );

        await t.commit();
        pendingTopUpOrders.delete(pendingOrder.orderId);
        MockAuthOtpService.consumeChallenge(pendingOrder.orderId);

        return res.status(201).json({
          success: true,
          demo_mode: true,
          status: 'PAYMENT_SUCCESS',
          message: `Simulated ${pendingOrder.method} payment verified. Added ₹${pendingOrder.amount.toLocaleString('en-IN')} to your Aveora Wallet.`,
          wallet: formatWallet(wallet),
          transaction: formatTransaction(tx),
        });
      } catch (err) {
        await t.rollback();
        throw err;
      }
    }

    const mappedStatus =
      normalizedScenario === 'FAILURE'
        ? 'PAYMENT_FAILED'
        : normalizedScenario === 'CANCELLED'
        ? 'PAYMENT_CANCELLED'
        : 'PAYMENT_EXPIRED';

    pendingTopUpOrders.delete(pendingOrder.orderId);
    MockAuthOtpService.consumeChallenge(pendingOrder.orderId);

    await PaymentLog.create({
      user_id: req.user.id,
      event_type: `MOCK_WALLET_TOPUP_${normalizedScenario}`,
      payment_method: pendingOrder.method,
      details: JSON.stringify({
        order_id: pendingOrder.orderId,
        amount: pendingOrder.amount,
        status: mappedStatus,
        simulated: true,
      }),
    });

    const msg =
      normalizedScenario === 'FAILURE'
        ? `Simulated ${pendingOrder.method} top-up failed (TEST MODE). Wallet was not credited.`
        : normalizedScenario === 'CANCELLED'
        ? `Simulated ${pendingOrder.method} top-up cancelled by user (TEST MODE). Wallet was not credited.`
        : `Simulated ${pendingOrder.method} top-up expired (TEST MODE). Please start a new top-up.`;

    return res.status(200).json({
      success: false,
      demo_mode: true,
      order_id: pendingOrder.orderId,
      method: pendingOrder.method,
      amount: pendingOrder.amount,
      status: mappedStatus,
      message: msg,
    });
  } catch (err) {
    console.error('[Wallet] simulateTopUpOutcome error:', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to simulate wallet top-up outcome.',
    });
  }
};
