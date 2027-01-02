'use strict';

require('dotenv').config();
const assert = require('assert');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

const {
  sequelize, User, Trip, Booking, Wallet, WalletTransaction, Transaction, PaymentLog, Session,
  HotelReservation, TransportBooking, TransportService,
} = require('../models');
const { paymentsRouter, reservationsRouter } = require('../routes/mockPaymentRoutes');
const paymentRoutes = require('../routes/paymentRoutes');
const walletRoutes = require('../routes/walletRoutes');
const MockAuthOtpService = require('../services/payment/MockAuthOtpService');
const { up: runMig005 } = require('../migrations/005_mock_payment_indexes');
const { generateBookingReference } = require('../services/bookingLifecycleService');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/payments', paymentsRouter);
  app.use('/api/reservations', reservationsRouter);
  app.use('/api/payment', paymentRoutes);
  app.use('/api/wallet', walletRoutes);
  return app;
}

function reqJson(server, method, path, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const r = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          let parsed = buf.toString('utf8');
          try { parsed = JSON.parse(parsed); } catch {}
          resolve({ status: res.statusCode, headers: res.headers, body: parsed, raw: buf });
        });
      }
    );
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

async function makeToken(user) {
  const sid = `sess_mock_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await Session.create({
    session_id: sid,
    user_id: user.id,
    device_id: 'mock-test-dev',
    expires_at: new Date(Date.now() + 3600 * 1000),
  });
  return jwt.sign(
    { id: user.id, sessionId: sid, role: user.role, roleVersion: user.role_version || 1 },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

async function run() {
  console.log('\n================================================================');
  console.log('Aveora Internal Mock Payment Gateway Test Suite');
  console.log('================================================================\n');

  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test_jwt_secret_mock_gateway_1234567890';
  process.env.DISABLE_RATE_LIMIT = 'true';
  process.env.NODE_ENV = 'test';

  await sequelize.authenticate();
  await runMig005();
  await sequelize.sync({ alter: false });

  const server = await new Promise((resolve) => {
    const s = makeApp().listen(0, '127.0.0.1', () => resolve(s));
  });

  const createdUserIds = [];
  const createdBookingIds = [];
  const createdHotelIds = [];
  const createdTransportBookingIds = [];
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  FAIL: ${name}\n     -> ${err.message}`);
      failed++;
    }
  }

  try {
    const ts = Date.now();
    const userA = await User.create({
      name: 'Mock Tester A',
      email: `mock_a_${ts}@example.com`,
      password: 'StrongPassword#123',
      role: 'user',
      account_status: 'active',
      email_verified: true,
    });
    const userB = await User.create({
      name: 'Mock Tester B',
      email: `mock_b_${ts}@example.com`,
      password: 'StrongPassword#123',
      role: 'user',
      account_status: 'active',
      email_verified: true,
    });
    createdUserIds.push(userA.id, userB.id);

    const tokA = await makeToken(userA);
    const tokB = await makeToken(userB);
    const authA = { Authorization: `Bearer ${tokA}` };
    const authB = { Authorization: `Bearer ${tokB}` };

    const futureDate = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
    const trip = await Trip.create({
      user_id: userA.id,
      source: 'NDLS',
      destination: 'BSB',
      departure_date: futureDate,
      travel_mode: 'Train',
      predicted_price: 1637,
      predicted_time: 8,
    });

    async function newBooking(amount = 1637) {
      const b = await Booking.create({
        trip_id: trip.id,
        user_id: userA.id,
        booking_reference: generateBookingReference(),
        source_station_code: 'NDLS',
        destination_station_code: 'BSB',
        train_number: '12560',
        travel_class: '3A',
        ticket_fare: amount,
        journey_date: futureDate,
        transport_type: 'Train',
        booking_status: 'Pending',
        payment_status: 'Unpaid',
        expires_at: new Date(Date.now() + 15 * 60000),
      });
      createdBookingIds.push(b.id);
      return b;
    }

    const b1 = await newBooking(1637);

    await test('1. Unpaid reservation shows PENDING_PAYMENT and blocks ticket PDF', async () => {
      const r = await reqJson(server, 'GET', `/api/reservations/${b1.id}/payment`, { headers: authA });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.data.mock_status, 'PENDING_PAYMENT');

      const pdf = await reqJson(server, 'GET', `/api/payment/ticket/${b1.id}/pdf`, { headers: authA });
      assert.strictEqual(pdf.status, 403);
    });

    await test('2. Unauthorized user cannot access or simulate payment for another user reservation (403)', async () => {
      const r = await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b1.id, payment_method: 'MOCK_CARD' },
        headers: authB,
      });
      assert.strictEqual(r.status, 403);
    });

    await test('3. Production mode rejects simulated payment endpoints (403)', async () => {
      process.env.NODE_ENV = 'production';
      try {
        const r = await reqJson(server, 'POST', '/api/payments/mock/create', {
          body: { booking_id: b1.id, payment_method: 'MOCK_CARD' },
          headers: authA,
        });
        assert.strictEqual(r.status, 403);
      } finally {
        process.env.NODE_ENV = 'test';
      }
    });

    await test('4. Idempotent session creation ignores client amount and prevents duplicate rows', async () => {
      const idemKey = `idem_mock_${ts}`;
      const r1 = await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b1.id, payment_method: 'MOCK_CARD', amount: 1 },
        headers: { ...authA, 'Idempotency-Key': idemKey },
      });
      assert.strictEqual(r1.status, 200);
      assert.strictEqual(r1.body.data.amount, 1637, 'Must use authoritative DB amount, never client amount');

      const r2 = await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b1.id, payment_method: 'MOCK_CARD' },
        headers: { ...authA, 'Idempotency-Key': idemKey },
      });
      assert.strictEqual(r2.status, 200);
      assert.strictEqual(r2.body.data.payment_id, r1.body.data.payment_id);
      assert.strictEqual(r2.body.data.reused, true);
    });

    await test('5. Failure, Cancel, Expired, Network Interruption scenarios work & allow retry', async () => {
      const sess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b1.id, payment_method: 'MOCK_UPI' },
        headers: authA,
      })).body.data;
      assert.ok(sess.demo_qr_payload.startsWith('aveora-demo://simulated-upi'), 'QR must be demo-only URI');

      const failRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'FAILURE' },
        headers: authA,
      });
      assert.strictEqual(failRes.status, 200);
      assert.strictEqual(failRes.body.mock_status, 'PAYMENT_FAILED');

      const netRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'NETWORK_INTERRUPTION' },
        headers: authA,
      });
      assert.strictEqual(netRes.status, 504);

      const cancelRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'CANCELLED' },
        headers: authA,
      });
      assert.strictEqual(cancelRes.status, 200);
      assert.strictEqual(cancelRes.body.mock_status, 'PAYMENT_CANCELLED');

      const expRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'EXPIRED' },
        headers: authA,
      });
      assert.strictEqual(expRes.status, 200);
      assert.strictEqual(expRes.body.mock_status, 'PAYMENT_EXPIRED');
    });

    await test('6. Unauthenticated simulate SUCCESS is blocked (403); Card OTP 123456 confirms booking, generates PDFs, blocks duplicate & reuse', async () => {
      const sess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b1.id, payment_method: 'MOCK_CARD' },
        headers: authA,
      })).body.data;

      // Direct bypass attempt without backend OTP auth MUST fail (403)
      const bypassRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', test_card_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      assert.strictEqual(bypassRes.status, 403);

      // Initiate simulated card OTP
      const initRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_CARD', test_card_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      assert.strictEqual(initRes.status, 200);
      assert.strictEqual(initRes.body.data.mock_status, 'AUTHENTICATION_REQUIRED');
      assert.strictEqual(initRes.body.data.challenge.auth_message, 'Your bank requires additional authentication.');
      assert.strictEqual(initRes.body.data.challenge.otp, undefined, 'Must never expose plaintext OTP in API response');

      // Resend immediately during cooldown must return 429
      const cooldownRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/resend`, {
        headers: authA,
      });
      assert.strictEqual(cooldownRes.status, 429);

      // Incorrect OTP fails (400 OTP_INVALID)
      const wrongRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/verify`, {
        body: { challenge_id: initRes.body.data.challenge.challenge_id, code: '000000' },
        headers: authA,
      });
      assert.strictEqual(wrongRes.status, 400);
      assert.strictEqual(wrongRes.body.code, 'OTP_INVALID');
      assert.strictEqual(wrongRes.body.remaining_attempts, 2);

      // User B cannot verify User A session (403)
      const unauthVerify = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/verify`, {
        body: { code: '123456' },
        headers: authB,
      });
      assert.strictEqual(unauthVerify.status, 403);

      // Correct demo OTP (123456) succeeds
      const verifyRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/verify`, {
        body: { challenge_id: initRes.body.data.challenge.challenge_id, code: '123456' },
        headers: authA,
      });
      assert.strictEqual(verifyRes.status, 200);
      assert.strictEqual(verifyRes.body.mock_status, 'AUTHENTICATION_SUCCESS');
      assert.ok(verifyRes.body.verification_token);

      // Reused OTP attempt on the same challenge must fail (409)
      const reuseRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/auth/verify`, {
        body: { challenge_id: initRes.body.data.challenge.challenge_id, code: '123456' },
        headers: authA,
      });
      assert.strictEqual(reuseRes.status, 409);

      // Capture simulated payment with valid verification token
      const okRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: {
          scenario: 'SUCCESS',
          test_card_label: 'TEST-VISA-4242',
          verification_token: verifyRes.body.verification_token,
        },
        headers: authA,
      });
      assert.strictEqual(okRes.status, 200);
      assert.strictEqual(okRes.body.mock_status, 'CONFIRMED');
      assert.strictEqual(okRes.body.payment_status, 'Paid');

      // Duplicate payment attempt must be rejected (409)
      const dupRes = await reqJson(server, 'POST', `/api/payments/mock/${sess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', verification_token: verifyRes.body.verification_token },
        headers: authA,
      });
      assert.strictEqual(dupRes.status, 409);

      // Ensure no plaintext OTP stored in Transaction or PaymentLog
      const txRow = await Transaction.findOne({ where: { transaction_id: sess.payment_id } });
      assert.ok(!JSON.stringify(txRow.toJSON()).includes('123456'), 'Transaction row must never store plaintext OTP');

      // Receipt & Final Ticket PDFs
      const rcpt = await reqJson(server, 'GET', `/api/payments/${sess.payment_id}/receipt`, { headers: authA });
      assert.strictEqual(rcpt.status, 200);
      assert.ok(rcpt.raw.slice(0, 4).toString('utf8') === '%PDF', 'Receipt must be a valid PDF');

      const tkt = await reqJson(server, 'GET', `/api/payment/ticket/${b1.id}/pdf`, { headers: authA });
      assert.strictEqual(tkt.status, 200);
      assert.ok(tkt.raw.slice(0, 4).toString('utf8') === '%PDF', 'Ticket must be a valid PDF');
    });

    await test('7. Expired OTP & Maximum incorrect OTP attempts are enforced', async () => {
      // Direct service test for short TTL expiry
      const expChallenge = MockAuthOtpService.initiateChallenge({
        sessionId: `EXP-${ts}`,
        userId: userA.id,
        method: 'MOCK_CARD',
        amount: 500,
        ttlMs: 15,
      });
      await new Promise((r) => setTimeout(r, 40));
      assert.throws(
        () => MockAuthOtpService.verifyChallenge({
          sessionId: `EXP-${ts}`,
          challengeId: expChallenge.challenge_id,
          userId: userA.id,
          code: '123456',
        }),
        (e) => e.code === 'OTP_EXPIRED'
      );

      // Endpoint test for max wrong attempts (3 strikes)
      const bMax = await newBooking(890);
      const sessMax = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: bMax.id, payment_method: 'MOCK_CARD' },
        headers: authA,
      })).body.data;
      await reqJson(server, 'POST', `/api/payments/mock/${sessMax.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_CARD', test_card_label: 'TEST-MC-5555' },
        headers: authA,
      });
      for (let i = 0; i < 2; i += 1) {
        const w = await reqJson(server, 'POST', `/api/payments/mock/${sessMax.payment_id}/auth/verify`, {
          body: { code: '999999' },
          headers: authA,
        });
        assert.strictEqual(w.status, 400);
      }
      const strike3 = await reqJson(server, 'POST', `/api/payments/mock/${sessMax.payment_id}/auth/verify`, {
        body: { code: '999999' },
        headers: authA,
      });
      assert.strictEqual(strike3.status, 429);
      assert.strictEqual(strike3.body.code, 'OTP_MAX_ATTEMPTS');

      // Even correct OTP after lock is rejected
      const afterLock = await reqJson(server, 'POST', `/api/payments/mock/${sessMax.payment_id}/auth/verify`, {
        body: { code: '123456' },
        headers: authA,
      });
      assert.strictEqual(afterLock.status, 429);

      // Real card_number / cvv rejection
      const panReject = await reqJson(server, 'POST', `/api/payments/mock/${sessMax.payment_id}/auth/initiate`, {
        body: { card_number: '4111111111111111', cvv: '123' },
        headers: authA,
      });
      assert.strictEqual(panReject.status, 400);
    });

    await test('8. UPI simulated authentication (PIN 1234) SUCCESS & FAILURE + Net Banking auth SUCCESS', async () => {
      // UPI Failure
      const bUpiFail = await newBooking(950);
      const upiFailSess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: bUpiFail.id, payment_method: 'MOCK_UPI' },
        headers: authA,
      })).body.data;
      await reqJson(server, 'POST', `/api/payments/mock/${upiFailSess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_UPI', upi_id: 'demo@aveora' },
        headers: authA,
      });
      const upiDecline = await reqJson(server, 'POST', `/api/payments/mock/${upiFailSess.payment_id}/simulate`, {
        body: { scenario: 'FAILURE', upi_mode: 'DEMO_QR' },
        headers: authA,
      });
      assert.strictEqual(upiDecline.status, 200);
      assert.strictEqual(upiDecline.body.mock_status, 'PAYMENT_FAILED');

      // UPI Success with Demo PIN 1234
      const bUpiOk = await newBooking(1100);
      const upiSess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: bUpiOk.id, payment_method: 'MOCK_UPI' },
        headers: authA,
      })).body.data;
      await reqJson(server, 'POST', `/api/payments/mock/${upiSess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_UPI', upi_id: 'demo@aveora' },
        headers: authA,
      });
      const upiVerify = await reqJson(server, 'POST', `/api/payments/mock/${upiSess.payment_id}/auth/verify`, {
        body: { pin: '1234' },
        headers: authA,
      });
      assert.strictEqual(upiVerify.status, 200);
      const upiOkRes = await reqJson(server, 'POST', `/api/payments/mock/${upiSess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', verification_token: upiVerify.body.verification_token },
        headers: authA,
      });
      assert.strictEqual(upiOkRes.status, 200);
      assert.strictEqual(upiOkRes.body.mock_status, 'CONFIRMED');

      // Net Banking Success
      const b2 = await newBooking(1200);
      const nbSess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { booking_id: b2.id, payment_method: 'MOCK_NETBANKING' },
        headers: authA,
      })).body.data;
      await reqJson(server, 'POST', `/api/payments/mock/${nbSess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_NETBANKING', bank_code: 'HDFC_DEMO' },
        headers: authA,
      });
      const nbVerify = await reqJson(server, 'POST', `/api/payments/mock/${nbSess.payment_id}/auth/verify`, {
        body: { code: '123456' },
        headers: authA,
      });
      assert.strictEqual(nbVerify.status, 200);
      const nbRes = await reqJson(server, 'POST', `/api/payments/mock/${nbSess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', bank_code: 'HDFC_DEMO', verification_token: nbVerify.body.verification_token },
        headers: authA,
      });
      assert.strictEqual(nbRes.status, 200);
      assert.strictEqual(nbRes.body.mock_status, 'CONFIRMED');
    });

    await test('9. Wallet insufficient/sufficient payment & Wallet top-up via simulated Card OTP auth', async () => {
      // Wallet insufficient then sufficient payment (no bank OTP forced)
      const b3 = await newBooking(1000);
      await Wallet.create({ user_id: userA.id, balance: 200, status: 'ACTIVE' });
      const wFail = await reqJson(server, 'POST', '/api/wallet/pay-booking', {
        body: { booking_id: b3.id },
        headers: authA,
      });
      assert.strictEqual(wFail.status, 400);

      // Top up wallet using simulated Card OTP authentication
      const ordRes = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1500, method: 'CARD', simulated: true },
        headers: authA,
      });
      assert.strictEqual(ordRes.status, 201);
      const orderId = ordRes.body.order_id;

      // Top-up verify without simulated OTP must fail (403)
      const unauthTopup = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: { order_id: orderId, amount: 1500, method: 'CARD', simulated: true },
        headers: authA,
      });
      assert.strictEqual(unauthTopup.status, 403);

      // User B cannot initiate auth on User A's top-up order (403)
      const bTopupAuth = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: orderId, method: 'CARD', target_label: 'TEST-VISA-4242' },
        headers: authB,
      });
      assert.strictEqual(bTopupAuth.status, 403);

      const topAuthInit = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: orderId, method: 'CARD', target_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      assert.strictEqual(topAuthInit.status, 200);
      assert.strictEqual(topAuthInit.body.status, 'AUTHENTICATION_REQUIRED');

      const topAuthVerify = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: orderId, challenge_id: topAuthInit.body.challenge.challenge_id, code: '123456' },
        headers: authA,
      });
      assert.strictEqual(topAuthVerify.status, 200);
      assert.strictEqual(topAuthVerify.body.status, 'AUTHENTICATION_SUCCESS');

      const topCredit = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: orderId,
          amount: 1500,
          method: 'CARD',
          payment_account: 'TEST-VISA-4242',
          verification_token: topAuthVerify.body.verification_token,
          simulated: true,
        },
        headers: authA,
      });
      assert.strictEqual(topCredit.status, 201);
      assert.strictEqual(topCredit.body.wallet.balance, 1700);

      // Duplicate top-up request must not double credit (404/409)
      const dupCredit = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: orderId,
          amount: 1500,
          method: 'CARD',
          verification_token: topAuthVerify.body.verification_token,
          simulated: true,
        },
        headers: authA,
      });
      assert.ok(dupCredit.status === 404 || dupCredit.status === 409);

      // Now wallet has 1700, pay 1000 booking without bank OTP -> remaining balance 700
      const wOk = await reqJson(server, 'POST', '/api/wallet/pay-booking', {
        body: { booking_id: b3.id },
        headers: authA,
      });
      assert.strictEqual(wOk.status, 200);
      assert.strictEqual(wOk.body.wallet.balance, 700);
    });

    await test('10. Failed card wallet top-up does NOT credit wallet balance', async () => {
      const wBefore = await Wallet.findOne({ where: { user_id: userA.id } });
      const failOrd = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 900, method: 'CARD', simulated: true },
        headers: authA,
      });
      assert.strictEqual(failOrd.status, 201);
      const ordId = failOrd.body.order_id;

      const initFail = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: ordId, method: 'CARD', target_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      assert.strictEqual(initFail.status, 200);

      const badOtp = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: ordId, challenge_id: initFail.body.challenge.challenge_id, code: '000000' },
        headers: authA,
      });
      assert.strictEqual(badOtp.status, 400);

      const rejectVerify = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: { order_id: ordId, amount: 900, method: 'CARD', simulated: true },
        headers: authA,
      });
      assert.strictEqual(rejectVerify.status, 403);

      const wAfter = await Wallet.findOne({ where: { user_id: userA.id } });
      assert.strictEqual(Number(wAfter.balance), Number(wBefore.balance));
    });

    await test('11. Hotel reservation Card OTP 123456 & atomic Wallet payment update PostgreSQL & PaymentLog', async () => {
      const checkOutDate = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
      const h1 = await HotelReservation.create({
        reservation_code: `TIQ-STAY-TEST1-${ts}`,
        user_id: userA.id,
        hotel_name: 'Aveora Palace Test',
        city: 'Varanasi',
        category: 'Luxury',
        room_type: 'Suite',
        units_count: 1,
        guests_count: 2,
        guest_name: 'Mock Tester A',
        guest_email: userA.email,
        guest_phone: '9999999999',
        gov_id_type: 'Aadhaar Card',
        gov_id_number: 'XXXX-XXXX-1234',
        check_in_date: futureDate,
        check_out_date: checkOutDate,
        nights: 2,
        meal_plan: 'Room Only',
        payment_method: 'Online Simulated Checkout',
        payment_status: 'PENDING',
        status: 'PENDING',
        rate_per_night: 1250,
        base_total: 2500,
        taxes: 0,
        grand_total: 2500,
      });
      createdHotelIds.push(h1.id);

      const hSess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { hotel_reservation_id: h1.id, payment_method: 'MOCK_CARD' },
        headers: authA,
      })).body.data;
      assert.strictEqual(hSess.amount, 2500);

      // Bypass without OTP must fail 403
      const hBypass = await reqJson(server, 'POST', `/api/payments/mock/${hSess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS' },
        headers: authA,
      });
      assert.strictEqual(hBypass.status, 403);

      await reqJson(server, 'POST', `/api/payments/mock/${hSess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_CARD', test_card_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      const hVerify = await reqJson(server, 'POST', `/api/payments/mock/${hSess.payment_id}/auth/verify`, {
        body: { code: '123456' },
        headers: authA,
      });
      assert.strictEqual(hVerify.status, 200);

      const hOk = await reqJson(server, 'POST', `/api/payments/mock/${hSess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', verification_token: hVerify.body.verification_token },
        headers: authA,
      });
      assert.strictEqual(hOk.status, 200);
      assert.strictEqual(hOk.body.mock_status, 'CONFIRMED');

      await h1.reload();
      assert.strictEqual(h1.status, 'CONFIRMED');
      assert.strictEqual(h1.payment_status, 'PAID');

      // Hotel atomic wallet payment using remaining balance (700 -> 400)
      const h2 = await HotelReservation.create({
        reservation_code: `TIQ-STAY-TEST2-${ts}`,
        user_id: userA.id,
        hotel_name: 'Aveora Guesthouse Test',
        city: 'Varanasi',
        category: 'Budget',
        room_type: 'Standard',
        units_count: 1,
        guests_count: 1,
        guest_name: 'Mock Tester A',
        guest_email: userA.email,
        guest_phone: '9999999999',
        gov_id_type: 'Aadhaar Card',
        gov_id_number: 'XXXX-XXXX-1234',
        check_in_date: futureDate,
        check_out_date: checkOutDate,
        nights: 1,
        meal_plan: 'Room Only',
        payment_method: 'Online Simulated Checkout',
        payment_status: 'PENDING',
        status: 'PENDING',
        rate_per_night: 300,
        base_total: 300,
        taxes: 0,
        grand_total: 300,
      });
      createdHotelIds.push(h2.id);

      const hWalletPay = await reqJson(server, 'POST', '/api/wallet/pay-booking', {
        body: { hotel_reservation_id: h2.id },
        headers: authA,
      });
      assert.strictEqual(hWalletPay.status, 200);
      assert.strictEqual(hWalletPay.body.wallet.balance, 400);

      // Duplicate hotel wallet payment must not double deduct
      const hWalletDup = await reqJson(server, 'POST', '/api/wallet/pay-booking', {
        body: { hotel_reservation_id: h2.id },
        headers: authA,
      });
      assert.strictEqual(hWalletDup.status, 400);

      await h2.reload();
      assert.strictEqual(h2.status, 'CONFIRMED');
      assert.strictEqual(h2.payment_status, 'PAID');
    });

    await test('12. Transport booking Card OTP 123456 updates transport_bookings & writes real PaymentLog rows', async () => {
      const svc = await TransportService.findOne();
      assert.ok(svc, 'Seeded TransportService required to test transport booking flow');

      const tb = await TransportBooking.create({
        user_id: userA.id,
        service_id: svc.id,
        booking_reference: `TRN-TEST-${ts}`,
        travel_date: futureDate,
        seat_class: 'Standard',
        passenger_count: 1,
        passenger_details: [{ name: 'Mock Tester A', age: 29, gender: 'Other' }],
        total_amount: 850,
        booking_status: 'Pending',
        payment_status: 'Unpaid',
      });
      createdTransportBookingIds.push(tb.id);

      const tSess = (await reqJson(server, 'POST', '/api/payments/mock/create', {
        body: { transport_booking_id: tb.id, payment_method: 'MOCK_CARD' },
        headers: authA,
      })).body.data;
      assert.strictEqual(tSess.amount, 850);

      await reqJson(server, 'POST', `/api/payments/mock/${tSess.payment_id}/auth/initiate`, {
        body: { payment_method: 'MOCK_CARD', test_card_label: 'TEST-VISA-4242' },
        headers: authA,
      });
      const tVerify = await reqJson(server, 'POST', `/api/payments/mock/${tSess.payment_id}/auth/verify`, {
        body: { code: '123456' },
        headers: authA,
      });
      assert.strictEqual(tVerify.status, 200);

      const tOk = await reqJson(server, 'POST', `/api/payments/mock/${tSess.payment_id}/simulate`, {
        body: { scenario: 'SUCCESS', verification_token: tVerify.body.verification_token },
        headers: authA,
      });
      assert.strictEqual(tOk.status, 200);
      assert.strictEqual(tOk.body.mock_status, 'CONFIRMED');

      await tb.reload();
      assert.strictEqual(tb.payment_status, 'Paid');
      assert.strictEqual(tb.booking_status, 'Confirmed');

      const logs = await PaymentLog.findAll({ where: { user_id: userA.id } });
      const eventTypes = new Set(logs.map((l) => l.event_type));
      assert.ok(eventTypes.has('MOCK_SESSION_CREATED'), 'PaymentLog must record MOCK_SESSION_CREATED');
      assert.ok(eventTypes.has('MOCK_AUTH_INITIATED'), 'PaymentLog must record MOCK_AUTH_INITIATED');
      assert.ok(eventTypes.has('MOCK_AUTH_SUCCESS'), 'PaymentLog must record MOCK_AUTH_SUCCESS');
      assert.ok(eventTypes.has('MOCK_PAYMENT_SUCCESS'), 'PaymentLog must record MOCK_PAYMENT_SUCCESS');
      assert.ok(eventTypes.has('MOCK_WALLET_TOPUP_SUCCESS'), 'PaymentLog must record MOCK_WALLET_TOPUP_SUCCESS');
      assert.ok(eventTypes.has('WALLET_HOTEL_DEBIT'), 'PaymentLog must record WALLET_HOTEL_DEBIT');
    });
  } finally {
    server.close();
    if (createdHotelIds.length) {
      await HotelReservation.destroy({ where: { id: createdHotelIds } });
    }
    if (createdTransportBookingIds.length) {
      await TransportBooking.destroy({ where: { id: createdTransportBookingIds } });
    }
    if (createdBookingIds.length) {
      await Transaction.destroy({ where: { booking_id: createdBookingIds } });
      await Booking.destroy({ where: { id: createdBookingIds } });
    }
    if (createdUserIds.length) {
      await PaymentLog.destroy({ where: { user_id: createdUserIds } });
      await WalletTransaction.destroy({ where: { user_id: createdUserIds } });
      await Wallet.destroy({ where: { user_id: createdUserIds } });
      await Session.destroy({ where: { user_id: createdUserIds } });
      await User.destroy({ where: { id: createdUserIds } });
    }
    await sequelize.close();
  }

  console.log(`\n================================================================`);
  console.log(`Mock Payment Gateway Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal mock gateway test error:', err);
  process.exit(1);
});
