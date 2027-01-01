'use strict';

const express = require('express');
const router = express.Router();
const { sendBookingOtp, verifyBookingOtp } = require('../controllers/bookingOtpController');
const { protect } = require('../middleware/authMiddleware');
const { otpLimiter } = require('../middleware/rateLimiter');

router.post('/send-otp', protect, otpLimiter, sendBookingOtp);
router.post('/verify-otp', protect, otpLimiter, verifyBookingOtp);

module.exports = router;
