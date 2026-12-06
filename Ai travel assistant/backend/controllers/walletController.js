const crypto = require('crypto');
const { sequelize, Wallet, WalletTransaction } = require('../models');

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
