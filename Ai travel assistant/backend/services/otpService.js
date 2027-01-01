'use strict';

const crypto = require('crypto');
const { Op } = require('sequelize');
const { OtpVerification, sequelize } = require('../models');

const DEFAULT_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES) || 5;
const DEFAULT_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS) || 5;
const DEFAULT_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;

function getOtpSecret() {
  return (
    process.env.OTP_SECRET ||
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'aveora-otp-dev-secret-change-in-production'
  );
}

function generateSixDigitOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Compute HMAC-SHA256 bound to userId, purpose, and bookingId (if any)
 * so an OTP hash cannot be replayed across users, purposes, or bookings.
 */
function computeOtpHmac({ otp, userId, purpose, bookingId = null }) {
  const normalizedOtp = String(otp || '').trim();
  const scope = `${Number(userId)}:${String(purpose)}:${bookingId !== null && bookingId !== undefined ? Number(bookingId) : 'none'}:${normalizedOtp}`;
  return crypto.createHmac('sha256', getOtpSecret()).update(scope).digest('hex');
}

/**
 * Constant-time HMAC comparison using crypto.timingSafeEqual.
 */
function timingSafeEqualHex(aHex, bHex) {
  if (!aHex || !bHex || typeof aHex !== 'string' || typeof bHex !== 'string') {
    return false;
  }
  const bufA = Buffer.from(aHex, 'hex');
  const bufB = Buffer.from(bHex, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Issue and store an HMAC-hashed OTP in PostgreSQL.
 * Enforces resend cooldown and invalidates any previous unconsumed OTP for the same scope.
 */
async function issuePostgresOtp({
  userId,
  purpose,
  bookingId = null,
  type = 'email',
  expiryMinutes = DEFAULT_EXPIRY_MINUTES,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  cooldownSeconds = DEFAULT_COOLDOWN_SECONDS,
  enforceCooldown = true
}) {
  const whereScope = {
    user_id: userId,
    type,
    purpose,
    booking_id: bookingId ?? null
  };

  return sequelize.transaction(async (t) => {
    if (enforceCooldown && cooldownSeconds > 0) {
      const latest = await OtpVerification.findOne({
        where: whereScope,
        order: [['created_at', 'DESC']],
        lock: t.LOCK.UPDATE,
        transaction: t
      });

      if (latest && !latest.consumed_at) {
        const elapsedMs = Date.now() - new Date(latest.created_at).getTime();
        const cooldownMs = cooldownSeconds * 1000;
        if (elapsedMs < cooldownMs) {
          const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
          return {
            success: false,
            cooldownActive: true,
            retryAfterSeconds,
            message: `Please wait ${retryAfterSeconds} second(s) before requesting another verification code.`
          };
        }
      }
    }

    // Invalidate all prior unconsumed OTPs for this exact (user, purpose, booking) scope
    await OtpVerification.update(
      { consumed_at: new Date(), verified: true },
      {
        where: {
          ...whereScope,
          consumed_at: { [Op.is]: null },
          verified: false
        },
        transaction: t
      }
    );

    const otpCode = generateSixDigitOtp();
    const otpHash = computeOtpHmac({ otp: otpCode, userId, purpose, bookingId });
    const expiresAt = new Date(Date.now() + Math.max(1, expiryMinutes) * 60 * 1000);

    const record = await OtpVerification.create(
      {
        user_id: userId,
        booking_id: bookingId ?? null,
        otp_code: otpHash,
        otp_hash: otpHash,
        type,
        purpose,
        expires_at: expiresAt,
        verified: false,
        attempts: 0,
        max_attempts: maxAttempts,
        verified_at: null,
        consumed_at: null
      },
      { transaction: t }
    );

    return {
      success: true,
      otpCode,
      recordId: record.id,
      expiresAt,
      expiresInMinutes: Math.max(1, expiryMinutes)
    };
  });
}

/**
 * Verify an OTP in PostgreSQL atomically with row lock and constant-time HMAC check.
 * Enforces expiry, max attempts, purpose/booking isolation, and single-use consumption.
 */
async function verifyPostgresOtp({
  userId,
  otpCode,
  purpose,
  bookingId = null,
  type = 'email'
}) {
  if (!userId || !otpCode || !purpose) {
    return { success: false, statusCode: 400, message: 'Invalid verification details.' };
  }

  const candidateHash = computeOtpHmac({
    otp: String(otpCode).trim(),
    userId,
    purpose,
    bookingId
  });

  return sequelize.transaction(async (t) => {
    const record = await OtpVerification.findOne({
      where: {
        user_id: userId,
        type,
        purpose,
        booking_id: bookingId ?? null,
        consumed_at: { [Op.is]: null },
        verified: false
      },
      order: [['created_at', 'DESC']],
      lock: t.LOCK.UPDATE,
      transaction: t
    });

    if (!record) {
      return { success: false, statusCode: 400, expired: true, message: 'Invalid or expired verification code.' };
    }

    const maxAttempts = Number(record.max_attempts || DEFAULT_MAX_ATTEMPTS);
    const currentAttempts = Number(record.attempts || 0);

    if (currentAttempts >= maxAttempts) {
      record.consumed_at = new Date();
      await record.save({ transaction: t });
      return {
        success: false,
        statusCode: 400,
        locked: true,
        message: 'Maximum verification attempts exceeded. Code has been invalidated. Please request a new one.'
      };
    }

    if (new Date() > new Date(record.expires_at)) {
      record.consumed_at = new Date();
      await record.save({ transaction: t });
      return {
        success: false,
        statusCode: 400,
        expired: true,
        message: 'Verification code has expired. Please request a new one.'
      };
    }

    record.attempts = currentAttempts + 1;
    const storedHash = record.otp_hash || record.otp_code;
    const isMatch = timingSafeEqualHex(storedHash, candidateHash);

    if (!isMatch) {
      const remaining = Math.max(0, maxAttempts - record.attempts);
      if (remaining === 0) {
        record.consumed_at = new Date();
      }
      await record.save({ transaction: t });

      if (remaining === 0) {
        return {
          success: false,
          statusCode: 400,
          locked: true,
          message: 'Maximum verification attempts exceeded. Code has been invalidated. Please request a new one.'
        };
      }

      return {
        success: false,
        statusCode: 400,
        remainingAttempts: remaining,
        message: `Invalid verification code. ${remaining} attempt(s) remaining.`
      };
    }

    const now = new Date();
    record.verified = true;
    record.verified_at = now;
    record.consumed_at = now;
    await record.save({ transaction: t });

    return {
      success: true,
      recordId: record.id,
      verifiedAt: now
    };
  });
}

module.exports = {
  DEFAULT_EXPIRY_MINUTES,
  DEFAULT_MAX_ATTEMPTS,
  DEFAULT_COOLDOWN_SECONDS,
  generateSixDigitOtp,
  computeOtpHmac,
  timingSafeEqualHex,
  issuePostgresOtp,
  verifyPostgresOtp
};
