'use strict';

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { paymentLimiter } = require('../middleware/rateLimiter');
const {
  createMockPaymentSession,
  getMockPaymentStatus,
  initiateMockPaymentAuth,
  resendMockPaymentAuth,
  verifyMockPaymentAuth,
  simulateMockPaymentOutcome,
  getReservationPayments,
  generateMockReceiptPdfBuffer,
} = require('../services/payment/MockPaymentService');

const paymentsRouter = express.Router();
const reservationsRouter = express.Router();

function rejectSensitivePaymentInputs(req, res, next) {
  const b = req.body || {};
  if (b.card_number || b.cardNumber || b.pan || b.cvv || b.cvc || b.real_upi_pin) {
    return res.status(400).json({
      success: false,
      message: 'Never submit real card numbers, CVV, or real UPI PINs. Use fictional test identifiers only.',
    });
  }
  return next();
}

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
paymentsRouter.post('/mock/create', protect, paymentLimiter, rejectInProduction, rejectSensitivePaymentInputs, async (req, res) => {
  try {
    const bookingId = req.body?.booking_id || req.body?.reservation_id || null;
    const hotelReservationId = req.body?.hotel_reservation_id || null;
    const transportBookingId = req.body?.transport_booking_id || null;
    if (!bookingId && !hotelReservationId && !transportBookingId) {
      return res.status(400).json({
        success: false,
        message: 'booking_id, hotel_reservation_id, or transport_booking_id is required.',
      });
    }
    const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body?.idempotency_key;
    const session = await createMockPaymentSession({
      bookingId,
      hotelReservationId,
      transportBookingId,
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

// POST /api/payments/mock/:paymentId/auth/initiate
paymentsRouter.post('/mock/:paymentId/auth/initiate', protect, paymentLimiter, rejectInProduction, rejectSensitivePaymentInputs, async (req, res) => {
  try {
    const data = await initiateMockPaymentAuth({
      paymentId: req.params.paymentId,
      user: req.user,
      paymentMethod: req.body?.payment_method,
      targetLabel: req.body?.test_card_label || req.body?.bank_code || req.body?.upi_id,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      code: err.code,
      message: err.statusCode ? err.message : 'Unable to initiate simulated authentication.',
    });
  }
});

// POST /api/payments/mock/:paymentId/auth/resend
paymentsRouter.post('/mock/:paymentId/auth/resend', protect, paymentLimiter, rejectInProduction, async (req, res) => {
  try {
    const data = await resendMockPaymentAuth({
      paymentId: req.params.paymentId,
      user: req.user,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    const status = err.statusCode || 500;
    if (err.retryAfterSeconds) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
    }
    return res.status(status).json({
      success: false,
      retry_after_seconds: err.retryAfterSeconds,
      message: err.statusCode ? err.message : 'Unable to resend demo OTP.',
    });
  }
});

// POST /api/payments/mock/:paymentId/auth/verify
paymentsRouter.post('/mock/:paymentId/auth/verify', protect, paymentLimiter, rejectInProduction, rejectSensitivePaymentInputs, async (req, res) => {
  try {
    const result = await verifyMockPaymentAuth({
      paymentId: req.params.paymentId,
      user: req.user,
      challengeId: req.body?.challenge_id,
      code: req.body?.otp ?? req.body?.pin ?? req.body?.code,
    });
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      code: err.code,
      remaining_attempts: err.remainingAttempts,
      message: err.statusCode ? err.message : 'Simulated authentication verification failed.',
    });
  }
});

// POST /api/payments/mock/:paymentId/simulate
paymentsRouter.post('/mock/:paymentId/simulate', protect, paymentLimiter, rejectInProduction, rejectSensitivePaymentInputs, async (req, res) => {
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
      verificationToken: req.body?.verification_token || null,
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

module.exports = { paymentsRouter, reservationsRouter, rejectSensitivePaymentInputs };
