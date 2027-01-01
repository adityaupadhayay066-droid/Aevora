const crypto = require('crypto');
const axios = require('axios');
const { sequelize, Wallet, WalletTransaction, Booking, HotelReservation } = require('../models');

const ALLOWED_TOPUP_METHODS = new Set(['INSTANT_TOPUP', 'UPI', 'CARD', 'NETBANKING']);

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
  const hotelResId = req.body?.hotel_reservation_id ? Number(req.body.hotel_reservation_id) : null;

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

    const reservation = await HotelReservation.findByPk(hotelResId, { lock: t.LOCK.UPDATE, transaction: t });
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

    const amount = Number(Number(reservation.total_price || 0).toFixed(2));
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
  const methodInput = String(req.body?.method || 'UPI').toUpperCase();
  const method = ALLOWED_TOPUP_METHODS.has(methodInput) ? methodInput : 'UPI';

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

    if (hasRazorpayKeys) {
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

    return res.status(201).json({
      is_live: false,
      order_id: generateReference('AVW-ORD'),
      amount,
      amount_in_paise: Math.round(amount * 100),
      currency: 'INR',
      method,
    });
  } catch (err) {
    console.error('[Wallet] createTopUpOrder error:', err);
    return res.status(500).json({ message: 'Failed to create wallet top-up order.' });
  }
};

exports.verifyTopUpOrder = async (req, res) => {
  const {
    order_id,
    amount: rawAmount,
    method: methodInput,
    payment_account,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    payment_confirmed,
  } = req.body || {};

  const methodStr = String(methodInput || 'UPI').toUpperCase();
  const method = ALLOWED_TOPUP_METHODS.has(methodStr) ? methodStr : 'UPI';
  const amount = Number(Number(rawAmount).toFixed(2));

  if (!Number.isFinite(amount) || amount < 100 || amount > 100000) {
    return res.status(400).json({ message: 'Top-up amount must be between ₹100 and ₹1,00,000.' });
  }

  const hasRazorpayKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  if (hasRazorpayKeys) {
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
  } else if (process.env.NODE_ENV === 'production') {
    return res.status(503).json({ message: 'Gateway verification keys are required in production.' });
  } else if (!order_id || !String(order_id).startsWith('AVW-ORD-') || !payment_confirmed) {
    return res.status(400).json({ message: 'Payment confirmation is required before crediting wallet.' });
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
      return res.status(403).json({ message: 'Wallet is frozen or unavailable.' });
    }

    const nextBalance = Number((Number(wallet.balance || 0) + amount).toFixed(2));
    await wallet.update({ balance: nextBalance }, { transaction: t });

    const accountLabel = payment_account ? ` · ${String(payment_account).trim().slice(0, 40)}` : '';
    const tx = await WalletTransaction.create(
      {
        wallet_id: wallet.id,
        user_id: req.user.id,
        type: 'CREDIT',
        amount,
        balance_after: nextBalance,
        reference: razorpay_payment_id || order_id || generateReference('AVW-CR'),
        description: `Wallet Top-up (${method}${accountLabel})`,
        method,
      },
      { transaction: t }
    );

    await t.commit();
    return res.status(201).json({
      success: true,
      message: `Payment verified. Added ₹${amount.toLocaleString('en-IN')} to your Aveora Wallet.`,
      wallet: formatWallet(wallet),
      transaction: formatTransaction(tx),
    });
  } catch (err) {
    await t.rollback();
    console.error('[Wallet] verifyTopUpOrder error:', err);
    return res.status(500).json({ message: 'Failed to verify and credit wallet.' });
  }
};
