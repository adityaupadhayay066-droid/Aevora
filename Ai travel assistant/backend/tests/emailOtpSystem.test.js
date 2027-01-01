'use strict';

require('dotenv').config();
const assert = require('assert');
const net = require('net');
const crypto = require('crypto');
const express = require('express');
const http = require('http');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-at-least-32-characters-long';
process.env.OTP_HMAC_SECRET = process.env.OTP_HMAC_SECRET || 'test-otp-hmac-secret-at-least-32-chars';

const { initRedis, closeRedis, getRedisClient } = require('../config/redis');
const { sequelize, User, OtpVerification } = require('../models');
const emailService = require('../services/emailService');
const redisOtpService = require('../services/redisOtpService');
const authRoutes = require('../routes/authRoutes');

/**
 * Lightweight RFC 5321 SMTP test server for real Nodemailer TCP + AUTH + DATA verification
 * without needing external internet credentials.
 */
function startLocalSmtpTestServer({ expectedUser, expectedPass, rejectRecipient = null } = {}) {
  const receivedMessages = [];

  const server = net.createServer((socket) => {
    let stage = 'INIT';
    let authUser = '';
    let authPass = '';
    let currentMail = { from: '', to: [], data: '' };
    let buffer = '';

    socket.write('220 localhost ESMTP AveoraTestSMTP\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');

      if (stage === 'DATA') {
        const endIdx = buffer.indexOf('\r\n.\r\n');
        if (endIdx !== -1) {
          currentMail.data = buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          receivedMessages.push({ ...currentMail });
          stage = 'READY';
          socket.write('250 2.0.0 OK queued\r\n');
        }
        return;
      }

      let nlIdx;
      while ((nlIdx = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, nlIdx);
        buffer = buffer.slice(nlIdx + 2);
        const upper = line.toUpperCase();

        if (stage === 'AUTH_USER') {
          authUser = Buffer.from(line, 'base64').toString('utf8');
          stage = 'AUTH_PASS';
          socket.write('334 UGFzc3dvcmQ6\r\n'); // Password:
          continue;
        }
        if (stage === 'AUTH_PASS') {
          authPass = Buffer.from(line, 'base64').toString('utf8');
          if (authUser === expectedUser && authPass === expectedPass) {
            stage = 'READY';
            socket.write('235 2.7.0 Authentication successful\r\n');
          } else {
            stage = 'INIT';
            socket.write('535 5.7.8 Authentication credentials invalid\r\n');
          }
          continue;
        }

        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-localhost Hello\r\n250-AUTH LOGIN PLAIN\r\n250 OK\r\n');
        } else if (upper.startsWith('AUTH PLAIN')) {
          const b64 = line.slice('AUTH PLAIN'.length).trim();
          const decoded = Buffer.from(b64, 'base64').toString('utf8').split('\0');
          const user = decoded[1] || '';
          const pass = decoded[2] || '';
          if (user === expectedUser && pass === expectedPass) {
            stage = 'READY';
            socket.write('235 2.7.0 Authentication successful\r\n');
          } else {
            socket.write('535 5.7.8 Authentication credentials invalid\r\n');
          }
        } else if (upper.startsWith('AUTH LOGIN')) {
          stage = 'AUTH_USER';
          socket.write('334 VXNlcm5hbWU6\r\n'); // Username:
        } else if (upper.startsWith('MAIL FROM:')) {
          currentMail = { from: line.slice(10).trim(), to: [], data: '' };
          socket.write('250 2.1.0 OK\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          const rcpt = line.slice(8).trim();
          if (rejectRecipient && rcpt.toLowerCase().includes(rejectRecipient.toLowerCase())) {
            socket.write('550 5.1.1 The email account does not exist\r\n');
          } else {
            currentMail.to.push(rcpt);
            socket.write('250 2.1.5 OK\r\n');
          }
        } else if (upper === 'DATA') {
          stage = 'DATA';
          socket.write('354 Start mail input; end with <CRLF>.<CRLF>\r\n');
          break;
        } else if (upper === 'QUIT') {
          socket.write('221 2.0.0 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        port: addr.port,
        receivedMessages,
        close: () => new Promise((r) => server.close(r))
      });
    });
  });
}

async function httpJson(baseUrl, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

async function runTests() {
  console.log('🧪 Starting Aveora Nodemailer & Email OTP System Test Suite...\n');

  await initRedis();
  await sequelize.authenticate();

  const smtpUser = 'mailer@aveora.travel';
  const smtpPass = 'SuperSecretAppPass!123';
  const smtpServer = await startLocalSmtpTestServer({
    expectedUser: smtpUser,
    expectedPass: smtpPass,
    rejectRecipient: 'nonexistent@invalid.local'
  });

  // Configure env exclusively for backend SMTP
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(smtpServer.port);
  process.env.SMTP_USER = smtpUser;
  process.env.SMTP_PASS = smtpPass;
  process.env.SMTP_FROM_EMAIL = 'noreply@aveora.travel';
  process.env.SMTP_FROM_NAME = 'Aveora Travel Assistant';
  emailService.resetTransporter();

  // 1. SMTP Authentication & Connection Verification
  const verifyOk = await emailService.verifySmtpConnection();
  assert.strictEqual(verifyOk.ok, true, 'SMTP connection verification should succeed with valid credentials');
  console.log('✅ 1. SMTP authentication & connection verification passed');

  // 2. Invalid SMTP Credentials
  process.env.SMTP_PASS = 'WrongPassword999';
  emailService.resetTransporter();
  const verifyBad = await emailService.verifySmtpConnection();
  assert.strictEqual(verifyBad.ok, false, 'SMTP verification should fail with invalid credentials');
  console.log('✅ 2. Invalid SMTP credentials rejected properly');

  // Restore valid credentials
  process.env.SMTP_PASS = smtpPass;
  emailService.resetTransporter();

  // 3. Actual Email Sending & Invalid Recipient
  const sentRes = await emailService.sendPasswordResetOtpEmail({
    user: { name: 'Test Traveler', email: 'traveler@aveora.travel' },
    otpCode: '482913',
    expiresInMinutes: 5
  });
  assert.strictEqual(sentRes.success, true, 'Valid email should be delivered via SMTP');
  assert.strictEqual(smtpServer.receivedMessages.length, 1, 'SMTP server should receive 1 email');
  assert.ok(smtpServer.receivedMessages[0].data.includes('482913'), 'Delivered email should contain OTP');
  assert.ok(smtpServer.receivedMessages[0].data.includes('Aveora'), 'Delivered email should be Aveora-branded');

  const badRecipientRes = await emailService.sendEmail({
    to: 'nonexistent@invalid.local',
    subject: 'Test',
    text: 'Hello'
  });
  assert.strictEqual(badRecipientRes.success, false, 'SMTP 550 invalid recipient should return failure');

  const malformedRecipientRes = await emailService.sendEmail({
    to: 'not-an-email',
    subject: 'Test',
    text: 'Hello'
  });
  assert.strictEqual(malformedRecipientRes.success, false, 'Malformed email should be rejected before SMTP');
  console.log('✅ 3. Actual email delivery & invalid recipient handling passed');

  // 4. Booking Confirmation & Cancellation Email Templates
  const confirmRes = await emailService.sendBookingConfirmation({
    user: { name: 'Aarav', email: 'aarav@aveora.travel' },
    booking: {
      id: 101,
      booking_reference: 'TIQ-BR-TEST01',
      train_number: '12951',
      source_station_code: 'MMCT',
      destination_station_code: 'NDLS',
      travel_class: '2A',
      total_passengers: 2,
      ticket_fare: 5400
    }
  });
  assert.strictEqual(confirmRes.success, true, 'Booking confirmation email should succeed');

  const cancelRes = await emailService.sendBookingCancellationEmail({
    user: { name: 'Aarav', email: 'aarav@aveora.travel' },
    booking: { id: 101, booking_reference: 'TIQ-BR-TEST01' },
    refundAmount: 4860,
    cancellationCharge: 540,
    reason: 'Plans changed'
  });
  assert.strictEqual(cancelRes.success, true, 'Booking cancellation email should succeed');
  console.log('✅ 4. Aveora booking confirmation & cancellation email templates passed');

  // 5. OTP Generation, HMAC Storage, Invalidation, Max Attempts, Single-Use, Expiry
  const otp1 = redisOtpService.generateSecureOtp(6);
  assert.match(otp1, /^\d{6}$/, 'OTP must be 6 digits');

  const testSubject = `unit_otp_${Date.now()}`;
  const issued1 = await redisOtpService.issueOtp({
    subject: testSubject,
    channel: 'email',
    purpose: 'password_reset',
    ttlSeconds: 300,
    cooldownSeconds: 60,
    maxAttempts: 5,
    enforceCooldown: true
  });
  assert.strictEqual(issued1.success, true);

  const redisClient = getRedisClient();
  if (redisClient) {
    const rawStored = await redisClient.get(redisOtpService.getOtpKey('email', 'password_reset', testSubject));
    assert.ok(rawStored && !rawStored.includes(issued1.otpCode), 'Plain OTP must NEVER be stored in Redis');
  }

  // Cooldown check
  const cooldownBlocked = await redisOtpService.issueOtp({
    subject: testSubject,
    channel: 'email',
    purpose: 'password_reset',
    enforceCooldown: true
  });
  assert.strictEqual(cooldownBlocked.success, false);
  assert.strictEqual(cooldownBlocked.cooldownActive, true);

  // Invalidate previous OTP when new one is issued (bypassing cooldown for test)
  const issued2 = await redisOtpService.issueOtp({
    subject: testSubject,
    channel: 'email',
    purpose: 'password_reset',
    enforceCooldown: false
  });
  assert.strictEqual(issued2.success, true);

  if (issued1.otpCode !== issued2.otpCode) {
    const oldVerify = await redisOtpService.verifyOtpAtomic({
      subject: testSubject,
      otpCode: issued1.otpCode,
      channel: 'email',
      purpose: 'password_reset'
    });
    assert.strictEqual(oldVerify.success, false, 'Previous OTP must be invalidated when new OTP is generated');
  }

  // Re-issue clean OTP for max-attempts test (5 attempts)
  const issued3 = await redisOtpService.issueOtp({
    subject: `${testSubject}_attempts`,
    channel: 'email',
    purpose: 'password_reset',
    enforceCooldown: false
  });
  for (let i = 1; i <= 4; i++) {
    const wrong = await redisOtpService.verifyOtpAtomic({
      subject: `${testSubject}_attempts`,
      otpCode: '000000',
      channel: 'email',
      purpose: 'password_reset'
    });
    assert.strictEqual(wrong.success, false);
    assert.strictEqual(wrong.remainingAttempts, 5 - i);
  }
  const fifthWrong = await redisOtpService.verifyOtpAtomic({
    subject: `${testSubject}_attempts`,
    otpCode: '000000',
    channel: 'email',
    purpose: 'password_reset'
  });
  assert.strictEqual(fifthWrong.success, false);
  assert.strictEqual(fifthWrong.locked, true, '5th failed attempt must lock & invalidate OTP');

  // Verify single-use
  const issued4 = await redisOtpService.issueOtp({
    subject: `${testSubject}_single`,
    channel: 'email',
    purpose: 'password_reset',
    enforceCooldown: false
  });
  const firstUse = await redisOtpService.verifyOtpAtomic({
    subject: `${testSubject}_single`,
    otpCode: issued4.otpCode,
    channel: 'email',
    purpose: 'password_reset'
  });
  assert.strictEqual(firstUse.success, true);
  const replayUse = await redisOtpService.verifyOtpAtomic({
    subject: `${testSubject}_single`,
    otpCode: issued4.otpCode,
    channel: 'email',
    purpose: 'password_reset'
  });
  assert.strictEqual(replayUse.success, false, 'OTP replay must fail (single-use)');

  // Verify expiry (1s TTL)
  const issuedExp = await redisOtpService.issueOtp({
    subject: `${testSubject}_exp`,
    channel: 'email',
    purpose: 'password_reset',
    ttlSeconds: 1,
    enforceCooldown: false
  });
  await new Promise((r) => setTimeout(r, 1200));
  const expiredVerify = await redisOtpService.verifyOtpAtomic({
    subject: `${testSubject}_exp`,
    otpCode: issuedExp.otpCode,
    channel: 'email',
    purpose: 'password_reset'
  });
  assert.strictEqual(expiredVerify.success, false);
  assert.strictEqual(expiredVerify.expired, true, 'Expired OTP must be rejected');
  console.log('✅ 5. OTP generation, HMAC storage, cooldown, invalidation, 5-attempt lockout, single-use, and expiry passed');

  // 6. End-to-End API Integration: forgot-password -> verify-reset-otp -> reset-password -> login
  const testEmail = `otp_e2e_${Date.now()}@aveora.travel`;
  const initialPass = 'AveoraInit!2026';
  const newPass = 'AveoraNewPass!2027';

  const user = await User.create({
    name: 'OTP E2E User',
    email: testEmail,
    password: initialPass,
    role: 'user',
    email_verified: true,
    account_status: 'active'
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  const httpServer = http.createServer(app);
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;

  try {
    const beforeCount = smtpServer.receivedMessages.length;

    // 6a. Anti-enumeration check: unknown email returns same 200 generic message
    const unknownRes = await httpJson(baseUrl, '/api/auth/forgot-password', {
      email: `unknown_${Date.now()}@aveora.travel`
    });
    assert.strictEqual(unknownRes.status, 200);
    assert.strictEqual(unknownRes.data.success, true);
    assert.strictEqual(unknownRes.data.otp, undefined, 'OTP must never be returned in API response');

    // 6b. Known email forgot-password
    const forgotRes = await httpJson(baseUrl, '/api/auth/forgot-password', { email: testEmail });
    assert.strictEqual(forgotRes.status, 200);
    assert.strictEqual(forgotRes.data.message, unknownRes.data.message, 'Responses must match to prevent enumeration');
    assert.strictEqual(forgotRes.data.otp, undefined, 'OTP must never be returned in API response');

    // Wait briefly for async email dispatch
    await new Promise((r) => setTimeout(r, 150));
    assert.strictEqual(smtpServer.receivedMessages.length, beforeCount + 1, 'OTP email should be delivered');
    const rawEmail = smtpServer.receivedMessages[smtpServer.receivedMessages.length - 1].data;
    const otpMatch = rawEmail.match(/\b(\d{6})\b/);
    assert.ok(otpMatch, 'Delivered email must contain the 6-digit OTP');
    const deliveredOtp = otpMatch[1];

    // 6c. 60-second resend cooldown check
    const secondForgot = await httpJson(baseUrl, '/api/auth/forgot-password', { email: testEmail });
    assert.strictEqual(secondForgot.status, 429, 'Resend within 60s must return 429');

    // 6d. Verify OTP
    const verifyRes = await httpJson(baseUrl, '/api/auth/verify-reset-otp', {
      email: testEmail,
      otp: deliveredOtp
    });
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.success, true);
    assert.ok(verifyRes.data.resetToken, 'verify-reset-otp should return a single-use resetToken');

    // 6e. Replay OTP must fail
    const replayOtpRes = await httpJson(baseUrl, '/api/auth/verify-reset-otp', {
      email: testEmail,
      otp: deliveredOtp
    });
    assert.strictEqual(replayOtpRes.status, 400, 'Replaying consumed OTP must fail');

    // 6f. Reset Password
    const resetRes = await httpJson(baseUrl, '/api/auth/reset-password', {
      email: testEmail,
      resetToken: verifyRes.data.resetToken,
      newPassword: newPass
    });
    assert.strictEqual(resetRes.status, 200);
    assert.strictEqual(resetRes.data.success, true);

    // 6g. Replay resetToken must fail
    const replayTokenRes = await httpJson(baseUrl, '/api/auth/reset-password', {
      email: testEmail,
      resetToken: verifyRes.data.resetToken,
      newPassword: 'AnotherPass!2028'
    });
    assert.strictEqual(replayTokenRes.status, 400, 'Replaying consumed resetToken must fail');

    // 6h. Password-changed confirmation email delivered
    await new Promise((r) => setTimeout(r, 150));
    const lastEmail = smtpServer.receivedMessages[smtpServer.receivedMessages.length - 1].data;
    assert.ok(lastEmail.includes('Password Successfully Changed') || lastEmail.includes('Password Was Changed'));

    // 6i. Login with old password fails, login with new password succeeds
    const oldLogin = await httpJson(baseUrl, '/api/auth/login', { email: testEmail, password: initialPass });
    assert.notStrictEqual(oldLogin.status, 200, 'Old password must be rejected');

    const newLogin = await httpJson(baseUrl, '/api/auth/login', { email: testEmail, password: newPass });
    assert.strictEqual(newLogin.status, 200, 'Login with new password must succeed');
    assert.ok(newLogin.data.token, 'Login must return JWT token');

    console.log('✅ 6. End-to-end forgot-password -> verify-reset-otp -> reset-password -> login passed');
  } finally {
    await new Promise((r) => httpServer.close(r));
    await User.destroy({ where: { id: user.id }, force: true }).catch(() => {});
    if (redisClient) {
      await redisClient.del(redisOtpService.getCooldownKey('email', 'password_reset', testEmail)).catch(() => {});
    }
    await smtpServer.close();
    await closeRedis();
    await sequelize.close();
  }

  console.log('\n🎉 ALL EMAIL & OTP SYSTEM TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});
