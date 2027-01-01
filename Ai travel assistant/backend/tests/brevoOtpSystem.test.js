'use strict';

require('dotenv').config();
const assert = require('assert');
const express = require('express');
const http = require('http');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-at-least-32-characters-long';
process.env.OTP_SECRET = process.env.OTP_SECRET || 'test-otp-hmac-secret-at-least-32-chars';

const { initRedis, closeRedis, getRedisClient } = require('../config/redis');
const { sequelize, User, Trip, Booking } = require('../models');
const emailService = require('../services/emailService');
const redisOtpService = require('../services/redisOtpService');
const redisCacheService = require('../services/redisCacheService');
const authRoutes = require('../routes/authRoutes');
const bookingOtpRoutes = require('../routes/bookingOtpRoutes');

async function httpJson(baseUrl, path, body, headers = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

async function runTests() {
  console.log('🧪 Starting Aveora Redis + Brevo API (fetch) OTP Test Suite...\n');

  await initRedis();
  await sequelize.authenticate();

  const capturedRequests = [];
  const origFetch = globalThis.fetch;
  let mockMode = 'success';

  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith('https://api.brevo.com/')) {
      const payload = JSON.parse(options?.body || '{}');
      capturedRequests.push({ url, payload, headers: options?.headers });

      if (mockMode === 'invalid_key') {
        return {
          ok: false,
          status: 401,
          json: async () => ({ code: 'unauthorized', message: 'Key not found' })
        };
      }
      if (mockMode === 'server_error') {
        return {
          ok: false,
          status: 500,
          json: async () => ({ message: 'Brevo internal error' })
        };
      }
      return {
        ok: true,
        status: 201,
        json: async () => ({ messageId: `<brevo-fetch-${capturedRequests.length}@aveora.travel>` })
      };
    }
    return origFetch(url, options);
  };

  process.env.BREVO_API_KEY = 'xkeysib-test-mock-api-key-1234567890';
  process.env.BREVO_SENDER_EMAIL = 'noreply@aveora.travel';
  process.env.BREVO_SENDER_NAME = 'Aveora Travel Assistant';

  let userA, userB, tripA, bookingA, bookingB, httpServer, baseUrl;

  try {
    // 1. Brevo API via native fetch
    const sendOk = await emailService.sendPasswordResetOtpEmail({
      user: { name: 'Aditya', email: 'aditya@aveora.travel' },
      otpCode: '654321',
      expiresInMinutes: 5
    });
    assert.strictEqual(sendOk.success, true);
    assert.strictEqual(sendOk.acceptedByApi, true);
    assert.ok(sendOk.messageId);
    assert.strictEqual(capturedRequests[0].url, 'https://api.brevo.com/v3/smtp/email');
    assert.strictEqual(capturedRequests[0].headers['api-key'], process.env.BREVO_API_KEY);

    mockMode = 'invalid_key';
    const badKeyRes = await emailService.sendEmail({ to: 'aditya@aveora.travel', subject: 'Test', text: 'Hello' });
    assert.strictEqual(badKeyRes.success, false);
    assert.strictEqual(badKeyRes.httpStatus, 401);

    mockMode = 'server_error';
    const serverErrRes = await emailService.sendEmail({ to: 'aditya@aveora.travel', subject: 'Test', text: 'Hello' });
    assert.strictEqual(serverErrRes.success, false);
    assert.strictEqual(serverErrRes.httpStatus, 500);
    mockMode = 'success';
    console.log('✅ 1. Brevo API (native fetch) sending & error handling passed');

    // Create test users & bookings in PostgreSQL
    const ts = Date.now();
    userA = await User.create({
      name: 'User A',
      email: `usera_${ts}@aveora.travel`,
      password: 'AveoraInit!2026',
      role: 'user',
      email_verified: true,
      account_status: 'active'
    });
    userB = await User.create({
      name: 'User B',
      email: `userb_${ts}@aveora.travel`,
      password: 'AveoraInit!2026',
      role: 'user',
      email_verified: true,
      account_status: 'active'
    });

    tripA = await Trip.create({
      user_id: userA.id,
      title: 'Mumbai to Delhi',
      source: 'MMCT',
      destination: 'NDLS',
      start_date: '2027-02-01',
      end_date: '2027-02-02'
    });

    bookingA = await Booking.create({
      user_id: userA.id,
      trip_id: tripA.id,
      booking_reference: `TIQ-BR-A-${ts}`,
      source_station_code: 'MMCT',
      destination_station_code: 'NDLS',
      train_number: '12951',
      travel_class: '2A',
      ticket_fare: 2850,
      payment_status: 'Unpaid',
      booking_status: 'Pending',
      expires_at: new Date(Date.now() + 30 * 60 * 1000)
    });

    bookingB = await Booking.create({
      user_id: userA.id,
      trip_id: tripA.id,
      booking_reference: `TIQ-BR-B-${ts}`,
      source_station_code: 'MMCT',
      destination_station_code: 'NDLS',
      train_number: '12951',
      travel_class: '3A',
      ticket_fare: 1950,
      payment_status: 'Unpaid',
      booking_status: 'Pending',
      expires_at: new Date(Date.now() + 30 * 60 * 1000)
    });

    const redisClient = getRedisClient();
    assert.ok(redisClient, 'Existing Redis client must be connected');

    // 2. Verify exact Redis key namespaces, HMAC storage, TTL, attempts, cooldown, and existing cache isolation
    await redisCacheService.setJson('cache:test:preserve', { ok: true }, 60);

    const issuedPwd = await redisOtpService.issueAveoraOtp({
      purpose: 'password',
      challengeId: String(userA.id),
      userId: userA.id,
      ttlSeconds: 300,
      enforceCooldown: false
    });
    assert.strictEqual(issuedPwd.success, true);

    const pwdKey = redisOtpService.getAveoraOtpKey('password', String(userA.id));
    assert.strictEqual(pwdKey, `aveora:otp:password:${userA.id}`);
    const storedHash = await redisClient.get(pwdKey);
    assert.ok(storedHash && !storedHash.includes(issuedPwd.otpCode), 'Plain OTP must NEVER be stored in Redis');
    const ttl = await redisClient.ttl(pwdKey);
    assert.ok(ttl > 290 && ttl <= 300, 'OTP key must have 5-minute TTL');

    // Purpose isolation
    const wrongPurpose = await redisOtpService.verifyAveoraOtp({
      purpose: 'booking',
      challengeId: String(userA.id),
      userId: userA.id,
      otpCode: issuedPwd.otpCode
    });
    assert.strictEqual(wrongPurpose.success, false);

    // Booking key namespace & isolation
    const bookingChallengeA = `${userA.id}:${bookingA.id}`;
    const issuedBkA = await redisOtpService.issueAveoraOtp({
      purpose: 'booking',
      challengeId: bookingChallengeA,
      userId: userA.id,
      bookingId: bookingA.id,
      enforceCooldown: false
    });
    const bkKey = redisOtpService.getAveoraOtpKey('booking', bookingChallengeA);
    assert.strictEqual(bkKey, `aveora:otp:booking:${bookingChallengeA}`);

    const crossBooking = await redisOtpService.verifyAveoraOtp({
      purpose: 'booking',
      challengeId: `${userA.id}:${bookingB.id}`,
      userId: userA.id,
      bookingId: bookingB.id,
      otpCode: issuedBkA.otpCode
    });
    assert.strictEqual(crossBooking.success, false);

    // Max 5 attempts on aveora:otp:attempts:{challengeId}
    const attemptsChallenge = `${userA.id}:${bookingB.id}`;
    await redisOtpService.issueAveoraOtp({
      purpose: 'booking',
      challengeId: attemptsChallenge,
      userId: userA.id,
      bookingId: bookingB.id,
      enforceCooldown: false
    });
    for (let i = 1; i <= 4; i++) {
      const r = await redisOtpService.verifyAveoraOtp({
        purpose: 'booking',
        challengeId: attemptsChallenge,
        userId: userA.id,
        bookingId: bookingB.id,
        otpCode: '000000'
      });
      assert.strictEqual(r.remainingAttempts, 5 - i);
      const attCount = await redisClient.get(redisOtpService.getAveoraAttemptsKey(attemptsChallenge));
      assert.strictEqual(Number(attCount), i);
    }
    const fifth = await redisOtpService.verifyAveoraOtp({
      purpose: 'booking',
      challengeId: attemptsChallenge,
      userId: userA.id,
      bookingId: bookingB.id,
      otpCode: '000000'
    });
    assert.strictEqual(fifth.locked, true);
    assert.strictEqual(await redisClient.get(redisOtpService.getAveoraOtpKey('booking', attemptsChallenge)), null);

    // Redis TTL expiration
    const expChallenge = `exp_${ts}`;
    const issuedExp = await redisOtpService.issueAveoraOtp({
      purpose: 'password',
      challengeId: expChallenge,
      ttlSeconds: 1,
      enforceCooldown: false
    });
    await new Promise((r) => setTimeout(r, 1200));
    const expRes = await redisOtpService.verifyAveoraOtp({
      purpose: 'password',
      challengeId: expChallenge,
      otpCode: issuedExp.otpCode
    });
    assert.strictEqual(expRes.expired, true);

    // Existing cache key untouched
    const cachedVal = await redisCacheService.getJson('cache:test:preserve');
    assert.deepStrictEqual(cachedVal, { ok: true }, 'Existing Redis cache keys must remain intact');
    await redisClient.del('cache:test:preserve');
    console.log('✅ 2. Redis namespaces, HMAC, TTL expiry, 5-attempt lockout, and cache isolation passed');

    // 3. E2E API Integration (Forgot Password + Booking OTP + IDOR)
    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/booking', bookingOtpRoutes);
    httpServer = http.createServer(app);
    await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
    baseUrl = `http://127.0.0.1:${httpServer.address().port}`;

    // Clear any prior cooldown
    await redisClient.del(redisOtpService.getAveoraCooldownKey(`pwd:${userA.email}`));

    const beforeCount = capturedRequests.length;
    const forgotRes = await httpJson(baseUrl, '/api/auth/forgot-password', { email: userA.email });
    assert.strictEqual(forgotRes.status, 200);
    assert.strictEqual(forgotRes.data.otp, undefined);

    await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual(capturedRequests.length, beforeCount + 1);
    const resetOtp = capturedRequests[capturedRequests.length - 1].payload.htmlContent.match(/>(\d{6})<\/div>/)[1];

    // Resend cooldown 429
    const cooldownRes = await httpJson(baseUrl, '/api/auth/forgot-password', { email: userA.email });
    assert.strictEqual(cooldownRes.status, 429);

    const verifyReset = await httpJson(baseUrl, '/api/auth/verify-reset-otp', {
      email: userA.email,
      otp: resetOtp
    });
    assert.strictEqual(verifyReset.status, 200);
    assert.ok(verifyReset.data.resetToken);

    // Replay OTP fails
    const replayReset = await httpJson(baseUrl, '/api/auth/verify-reset-otp', {
      email: userA.email,
      otp: resetOtp
    });
    assert.strictEqual(replayReset.status, 400);

    const applyReset = await httpJson(baseUrl, '/api/auth/reset-password', {
      email: userA.email,
      resetToken: verifyReset.data.resetToken,
      newPassword: 'AveoraNewPass!2027'
    });
    assert.strictEqual(applyReset.status, 200);

    const loginA = await httpJson(baseUrl, '/api/auth/login', {
      email: userA.email,
      password: 'AveoraNewPass!2027'
    });
    assert.strictEqual(loginA.status, 200);
    assert.ok(loginA.data.token);

    const loginB = await httpJson(baseUrl, '/api/auth/login', {
      email: userB.email,
      password: 'AveoraInit!2026'
    });
    assert.strictEqual(loginB.status, 200);

    // Unauthorized booking verification (User B -> User A's booking)
    const idorSend = await httpJson(
      baseUrl,
      '/api/booking/send-otp',
      { bookingId: bookingA.id },
      { Authorization: `Bearer ${loginB.data.token}` }
    );
    assert.strictEqual(idorSend.status, 403);

    // Authorized booking OTP flow
    await redisClient.del(redisOtpService.getAveoraCooldownKey(String(userA.id)));
    const sendBk = await httpJson(
      baseUrl,
      '/api/booking/send-otp',
      { bookingId: bookingA.id },
      { Authorization: `Bearer ${loginA.data.token}` }
    );
    assert.strictEqual(sendBk.status, 200);
    assert.ok(sendBk.data.maskedEmail.includes('***'));

    const bkOtp = capturedRequests[capturedRequests.length - 1].payload.htmlContent.match(/>(\d{6})<\/div>/)[1];
    const verifyBk = await httpJson(
      baseUrl,
      '/api/booking/verify-otp',
      { bookingId: bookingA.id, otp: bkOtp },
      { Authorization: `Bearer ${loginA.data.token}` }
    );
    assert.strictEqual(verifyBk.status, 200);
    assert.strictEqual(verifyBk.data.verified, true);

    // Replay booking OTP fails
    const replayBk = await httpJson(
      baseUrl,
      '/api/booking/verify-otp',
      { bookingId: bookingA.id, otp: bkOtp },
      { Authorization: `Bearer ${loginA.data.token}` }
    );
    assert.strictEqual(replayBk.status, 400);
    console.log('✅ 3. Password Reset OTP & Booking OTP E2E + IDOR + replay protection passed');

    // 4. Redis outage fail-closed test
    await closeRedis();
    const failClosedIssue = await redisOtpService.issueAveoraOtp({
      purpose: 'password',
      challengeId: String(userA.id)
    });
    assert.strictEqual(failClosedIssue.success, false);
    assert.strictEqual(failClosedIssue.statusCode, 503);
    assert.strictEqual(failClosedIssue.failClosed, true);

    const outageApiRes = await httpJson(baseUrl, '/api/auth/forgot-password', { email: userA.email });
    assert.strictEqual(outageApiRes.status, 503);
    console.log('✅ 4. Redis connection failure fail-closed (503) test passed');
  } finally {
    globalThis.fetch = origFetch;
    if (httpServer) await new Promise((r) => httpServer.close(r));
    if (bookingA) await Booking.destroy({ where: { id: bookingA.id }, force: true }).catch(() => {});
    if (bookingB) await Booking.destroy({ where: { id: bookingB.id }, force: true }).catch(() => {});
    if (tripA) await Trip.destroy({ where: { id: tripA.id }, force: true }).catch(() => {});
    if (userA) await User.destroy({ where: { id: userA.id }, force: true }).catch(() => {});
    if (userB) await User.destroy({ where: { id: userB.id }, force: true }).catch(() => {});
    await closeRedis();
    await sequelize.close();
  }

  console.log('\n🎉 ALL REDIS + BREVO API OTP TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});
