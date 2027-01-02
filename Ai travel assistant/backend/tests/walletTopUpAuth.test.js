'use strict';

require('dotenv').config();
const assert = require('assert');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

const { sequelize, User, Wallet, WalletTransaction, PaymentLog, Session } = require('../models');
const walletRoutes = require('../routes/walletRoutes');

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/wallet', walletRoutes);
  return app;
}

function reqJson(server, method, urlPath, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: urlPath,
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
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed = text;
          try { parsed = JSON.parse(text); } catch {}
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function run() {
  console.log('\n================================================================');
  console.log('Aveora Wallet Top-Up Isolation & Authentication Verification');
  console.log('================================================================\n');

  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test_jwt_secret_wallet_topup_auth_12345';
  process.env.DISABLE_RATE_LIMIT = 'true';
  process.env.NODE_ENV = 'test';

  await sequelize.authenticate();
  await sequelize.sync({ alter: false });

  const server = await new Promise((resolve) => {
    const s = makeApp().listen(0, '127.0.0.1', () => resolve(s));
  });

  const ts = Date.now();
  let testUser = null;
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  PASS: ${name}`);
      passed += 1;
    } catch (err) {
      console.error(`  FAIL: ${name}\n     -> ${err.message}`);
      failed += 1;
    }
  }

  try {
    testUser = await User.create({
      name: 'Wallet TopUp Tester',
      email: `wallet_topup_${ts}@example.com`,
      password: 'StrongPassword#123',
      role: 'user',
      account_status: 'active',
      email_verified: true,
    });
    await Wallet.create({ user_id: testUser.id, balance: 5500, status: 'ACTIVE' });

    const sid = `sess_w_${testUser.id}_${ts}`;
    await Session.create({
      session_id: sid,
      user_id: testUser.id,
      device_id: 'wallet-test-dev',
      expires_at: new Date(Date.now() + 3600 * 1000),
    });
    const token = jwt.sign(
      { id: testUser.id, sessionId: sid, role: testUser.role, roleVersion: testUser.role_version || 1 },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    const auth = { Authorization: `Bearer ${token}` };

    // 1. UPI top-up (Failure, Cancel, and Success with controlled scenario + PIN)
    await test('1. UPI top-up: Pending QR, controlled FAILURE/CANCELLED, and UPI SUCCESS credit +₹1,000', async () => {
      // Failure does NOT credit
      const uFailOrd = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 750, method: 'UPI', simulated: true },
        headers: auth,
      });
      assert.strictEqual(uFailOrd.status, 201);
      assert.ok(uFailOrd.body.demo_qr_payload.startsWith('aveora-demo://simulated-upi'));

      const uFailSim = await reqJson(server, 'POST', '/api/wallet/topup/simulate', {
        body: { order_id: uFailOrd.body.order_id, scenario: 'FAILURE' },
        headers: auth,
      });
      assert.strictEqual(uFailSim.status, 200);
      assert.strictEqual(uFailSim.body.status, 'PAYMENT_FAILED');

      // Cancel does NOT credit
      const uCancelOrd = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 750, method: 'UPI', simulated: true },
        headers: auth,
      });
      const uCancelSim = await reqJson(server, 'POST', '/api/wallet/topup/simulate', {
        body: { order_id: uCancelOrd.body.order_id, scenario: 'CANCELLED' },
        headers: auth,
      });
      assert.strictEqual(uCancelSim.status, 200);
      assert.strictEqual(uCancelSim.body.status, 'PAYMENT_CANCELLED');

      let dbW = await Wallet.findOne({ where: { user_id: testUser.id } });
      assert.strictEqual(Number(dbW.balance), 5500);

      // Success via Demo PIN (1234)
      const uOkOrd = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'UPI', simulated: true },
        headers: auth,
      });
      const uAuth = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: uOkOrd.body.order_id, method: 'UPI', target_label: 'demo.traveller@aveora' },
        headers: auth,
      });
      assert.strictEqual(uAuth.status, 200);
      assert.strictEqual(uAuth.body.status, 'AUTHENTICATION_REQUIRED');

      const uPin = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: uOkOrd.body.order_id, challenge_id: uAuth.body.challenge.challenge_id, pin: '1234' },
        headers: auth,
      });
      assert.strictEqual(uPin.status, 200);

      const uCredit = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: uOkOrd.body.order_id,
          amount: 1000,
          method: 'UPI',
          payment_account: 'demo.traveller@aveora',
          verification_token: uPin.body.verification_token,
          simulated: true,
        },
        headers: auth,
      });
      assert.strictEqual(uCredit.status, 201);
      assert.strictEqual(uCredit.body.wallet.balance, 6500);
      assert.strictEqual(uCredit.body.transaction.method, 'UPI');
    });

    // 2. Card top-up with correct OTP
    let settledCardOrder = null;
    let settledCardToken = null;
    await test('2. Card top-up with correct OTP (123456) enforces method isolation, OTP auth, and credits +₹1,000', async () => {
      // Sensitive input rejection
      const panReject = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'CARD', card_number: '4111111111111111', simulated: true },
        headers: auth,
      });
      assert.strictEqual(panReject.status, 400);

      const ordRes = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'CARD', simulated: true },
        headers: auth,
      });
      assert.strictEqual(ordRes.status, 201);
      assert.strictEqual(ordRes.body.method, 'CARD');
      assert.strictEqual(ordRes.body.status, 'PENDING');
      settledCardOrder = ordRes.body.order_id;

      // Method mismatch (trying to downgrade CARD session into UPI PIN flow) must fail 400
      const mismatch = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: settledCardOrder, method: 'UPI', target_label: 'demo@aveora' },
        headers: auth,
      });
      assert.strictEqual(mismatch.status, 400);

      // Direct credit or simulate SUCCESS before Card OTP must fail 403
      const preCredit = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: { order_id: settledCardOrder, amount: 1000, method: 'CARD', simulated: true },
        headers: auth,
      });
      assert.strictEqual(preCredit.status, 403);

      const preSim = await reqJson(server, 'POST', '/api/wallet/topup/simulate', {
        body: { order_id: settledCardOrder, scenario: 'SUCCESS' },
        headers: auth,
      });
      assert.strictEqual(preSim.status, 403);

      const authInit = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: settledCardOrder, method: 'CARD', target_label: 'TEST-VISA-4242' },
        headers: auth,
      });
      assert.strictEqual(authInit.status, 200);
      assert.strictEqual(authInit.body.status, 'AUTHENTICATION_REQUIRED');
      assert.strictEqual(authInit.body.challenge.auth_message, 'Your bank requires additional authentication.');
      assert.strictEqual(authInit.body.challenge.otp, undefined);

      const authVerify = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: {
          order_id: settledCardOrder,
          challenge_id: authInit.body.challenge.challenge_id,
          code: '123456',
        },
        headers: auth,
      });
      assert.strictEqual(authVerify.status, 200);
      assert.strictEqual(authVerify.body.status, 'AUTHENTICATION_SUCCESS');
      settledCardToken = authVerify.body.verification_token;

      const creditRes = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: settledCardOrder,
          amount: 1000,
          method: 'CARD',
          payment_account: 'TEST-VISA-4242',
          verification_token: settledCardToken,
          simulated: true,
        },
        headers: auth,
      });
      assert.strictEqual(creditRes.status, 201);
      assert.strictEqual(creditRes.body.status, 'PAYMENT_SUCCESS');
      assert.strictEqual(creditRes.body.wallet.balance, 7500);
      assert.strictEqual(creditRes.body.transaction.method, 'CARD');
      console.log('     Sample Card Trace:', JSON.stringify({
        order: ordRes.body,
        authInit: authInit.body,
        authVerify: { status: authVerify.body.status, challenge_id: authVerify.body.challenge_id },
        credit: { status: creditRes.body.status, balance: creditRes.body.wallet.balance, txDesc: creditRes.body.transaction.description },
      }));
    });

    // 3. Card top-up with incorrect OTP
    await test('3. Card top-up with incorrect OTP fails authentication (400 OTP_INVALID) & never credits wallet', async () => {
      const ordRes = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'CARD', simulated: true },
        headers: auth,
      });
      const initRes = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: ordRes.body.order_id, method: 'CARD', target_label: 'TEST-MC-5555' },
        headers: auth,
      });
      // Attempt UPI PIN 1234 on CARD order -> must FAIL!
      const badOtp = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: ordRes.body.order_id, challenge_id: initRes.body.challenge.challenge_id, code: '1234' },
        headers: auth,
      });
      assert.strictEqual(badOtp.status, 400);
      assert.strictEqual(badOtp.body.code, 'OTP_INVALID');
      assert.strictEqual(badOtp.body.remaining_attempts, 2);

      const rejectVerify = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: { order_id: ordRes.body.order_id, amount: 1000, method: 'CARD', simulated: true },
        headers: auth,
      });
      assert.strictEqual(rejectVerify.status, 403);

      const dbW = await Wallet.findOne({ where: { user_id: testUser.id } });
      assert.strictEqual(Number(dbW.balance), 7500);
    });

    // 4. Card top-up with expired OTP
    await test('4. Card top-up with expired OTP rejects verification (400 OTP_EXPIRED) & never credits wallet', async () => {
      const ordRes = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'CARD', simulated: true },
        headers: auth,
      });
      const initRes = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: {
          order_id: ordRes.body.order_id,
          method: 'CARD',
          target_label: 'TEST-RUPAY-6060',
          test_ttl_ms: 20,
        },
        headers: auth,
      });
      assert.strictEqual(initRes.status, 200);
      await new Promise((r) => setTimeout(r, 50));

      const expVerify = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: ordRes.body.order_id, challenge_id: initRes.body.challenge.challenge_id, code: '123456' },
        headers: auth,
      });
      assert.strictEqual(expVerify.status, 400);
      assert.strictEqual(expVerify.body.code, 'OTP_EXPIRED');

      const dbW = await Wallet.findOne({ where: { user_id: testUser.id } });
      assert.strictEqual(Number(dbW.balance), 7500);
    });

    // 5. NetBanking top-up
    await test('5. NetBanking top-up authenticates with bank portal code (123456) and credits +₹1,000', async () => {
      const ordRes = await reqJson(server, 'POST', '/api/wallet/topup/order', {
        body: { amount: 1000, method: 'NETBANKING', simulated: true },
        headers: auth,
      });
      assert.strictEqual(ordRes.status, 201);
      assert.strictEqual(ordRes.body.method, 'NETBANKING');

      const initRes = await reqJson(server, 'POST', '/api/wallet/topup/auth/initiate', {
        body: { order_id: ordRes.body.order_id, method: 'NETBANKING', target_label: 'HDFC_DEMO' },
        headers: auth,
      });
      assert.strictEqual(initRes.status, 200);
      assert.strictEqual(initRes.body.status, 'AUTHENTICATION_REQUIRED');

      const vRes = await reqJson(server, 'POST', '/api/wallet/topup/auth/verify', {
        body: { order_id: ordRes.body.order_id, challenge_id: initRes.body.challenge.challenge_id, code: '123456' },
        headers: auth,
      });
      assert.strictEqual(vRes.status, 200);

      const creditRes = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: ordRes.body.order_id,
          amount: 1000,
          method: 'NETBANKING',
          payment_account: 'HDFC_DEMO',
          verification_token: vRes.body.verification_token,
          simulated: true,
        },
        headers: auth,
      });
      assert.strictEqual(creditRes.status, 201);
      assert.strictEqual(creditRes.body.wallet.balance, 8500);
      assert.strictEqual(creditRes.body.transaction.method, 'NETBANKING');
    });

    // 6. Duplicate top-up request & final DB ledger audit
    await test('6. Duplicate top-up request cannot double credit; DB ledger & PaymentLog match exactly', async () => {
      const dupRes = await reqJson(server, 'POST', '/api/wallet/topup/verify', {
        body: {
          order_id: settledCardOrder,
          amount: 1000,
          method: 'CARD',
          payment_account: 'TEST-VISA-4242',
          verification_token: settledCardToken,
          simulated: true,
        },
        headers: auth,
      });
      assert.ok(dupRes.status === 404 || dupRes.status === 409, `Expected 404/409, got ${dupRes.status}`);

      const dbWallet = await Wallet.findOne({ where: { user_id: testUser.id } });
      const dbTxns = await WalletTransaction.findAll({
        where: { user_id: testUser.id },
        order: [['id', 'ASC']],
      });
      const dbLogs = await PaymentLog.findAll({
        where: { user_id: testUser.id },
        order: [['id', 'ASC']],
      });

      assert.strictEqual(Number(dbWallet.balance), 8500);
      assert.strictEqual(dbTxns.length, 3, 'Must have exactly 3 credit entries (UPI, CARD, NETBANKING)');
      assert.deepStrictEqual(
        dbTxns.map((t) => ({ method: t.method, amount: Number(t.amount), balance_after: Number(t.balance_after) })),
        [
          { method: 'UPI', amount: 1000, balance_after: 6500 },
          { method: 'CARD', amount: 1000, balance_after: 7500 },
          { method: 'NETBANKING', amount: 1000, balance_after: 8500 },
        ]
      );
      assert.ok(dbLogs.some((l) => l.event_type === 'MOCK_WALLET_TOPUP_FAILURE'));
      assert.ok(dbLogs.some((l) => l.event_type === 'MOCK_WALLET_TOPUP_CANCELLED'));
      assert.strictEqual(
        dbLogs.filter((l) => l.event_type === 'MOCK_WALLET_TOPUP_SUCCESS').length,
        3
      );

      console.log('     PostgreSQL Final Wallet & Ledger:', JSON.stringify({
        walletBalance: Number(dbWallet.balance),
        transactions: dbTxns.map((t) => ({
          id: t.id,
          type: t.type,
          method: t.method,
          amount: Number(t.amount),
          balance_after: Number(t.balance_after),
          reference: t.reference,
          description: t.description,
        })),
        paymentLogEvents: dbLogs.map((l) => ({ event_type: l.event_type, payment_method: l.payment_method })),
      }));
    });
  } finally {
    server.close();
    if (testUser) {
      await PaymentLog.destroy({ where: { user_id: testUser.id } });
      await WalletTransaction.destroy({ where: { user_id: testUser.id } });
      await Wallet.destroy({ where: { user_id: testUser.id } });
      await Session.destroy({ where: { user_id: testUser.id } });
      await User.destroy({ where: { id: testUser.id } });
    }
    await sequelize.close();
  }

  console.log(`\n================================================================`);
  console.log(`Wallet Top-Up Auth Suite Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal walletTopUpAuth test error:', err);
  process.exit(1);
});
