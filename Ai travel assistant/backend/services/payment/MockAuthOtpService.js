'use strict';

const crypto = require('crypto');

const DEFAULT_OTP_TTL_MS = 3 * 60 * 1000; // 3 minutes
const DEFAULT_COOLDOWN_MS = 25 * 1000; // 25 seconds
const DEFAULT_MAX_ATTEMPTS = 3;

const DEMO_CREDENTIALS = {
  MOCK_CARD: ['123456'],
  CARD: ['123456'],
  MOCK_NETBANKING: ['123456'],
  NETBANKING: ['123456'],
  MOCK_UPI: ['1234', '123456'],
  UPI: ['1234', '123456'],
};

/**
 * Isolated Development/Test-Only Mock Payment Authentication Service.
 *
 * Security guarantees:
 * - Never sends email or SMS via Brevo or external providers.
 * - Strictly disabled when NODE_ENV === 'production'.
 * - Stores only HMAC-SHA256 digests of challenge credentials in memory (never plaintext OTP/PIN in logs or DB).
 * - Enforces expiry, max attempts, resend cooldown, session binding, ownership, and single-use replay prevention.
 */
const challengeStore = new Map();

function assertSimulatedAuthAllowed() {
  if (process.env.NODE_ENV === 'production') {
    const err = new Error('Simulated payment authentication is disabled in production.');
    err.statusCode = 403;
    throw err;
  }
}

function getHmacSecret() {
  return (
    process.env.MOCK_PAYMENT_AUTH_SECRET ||
    process.env.JWT_SECRET ||
    'aveora-mock-payment-dev-secret-only'
  );
}

function computeCredentialHmac({ sessionId, userId, nonce, code }) {
  const payload = `${String(sessionId)}:${String(userId)}:${String(nonce)}:${String(code || '').trim()}`;
  return crypto.createHmac('sha256', getHmacSecret()).update(payload).digest('hex');
}

function signVerificationToken({ sessionId, userId, challengeId, method }) {
  const body = Buffer.from(
    JSON.stringify({
      sid: String(sessionId),
      uid: Number(userId),
      cid: String(challengeId),
      m: String(method),
      iat: Date.now(),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function getExpectedCodes(method, customTestCode) {
  assertSimulatedAuthAllowed();
  if (customTestCode) {
    return [String(customTestCode).trim()];
  }
  const normalized = String(method || 'MOCK_CARD').trim().toUpperCase();
  return DEMO_CREDENTIALS[normalized] || ['123456'];
}

function maskTarget(method, targetLabel) {
  const m = String(method || '').toUpperCase();
  if (m.includes('UPI')) {
    const raw = String(targetLabel || 'demo@upi').trim();
    return raw.slice(0, 32);
  }
  if (m.includes('NETBANK')) {
    return String(targetLabel || 'Demo NetBanking Portal').slice(0, 32);
  }
  const raw = String(targetLabel || '4242').replace(/\s+/g, '');
  const last4 = raw.slice(-4) || '4242';
  return `•••• ${last4}`;
}

function createChallengeRecord({
  sessionId,
  userId,
  method,
  amount,
  targetLabel,
  ttlMs = DEFAULT_OTP_TTL_MS,
  cooldownMs = DEFAULT_COOLDOWN_MS,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  customTestCode = null,
}) {
  assertSimulatedAuthAllowed();

  const challengeId = `AVM-AUTH-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const nonce = crypto.randomBytes(12).toString('hex');
  const now = Date.now();
  const codes = getExpectedCodes(method, customTestCode);
  const validHashes = codes.map((c) =>
    computeCredentialHmac({ sessionId, userId, nonce, code: c })
  );

  const record = {
    challengeId,
    sessionId: String(sessionId),
    userId: Number(userId),
    method: String(method || 'MOCK_CARD').toUpperCase(),
    amount: Number(amount || 0),
    maskedTarget: maskTarget(method, targetLabel),
    nonce,
    validHashes,
    createdAt: now,
    expiresAt: now + Math.max(1, Number(ttlMs) || DEFAULT_OTP_TTL_MS),
    cooldownUntil: now + Math.max(0, Number(cooldownMs ?? DEFAULT_COOLDOWN_MS)),
    attempts: 0,
    maxAttempts: Math.max(1, Number(maxAttempts) || DEFAULT_MAX_ATTEMPTS),
    used: false,
    verified: false,
    locked: false,
    verificationToken: null,
  };

  challengeStore.set(record.sessionId, record);
  return record;
}

function sanitizeChallengeResponse(record) {
  return {
    challenge_id: record.challengeId,
    payment_id: record.sessionId,
    method: record.method,
    amount: record.amount,
    masked_target: record.maskedTarget,
    expires_at: new Date(record.expiresAt).toISOString(),
    resend_available_at: new Date(record.cooldownUntil).toISOString(),
    cooldown_seconds: Math.max(0, Math.ceil((record.cooldownUntil - Date.now()) / 1000)),
    max_attempts: record.maxAttempts,
    remaining_attempts: Math.max(0, record.maxAttempts - record.attempts),
    status: record.verified ? 'AUTHENTICATION_SUCCESS' : 'AUTHENTICATION_REQUIRED',
    auth_message: record.method.includes('UPI')
      ? 'Enter your simulated Demo UPI PIN to authorize this test transaction.'
      : record.method.includes('NETBANK')
        ? 'Your simulated bank portal requires a Demo Authentication Code.'
        : 'Your bank requires additional authentication.',
    demo_mode: true,
    notice: 'SIMULATED AUTHENTICATION — No email or SMS OTP is sent.',
  };
}

/**
 * Initiate a session-bound simulated authentication challenge (Card OTP / UPI PIN / Bank Auth).
 */
function initiateChallenge(params) {
  assertSimulatedAuthAllowed();
  if (!params?.sessionId || !params?.userId) {
    const err = new Error('sessionId and userId are required to initiate simulated authentication.');
    err.statusCode = 400;
    throw err;
  }

  const existing = challengeStore.get(String(params.sessionId));
  if (existing && Number(existing.userId) !== Number(params.userId)) {
    const err = new Error('Forbidden: You do not own this payment authentication session.');
    err.statusCode = 403;
    throw err;
  }

  const record = createChallengeRecord(params);
  return sanitizeChallengeResponse(record);
}

/**
 * Resend / rotate a simulated OTP challenge while enforcing resend cooldown and invalidating prior codes.
 */
function resendChallenge({
  sessionId,
  userId,
  ttlMs = DEFAULT_OTP_TTL_MS,
  cooldownMs = DEFAULT_COOLDOWN_MS,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  customTestCode = null,
}) {
  assertSimulatedAuthAllowed();

  const existing = challengeStore.get(String(sessionId));
  if (!existing) {
    const err = new Error('No active authentication challenge found for this payment session.');
    err.statusCode = 404;
    throw err;
  }

  if (Number(existing.userId) !== Number(userId)) {
    const err = new Error('Forbidden: You do not own this payment authentication session.');
    err.statusCode = 403;
    throw err;
  }

  if (existing.verified || existing.used) {
    const err = new Error('This payment session has already been authenticated.');
    err.statusCode = 409;
    throw err;
  }

  const now = Date.now();
  if (now < existing.cooldownUntil) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.cooldownUntil - now) / 1000));
    const err = new Error(`Please wait ${retryAfterSec}s before requesting another demo OTP.`);
    err.statusCode = 429;
    err.retryAfterSeconds = retryAfterSec;
    throw err;
  }

  // Rotate nonce and challengeId so previous challenge is permanently invalidated
  const nextRecord = createChallengeRecord({
    sessionId: existing.sessionId,
    userId: existing.userId,
    method: existing.method,
    amount: existing.amount,
    targetLabel: existing.maskedTarget,
    ttlMs,
    cooldownMs,
    maxAttempts,
    customTestCode,
  });

  return sanitizeChallengeResponse(nextRecord);
}

/**
 * Validate submitted demo OTP / PIN against session-bound HMAC digest.
 */
function verifyChallenge({ sessionId, challengeId = null, userId, code }) {
  assertSimulatedAuthAllowed();

  const record = challengeStore.get(String(sessionId));
  if (!record) {
    const err = new Error('Authentication challenge not found or not initiated for this session.');
    err.statusCode = 404;
    throw err;
  }

  if (Number(record.userId) !== Number(userId)) {
    const err = new Error('Forbidden: You do not own this payment authentication session.');
    err.statusCode = 403;
    throw err;
  }

  if (challengeId && String(challengeId) !== String(record.challengeId)) {
    const err = new Error('Stale or invalid authentication challenge reference. Please use the latest OTP challenge.');
    err.statusCode = 400;
    throw err;
  }

  if (record.used || record.verified) {
    const err = new Error('OTP has already been used for this session.');
    err.statusCode = 409;
    err.code = 'OTP_ALREADY_USED';
    throw err;
  }

  if (Date.now() > record.expiresAt) {
    const err = new Error('Demo OTP has expired. Please request a new OTP or start a new payment session.');
    err.statusCode = 400;
    err.code = 'OTP_EXPIRED';
    throw err;
  }

  if (record.locked || record.attempts >= record.maxAttempts) {
    record.locked = true;
    const err = new Error('Maximum OTP verification attempts exceeded. Please restart authentication.');
    err.statusCode = 429;
    err.code = 'OTP_MAX_ATTEMPTS';
    throw err;
  }

  const submitted = String(code || '').trim();
  if (!submitted) {
    const err = new Error('Demo authentication code is required.');
    err.statusCode = 400;
    throw err;
  }

  record.attempts += 1;

  const candidateHash = computeCredentialHmac({
    sessionId: record.sessionId,
    userId: record.userId,
    nonce: record.nonce,
    code: submitted,
  });

  const candidateBuf = Buffer.from(candidateHash, 'hex');
  const isMatch = record.validHashes.some((expectedHex) => {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return expectedBuf.length === candidateBuf.length && crypto.timingSafeEqual(expectedBuf, candidateBuf);
  });

  if (!isMatch) {
    const remaining = Math.max(0, record.maxAttempts - record.attempts);
    if (remaining === 0) {
      record.locked = true;
      const err = new Error('Maximum OTP verification attempts exceeded. Authentication failed.');
      err.statusCode = 429;
      err.code = 'OTP_MAX_ATTEMPTS';
      err.remainingAttempts = 0;
      throw err;
    }
    const err = new Error(`Invalid demo authentication code. ${remaining} attempt(s) remaining.`);
    err.statusCode = 400;
    err.code = 'OTP_INVALID';
    err.remainingAttempts = remaining;
    throw err;
  }

  // Single-use: mark used & verified and issue verification token
  record.used = true;
  record.verified = true;
  record.verificationToken = signVerificationToken({
    sessionId: record.sessionId,
    userId: record.userId,
    challengeId: record.challengeId,
    method: record.method,
  });

  return {
    verified: true,
    status: 'AUTHENTICATION_SUCCESS',
    challenge_id: record.challengeId,
    payment_id: record.sessionId,
    verification_token: record.verificationToken,
    demo_mode: true,
  };
}

/**
 * Confirm backend authentication succeeded for this exact session and user before payment capture.
 */
function hasVerifiedChallenge({ sessionId, userId, verificationToken = null }) {
  assertSimulatedAuthAllowed();
  const record = challengeStore.get(String(sessionId));
  if (!record) return false;
  if (Number(record.userId) !== Number(userId)) return false;
  if (!record.verified || !record.used) return false;
  if (Date.now() > record.expiresAt + 10 * 60 * 1000) return false; // 10 min post-auth completion grace
  if (verificationToken && record.verificationToken !== verificationToken) return false;
  return true;
}

/**
 * Mark verification consumed after payment completes so replay cannot reuse an already-settled session.
 */
function consumeChallenge(sessionId) {
  challengeStore.delete(String(sessionId));
}

function getChallengeState(sessionId) {
  return challengeStore.get(String(sessionId)) || null;
}

function _clearAllChallengesForTest() {
  if (process.env.NODE_ENV !== 'production') {
    challengeStore.clear();
  }
}

module.exports = {
  DEFAULT_OTP_TTL_MS,
  DEFAULT_COOLDOWN_MS,
  DEFAULT_MAX_ATTEMPTS,
  assertSimulatedAuthAllowed,
  initiateChallenge,
  resendChallenge,
  verifyChallenge,
  hasVerifiedChallenge,
  consumeChallenge,
  getChallengeState,
  _clearAllChallengesForTest,
};
