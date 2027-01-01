'use strict';

const { Booking, Train } = require('../models');
const redisOtpService = require('../services/redisOtpService');
const { sendBookingVerificationOtpEmail, maskEmail } = require('../services/emailService');

/**
 * POST /api/booking/send-otp
 * Generates a 6-digit OTP stored as HMAC-SHA256 in Redis
 * (aveora:otp:booking:{userId}:{bookingId}, 5-min TTL, 60s cooldown on aveora:otp:cooldown:{userId})
 * and dispatches it to the authenticated user's registered email via Brevo API.
 */
exports.sendBookingOtp = async (req, res) => {
  try {
    const userId = req.user?.id;
    const userEmail = req.user?.email;
    const bookingId = Number(req.body?.bookingId);

    if (!userId || !userEmail) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: 'Valid bookingId is required.' });
    }

    const booking = await Booking.findByPk(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (Number(booking.user_id) !== Number(userId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to verify this booking.' });
    }
    if (booking.booking_status === 'Cancelled' || booking.booking_status === 'Expired') {
      return res.status(400).json({ success: false, message: `Cannot verify a ${booking.booking_status.toLowerCase()} booking.` });
    }
    if (booking.payment_status === 'Paid') {
      return res.status(400).json({ success: false, message: 'This booking has already been paid and confirmed.' });
    }
    if (booking.expires_at && new Date() > new Date(booking.expires_at)) {
      return res.status(400).json({ success: false, message: 'Pending booking has expired. Please create a new reservation.' });
    }

    const challengeId = `${userId}:${booking.id}`;
    const otpResult = await redisOtpService.issueAveoraOtp({
      purpose: 'booking',
      challengeId,
      userId,
      bookingId: booking.id,
      cooldownScope: String(userId),
      enforceCooldown: true
    });

    if (!otpResult.success) {
      if (otpResult.cooldownActive) {
        res.set('Retry-After', String(otpResult.retryAfterSeconds));
        return res.status(429).json({
          success: false,
          retryAfterSeconds: otpResult.retryAfterSeconds,
          message: otpResult.message
        });
      }
      return res.status(otpResult.statusCode || 503).json({
        success: false,
        message: otpResult.message || 'Verification service temporarily unavailable.'
      });
    }

    const emailResult = await sendBookingVerificationOtpEmail({
      user: req.user,
      booking,
      otpCode: otpResult.otpCode,
      expiresInMinutes: otpResult.expiresInMinutes
    });

    if (!emailResult.success) {
      return res.status(502).json({
        success: false,
        message: 'Failed to dispatch verification email. Please try again.'
      });
    }

    return res.json({
      success: true,
      message: `Verification code sent to ${maskEmail(userEmail)}.`,
      maskedEmail: maskEmail(userEmail),
      expiresInMinutes: otpResult.expiresInMinutes,
      cooldownSeconds: redisOtpService.DEFAULT_COOLDOWN_TTL,
      ...(emailResult.messageId ? { messageId: emailResult.messageId } : {})
    });
  } catch (err) {
    console.error('[Booking Send OTP Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to send booking verification code.' });
  }
};

/**
 * POST /api/booking/verify-otp
 * Atomically verifies the 6-digit email OTP in Redis against aveora:otp:booking:{userId}:{bookingId},
 * consumes the challenge (single-use), and revalidates fare & availability.
 */
exports.verifyBookingOtp = async (req, res) => {
  try {
    const userId = req.user?.id;
    const bookingId = Number(req.body?.bookingId);
    const otp = String(req.body?.otp || '').trim();

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!Number.isInteger(bookingId) || bookingId <= 0 || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Valid bookingId and 6-digit OTP are required.' });
    }

    const booking = await Booking.findByPk(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (Number(booking.user_id) !== Number(userId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to verify this booking.' });
    }
    if (booking.booking_status === 'Cancelled' || booking.booking_status === 'Expired') {
      return res.status(400).json({ success: false, message: `Booking is ${booking.booking_status.toLowerCase()}.` });
    }
    if (booking.expires_at && new Date() > new Date(booking.expires_at)) {
      return res.status(400).json({ success: false, message: 'Pending booking has expired. Please create a new reservation.' });
    }

    const challengeId = `${userId}:${booking.id}`;
    const verifyResult = await redisOtpService.verifyAveoraOtp({
      purpose: 'booking',
      challengeId,
      userId,
      bookingId: booking.id,
      otpCode: otp
    });

    if (!verifyResult.success) {
      return res.status(verifyResult.statusCode || 400).json({
        success: false,
        message: verifyResult.message || 'Invalid or expired verification code.'
      });
    }

    // Revalidate fare & service availability before continuing to payment
    const fare = Number(booking.ticket_fare || 0);
    if (!Number.isFinite(fare) || fare <= 0) {
      return res.status(400).json({ success: false, message: 'Booking fare validation failed.' });
    }

    if (booking.train_number && Train) {
      const trainExists = await Train.findOne({ where: { train_number: String(booking.train_number) } }).catch(() => null);
      if (trainExists && trainExists.status && String(trainExists.status).toLowerCase() === 'cancelled') {
        return res.status(409).json({ success: false, message: 'Selected transport service is no longer available.' });
      }
    }

    return res.json({
      success: true,
      verified: true,
      verifiedAt: verifyResult.verifiedAt,
      message: 'Booking email verified. You may now proceed to payment.',
      booking: {
        id: booking.id,
        booking_reference: booking.booking_reference,
        ticket_fare: booking.ticket_fare,
        payment_status: booking.payment_status,
        booking_status: booking.booking_status
      }
    });
  } catch (err) {
    console.error('[Booking Verify OTP Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to verify booking code.' });
  }
};
