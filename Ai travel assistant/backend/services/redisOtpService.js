'use strict';

const crypto = require('crypto');
const { getRedisClient, metrics } = require('../config/redis');

const DEFAULT_OTP_TTL = Number(process.env.OTP_EXPIRY_SECONDS) || 300; // 5 minutes
const DEFAULT_COOLDOWN_TTL = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;
const DEFAULT_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS) || 5;

function getOtpSecret() {
  return (
    process.env.OTP_SECRET ||
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'aveora-otp-fallback-dev-secret-change-me'
  );
}

const DEFAULT_AVEORA_EXPIRY_SECONDS = (Number(process.env.OTP_EXPIRY_MINUTES) || 5) * 60;

function getAveoraOtpKey(purpose, challengeId) {
  const safePurpose = purpose === 'booking' ? 'booking' : 'password';
  return `aveora:otp:${safePurpose}:${String(challengeId).trim()}`;
}

function getAveoraAttemptsKey(challengeId) {
  return `aveora:otp:attempts:${String(challengeId).trim()}`;
}

function getAveoraCooldownKey(userIdOrScope) {
  return `aveora:otp:cooldown:${String(userIdOrScope).trim().toLowerCase()}`;
}

function hashAveoraOtp({ otpCode, purpose, challengeId, userId = null, bookingId = null }) {
  const normalized = String(otpCode || '').trim();
  const payload = `${purpose}:${String(challengeId).trim()}:${userId ?? 'anon'}:${bookingId ?? 'none'}:${normalized}`;
  return crypto.createHmac('sha256', getOtpSecret()).update(payload).digest('hex');
}

/**
 * Atomic Lua verification for separate OTP + attempts keys:
 * KEYS[1] = aveora:otp:<purpose>:<challengeId>
 * KEYS[2] = aveora:otp:attempts:<challengeId>
 * ARGV[1] = candidate_hmac_hash
 * ARGV[2] = max_attempts
 *
 * Returns:
 *   { 1, attempts }           -> Match; both keys atomically deleted (single-use)
 *   { 0, remaining_attempts } -> Mismatch; attempts incremented
 *   { -1, 0 }                 -> Missing or expired
 *   { -2, 0 }                 -> Max attempts exceeded; both keys deleted
 */
const VERIFY_AVEORA_OTP_LUA = `
local storedHash = redis.call("get", KEYS[1])
if not storedHash then
  redis.call("del", KEYS[2])
  return {-1, 0}
end

local maxAttempts = tonumber(ARGV[2]) or 5
local attempts = tonumber(redis.call("incr", KEYS[2]))
if attempts == 1 then
  local ttl = redis.call("ttl", KEYS[1])
  if ttl and ttl > 0 then
    redis.call("expire", KEYS[2], ttl)
  else
    redis.call("expire", KEYS[2], 300)
  end
end

if attempts > maxAttempts then
  redis.call("del", KEYS[1], KEYS[2])
  return {-2, 0}
end

if storedHash == ARGV[1] then
  redis.call("del", KEYS[1], KEYS[2])
  return {1, attempts}
end

if attempts >= maxAttempts then
  redis.call("del", KEYS[1], KEYS[2])
  return {-2, 0}
end

return {0, maxAttempts - attempts}
`;

async function issueAveoraOtp({
  purpose,
  challengeId,
  userId = null,
  bookingId = null,
  ttlSeconds = DEFAULT_AVEORA_EXPIRY_SECONDS,
  cooldownSeconds = DEFAULT_COOLDOWN_TTL,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  enforceCooldown = true,
  cooldownScope = null,
}) {
  const client = getRedisClient();
  if (!client) {
    return {
      success: false,
      redisUnavailable: true,
      failClosed: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }

  const otpKey = getAveoraOtpKey(purpose, challengeId);
  const attemptsKey = getAveoraAttemptsKey(challengeId);
  const cooldownKey = getAveoraCooldownKey(cooldownScope || userId || challengeId);

  try {
    if (enforceCooldown && cooldownSeconds > 0) {
      const remaining = await client.ttl(cooldownKey);
      if (remaining > 0) {
        return {
          success: false,
          cooldownActive: true,
          retryAfterSeconds: remaining,
          statusCode: 429,
          message: `Please wait ${remaining} second(s) before requesting another verification code.`,
        };
      }
    }

    const otpCode = generateSecureOtp(6);
    const hmacHash = hashAveoraOtp({ otpCode, purpose, challengeId, userId, bookingId });
    const ttl = Math.max(1, Math.floor(ttlSeconds));

    // Overwrite challenge hash, reset attempts counter, and set cooldown atomically
    const multi = client.multi();
    multi.set(otpKey, hmacHash, { EX: ttl });
    multi.del(attemptsKey);
    if (cooldownSeconds > 0) {
      multi.set(cooldownKey, '1', { EX: Math.floor(cooldownSeconds) });
    }
    await multi.exec();

    return {
      success: true,
      otpCode,
      expiresInSeconds: ttl,
      expiresInMinutes: Math.ceil(ttl / 60),
    };
  } catch {
    metrics.errors += 1;
    return {
      success: false,
      redisUnavailable: true,
      failClosed: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }
}

async function verifyAveoraOtp({
  purpose,
  challengeId,
  otpCode,
  userId = null,
  bookingId = null,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
}) {
  const client = getRedisClient();
  if (!client) {
    return {
      success: false,
      redisUnavailable: true,
      failClosed: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }

  if (!challengeId || !otpCode) {
    return { success: false, statusCode: 400, message: 'Invalid verification details.' };
  }

  const otpKey = getAveoraOtpKey(purpose, challengeId);
  const attemptsKey = getAveoraAttemptsKey(challengeId);
  const candidateHash = hashAveoraOtp({ otpCode, purpose, challengeId, userId, bookingId });

  try {
    const res = await client.eval(VERIFY_AVEORA_OTP_LUA, {
      keys: [otpKey, attemptsKey],
      arguments: [candidateHash, String(maxAttempts)],
    });
    const code = Number(res?.[0]);
    const info = Number(res?.[1] || 0);

    if (code === 1) {
      return { success: true, verifiedAt: new Date() };
    }
    if (code === -2) {
      return {
        success: false,
        statusCode: 400,
        locked: true,
        message: 'Maximum verification attempts exceeded. Code has been invalidated. Please request a new one.',
      };
    }
    if (code === -1) {
      return {
        success: false,
        statusCode: 400,
        expired: true,
        message: 'Invalid or expired verification code.',
      };
    }
    return {
      success: false,
      statusCode: 400,
      remainingAttempts: info,
      message: `Invalid verification code. ${info} attempt(s) remaining.`,
    };
  } catch {
    metrics.errors += 1;
    return {
      success: false,
      redisUnavailable: true,
      failClosed: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }
}

async function checkAndSetAveoraCooldown(scopeKey, cooldownSeconds = DEFAULT_COOLDOWN_TTL) {
  const client = getRedisClient();
  if (!client) {
    return {
      allowed: false,
      redisUnavailable: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }
  const key = getAveoraCooldownKey(scopeKey);
  try {
    const remaining = await client.ttl(key);
    if (remaining > 0) {
      return { allowed: false, retryAfterSeconds: remaining };
    }
    await client.set(key, '1', { EX: Math.floor(cooldownSeconds) });
    return { allowed: true };
  } catch {
    metrics.errors += 1;
    return {
      allowed: false,
      redisUnavailable: true,
      statusCode: 503,
      message: 'Verification service temporarily unavailable.',
    };
  }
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
  getAveoraOtpKey,
  getAveoraAttemptsKey,
  getAveoraCooldownKey,
  hashAveoraOtp,
  issueAveoraOtp,
  verifyAveoraOtp,
  checkAndSetAveoraCooldown,
};
