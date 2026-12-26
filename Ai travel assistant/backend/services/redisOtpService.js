'use strict';

const crypto = require('crypto');
const { getRedisClient, metrics } = require('../config/redis');

const DEFAULT_OTP_TTL = Number(process.env.OTP_EXPIRY_SECONDS) || 300; // 5 minutes
const DEFAULT_COOLDOWN_TTL = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;
const DEFAULT_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS) || 5;

function getOtpSecret() {
  return (
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'aveora-otp-fallback-dev-secret-change-me'
  );
}

function getOtpKey(channel, purpose, subject) {
  const safeChannel = String(channel || 'email').toLowerCase().trim() === 'phone' ? 'phone' : 'email';
  const safePurpose = String(purpose || 'login_2fa').toLowerCase().trim();
  const safeSubject = String(subject).trim().toLowerCase();
  return `otp:${safeChannel}:${safePurpose}:${safeSubject}`;
}

function getCooldownKey(channel, purpose, subject) {
  const safeChannel = String(channel || 'email').toLowerCase().trim() === 'phone' ? 'phone' : 'email';
  const safePurpose = String(purpose || 'login_2fa').toLowerCase().trim();
  const safeSubject = String(subject).trim().toLowerCase();
  return `otp:cooldown:${safeChannel}:${safePurpose}:${safeSubject}`;
}

function hashOtpCode(otpCode, channel, purpose, subject) {
  const normalized = String(otpCode).trim();
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${channel}:${purpose}:${String(subject).trim().toLowerCase()}:${normalized}`)
    .digest('hex');
}

function generateSecureOtp(digits = 6) {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return crypto.randomInt(min, max).toString();
}

/**
 * Atomic Lua OTP verification:
 * KEYS[1] = otp:<channel>:<purpose>:<subject>
 * ARGV[1] = expected_hmac_hash
 *
 * Returns:
 *   { 1, attempts }             -> Valid match; key atomically deleted (single-use)
 *   { 0, remaining_attempts }   -> Mismatch; attempts incremented while preserving TTL
 *   { -1, 0 }                   -> Missing or expired
 *   { -2, 0 }                   -> Max attempts exceeded; key deleted
 */
const VERIFY_OTP_ATOMIC_LUA = `
local raw = redis.call("get", KEYS[1])
if not raw then
  return {-1, 0}
end

local ok, doc = pcall(cjson.decode, raw)
if not ok or type(doc) ~= "table" then
  redis.call("del", KEYS[1])
  return {-1, 0}
end

local max_attempts = tonumber(doc.max_attempts) or 5
local attempts = tonumber(doc.attempts) or 0

if attempts >= max_attempts then
  redis.call("del", KEYS[1])
  return {-2, 0}
end

attempts = attempts + 1
doc.attempts = attempts

if doc.hash == ARGV[1] then
  redis.call("del", KEYS[1])
  return {1, attempts}
end

if attempts >= max_attempts then
  redis.call("del", KEYS[1])
  return {-2, 0}
end

local ttl = redis.call("ttl", KEYS[1])
local updated = cjson.encode(doc)
if ttl and ttl > 0 then
  redis.call("set", KEYS[1], updated, "EX", ttl)
else
  redis.call("set", KEYS[1], updated, "EX", 300)
end

return {0, max_attempts - attempts}
`;

function shouldFailClosed() {
  if (process.env.FORCE_REDIS_FAIL_CLOSED === 'true') return true;
  if (process.env.NODE_ENV === 'production') return true;
  return process.env.REDIS_REQUIRED_FOR_AUTH !== 'false' && process.env.NODE_ENV !== 'test';
}

/**
 * Generates and stores an HMAC-hashed OTP in Redis with cooldown enforcement.
 */
async function issueOtp({
  subject,
  channel = 'email',
  purpose = 'login_2fa',
  ttlSeconds = DEFAULT_OTP_TTL,
  cooldownSeconds = DEFAULT_COOLDOWN_TTL,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  enforceCooldown = true,
} = {}) {
  const client = getRedisClient();
  if (!client) {
    return {
      success: false,
      redisUnavailable: true,
      failClosed: shouldFailClosed(),
      message: 'Verification service temporarily unavailable.',
    };
  }

  const otpKey = getOtpKey(channel, purpose, subject);
  const cooldownKey = getCooldownKey(channel, purpose, subject);

  try {
    if (enforceCooldown && cooldownSeconds > 0) {
      const remainingCooldown = await client.ttl(cooldownKey);
      if (remainingCooldown > 0) {
        return {
          success: false,
          cooldownActive: true,
          retryAfterSeconds: remainingCooldown,
          message: `Please wait ${remainingCooldown} second(s) before requesting another verification code.`,
        };
      }
    }

    const otpCode = generateSecureOtp(6);
    const hmacHash = hashOtpCode(otpCode, channel, purpose, subject);
    const payload = JSON.stringify({
      hash: hmacHash,
      attempts: 0,
      max_attempts: maxAttempts,
      issued_at: Date.now(),
    });

    await client.set(otpKey, payload, { EX: Math.floor(ttlSeconds) });
    if (cooldownSeconds > 0) {
      await client.set(cooldownKey, '1', { EX: Math.floor(cooldownSeconds) });
    }

    return {
      success: true,
      otpCode,
      expiresInSeconds: Math.floor(ttlSeconds),
    };
  } catch (err) {
    metrics.errors += 1;
    return {
      success: false,
      redisUnavailable: true,
      failClosed: shouldFailClosed(),
      message: 'Verification service temporarily unavailable.',
    };
  }
}

/**
 * Atomically verifies an OTP in Redis and deletes it upon success or exhaustion.
 */
async function verifyOtpAtomic({
  subject,
  otpCode,
  channel = 'email',
  purpose = 'login_2fa',
} = {}) {
  const client = getRedisClient();
  if (!client) {
    return {
      success: false,
      redisUnavailable: true,
      failClosed: shouldFailClosed(),
      message: 'Verification service temporarily unavailable.',
    };
  }

  if (!subject || !otpCode) {
    return { success: false, message: 'Invalid verification details.' };
  }

  const otpKey = getOtpKey(channel, purpose, subject);
  const candidateHash = hashOtpCode(otpCode, channel, purpose, subject);

  try {
    const res = await client.eval(VERIFY_OTP_ATOMIC_LUA, {
      keys: [otpKey],
      arguments: [candidateHash],
    });
    const code = Number(res?.[0]);
    const info = Number(res?.[1] || 0);

    if (code === 1) {
      return { success: true };
    }
    if (code === -2) {
      return {
        success: false,
        locked: true,
        message: 'Maximum verification attempts exceeded. Code has been invalidated. Please request a new one.',
      };
    }
    if (code === -1) {
      return {
        success: false,
        expired: true,
        message: 'Invalid or expired verification code.',
      };
    }
    return {
      success: false,
      remainingAttempts: info,
      message: `Invalid verification code. ${info} attempt(s) remaining.`,
    };
  } catch {
    metrics.errors += 1;
    return {
      success: false,
      redisUnavailable: true,
      failClosed: shouldFailClosed(),
      message: 'Verification service temporarily unavailable.',
    };
  }
}

async function invalidateOtp({ subject, channel = 'email', purpose = 'login_2fa' }) {
  const client = getRedisClient();
  if (!client || !subject) return false;
  try {
    await client.del(getOtpKey(channel, purpose, subject));
    return true;
  } catch {
    metrics.errors += 1;
    return false;
  }
}

module.exports = {
  DEFAULT_OTP_TTL,
  DEFAULT_COOLDOWN_TTL,
  DEFAULT_MAX_ATTEMPTS,
  getOtpKey,
  getCooldownKey,
  hashOtpCode,
  generateSecureOtp,
  shouldFailClosed,
  issueOtp,
  verifyOtpAtomic,
  invalidateOtp,
};
