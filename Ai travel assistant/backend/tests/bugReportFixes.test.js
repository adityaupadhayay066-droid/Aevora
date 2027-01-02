'use strict';

require('dotenv').config();
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { sequelize, User } = require('../models');
const { registerUser } = require('../controllers/authController');
const { triggerSOS } = require('../controllers/securityController');
const { isSmtpConfigured } = require('../services/emailService');
const { saveUserTrip, searchRoutes } = require('../controllers/travelController');
const { createTicket } = require('../controllers/supportController');
const { createReport } = require('../controllers/adminReportController');
const { updateLiveTrainStatus } = require('../controllers/adminController');

function createMockRes() {
  return {
    statusCode: 200,
    data: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.data = payload; return this; },
    cookie() { return this; },
  };
}

async function run() {
  console.log('\n================================================================');
  console.log('Aveora Backend Test Report Fixes Verification');
  console.log('================================================================\n');

  await sequelize.authenticate();
  await sequelize.sync({ alter: false });

  const createdUserIds = [];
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
    await test('1. POST /api/wallet/topup route is removed (only /topup/order and /topup/verify exist)', () => {
      const routesSrc = fs.readFileSync(path.join(__dirname, '..', 'routes', 'walletRoutes.js'), 'utf8');
      assert.ok(!routesSrc.includes("'/topup'"), 'Insecure /wallet/topup route must be removed');
      assert.ok(routesSrc.includes("'/topup/order'"));
      assert.ok(routesSrc.includes("'/topup/verify'"));
    });

    await test('2. Registration sets email_verified: false (never true on signup)', async () => {
      const res = createMockRes();
      await registerUser({
        body: { name: 'Verify Check', email: `verify_chk_${Date.now()}@example.com`, password: 'StrongPassword#123' },
        headers: {},
        ip: '127.0.0.1',
      }, res);
      assert.strictEqual(res.statusCode, 201);
      createdUserIds.push(res.data.id);
      const u = await User.findByPk(res.data.id);
      assert.strictEqual(u.email_verified, false, 'email_verified must be false on registration');
    });

    await test('3. Empty SOS alert is rejected with 400 (missing location)', async () => {
      const res = createMockRes();
      await triggerSOS({ body: {}, headers: {}, ip: '127.0.0.1' }, res);
      assert.strictEqual(res.statusCode, 400);
    });

    await test('4. emailService exports isSmtpConfigured function for newsletterController', () => {
      assert.strictEqual(typeof isSmtpConfigured, 'function');
    });

    await test('5. Bad input returns 400 (not 500) on saveUserTrip, createTicket, createReport, updateLiveTrainStatus', async () => {
      const user = { id: 1, name: 'Test', email: 'test@example.com' };

      const r1 = createMockRes();
      await saveUserTrip({ body: {}, user }, r1);
      assert.strictEqual(r1.statusCode, 400);

      const r2 = createMockRes();
      await createTicket({ body: {}, user }, r2);
      assert.strictEqual(r2.statusCode, 400);

      const r3 = createMockRes();
      await createReport({ body: {}, user }, r3);
      assert.strictEqual(r3.statusCode, 400);

      const r4 = createMockRes();
      await updateLiveTrainStatus({ body: {}, user }, r4);
      assert.strictEqual(r4.statusCode, 400);
    });

    await test('6. Chatbot has dedicated cancellation/refund branch before delay branch', () => {
      const chatSrc = fs.readFileSync(path.join(__dirname, '..', 'controllers', 'chatbotController.js'), 'utf8');
      const cancelIdx = chatSrc.indexOf('cancel|cancellation|refund|reschedule');
      const delayIdx = chatSrc.indexOf('delay|late|time|status');
      assert.ok(cancelIdx > 0 && delayIdx > cancelIdx, 'Cancellation branch must precede delay branch');
    });

    await test('7. Past travel date (2020-01-01) is rejected with 400', async () => {
      const res = createMockRes();
      await searchRoutes({
        body: { source: 'NDLS', destination: 'CNB', departureDate: '2020-01-01' },
      }, res);
      assert.strictEqual(res.statusCode, 400);
    });

    await test('8. New users do not receive preset NDLS-BBS route in ai-services/main.py', () => {
      const pySrc = fs.readFileSync(path.join(__dirname, '..', '..', 'ai-services', 'main.py'), 'utf8');
      assert.ok(!pySrc.includes('["NDLS-BBS"]'), 'NDLS-BBS preset must be removed');
    });
  } finally {
    if (createdUserIds.length) {
      await User.destroy({ where: { id: createdUserIds } });
    }
    await sequelize.close();
  }

  console.log(`\n================================================================`);
  console.log(`Bug Report Fixes Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
