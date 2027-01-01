'use strict';

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { paymentLimiter } = require('../middleware/rateLimiter');
const {
  createMockPaymentSession,
  getMockPaymentStatus,
  simulateMockPaymentOutcome,
  getReservationPayments,
  generateMockReceiptPdfBuffer,
} = require('../services/payment/MockPaymentService');

const paymentsRouter = express.Router();
const reservationsRouter = express.Router();

// Reject simulated payment endpoints in production
const rejectInProduction = (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      message: 'Simulated payment endpoints are disabled in production.',
    });
  }
  return next();
};

// POST /api/payments/mock/create
paymentsRouter.post('/mock/create', protect, paymentLimiter, rejectInProduction, async (req, res) => {
  try {
    const bookingId = req.body?.booking_id || req.body?.reservation_id;
    if (!bookingId) {
      return res.status(400).json({ success: false, message: 'booking_id is required.' });
    }
    const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body?.idempotency_key;
    const session = await createMockPaymentSession({
      bookingId,
      user: req.user,
      paymentMethod: req.body?.payment_method || 'MOCK_CARD',
      idempotencyKey,
    });
    return res.status(200).json({ success: true, data: session });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to create simulated payment session.',
    });
  }
});

// GET /api/payments/mock/:paymentId/status
paymentsRouter.get('/mock/:paymentId/status', protect, paymentLimiter, rejectInProduction, async (req, res) => {
  try {
    const data = await getMockPaymentStatus({
      paymentId: req.params.paymentId,
      user: req.user,
    });
    return res.json({ success: true, data });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to fetch simulated payment status.',
    });
  }
});

// POST /api/payments/mock/:paymentId/simulate
paymentsRouter.post('/mock/:paymentId/simulate', protect, paymentLimiter, rejectInProduction, async (req, res) => {
  try {
    const scenario = req.body?.scenario || 'SUCCESS';
    // Never accept raw card numbers or CVV; store only non-sensitive demo metadata
    const methodMeta = {
      test_card_label: req.body?.test_card_label || undefined,
      bank_code: req.body?.bank_code || undefined,
      upi_mode: req.body?.upi_mode || undefined,
    };
    const result = await simulateMockPaymentOutcome({
      paymentId: req.params.paymentId,
      user: req.user,
      scenario,
      methodMeta,
    });
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.statusCode ? err.message : 'Simulated payment processing failed.',
    });
  }
});

// GET /api/payments/:paymentId/receipt
paymentsRouter.get('/:paymentId/receipt', protect, paymentLimiter, async (req, res) => {
  try {
    const pdfBuffer = await generateMockReceiptPdfBuffer({
      paymentId: req.params.paymentId,
      user: req.user,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Aveora-Demo-Receipt-${req.params.paymentId}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to generate payment receipt.',
    });
  }
});

// GET /api/reservations/:reservationId/payment
reservationsRouter.get('/:reservationId/payment', protect, paymentLimiter, async (req, res) => {
  try {
    const data = await getReservationPayments({
      reservationId: req.params.reservationId,
      user: req.user,
    });
    return res.json({ success: true, data });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.statusCode ? err.message : 'Unable to retrieve reservation payment status.',
    });
  }
});

module.exports = { paymentsRouter, reservationsRouter };
