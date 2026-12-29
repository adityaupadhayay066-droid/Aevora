'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const axios = require('axios');
const dotenv = require('dotenv');

// Load .env.test first if present, then fallback to .env
const envTestPath = path.resolve(__dirname, '../.env.test');
if (fs.existsSync(envTestPath)) {
  dotenv.config({ path: envTestPath, override: true });
}
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { User, sequelize } = require('../models');

function validateAndBuildConfig() {
  const testEnv = (process.env.TEST_ENV || 'local').trim().toLowerCase();
  if (testEnv === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error('SECURITY BLOCK: Login lockout tests must NEVER run against production.');
  }
  if (!['local', 'staging'].includes(testEnv)) {
    throw new Error(`Invalid TEST_ENV="${testEnv}". Expected "local" or "staging".`);
  }

  const defaultLocalUrl = `http://127.0.0.1:${process.env.PORT || 5000}/api`;
  const apiUrl = (process.env.TEST_API_URL || (testEnv === 'local' ? defaultLocalUrl : '')).trim().replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('TEST_API_URL is required when TEST_ENV=staging.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    throw new Error(`Invalid TEST_API_URL: "${apiUrl}"`);
  }

  const isLocalHost = ['127.0.0.1', 'localhost'].includes(parsedUrl.hostname);
  if (testEnv === 'staging' || !isLocalHost) {
    if (process.env.ALLOW_REMOTE_SECURITY_TESTS !== 'true') {
      throw new Error(
        `SECURITY BLOCK: Remote security tests against "${parsedUrl.origin}" require ALLOW_REMOTE_SECURITY_TESTS=true.`
      );
    }
  }

  return {
    testEnv,
    apiUrl,
    timeoutMs: Number(process.env.TEST_TIMEOUT_MS) || 10000,
    adminEmail: process.env.TEST_ADMIN_EMAIL ? process.env.TEST_ADMIN_EMAIL.trim() : null,
    adminPassword: process.env.TEST_ADMIN_PASSWORD || null,
  };
}

async function runLoginLockoutSuite() {
  const config = validateAndBuildConfig();
  console.log(`🔐 Aveora Login Lockout Security Suite [env=${config.testEnv}, api=${config.apiUrl}]\n`);

  const client = axios.create({
    baseURL: config.apiUrl,
    timeout: config.timeoutMs,
    validateStatus: () => true,
    headers: { 'Content-Type': 'application/json' },
  });

  const uniqueTag = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const userAEmail = `lockout_a_${uniqueTag}@aveora.test`;
  const userBEmail = `lockout_b_${uniqueTag}@aveora.test`;
  const testPassword = `Tst!${crypto.randomBytes(12).toString('hex')}`;
  const createdEmails = [userAEmail, userBEmail];

  let passed = 0;
  let failed = 0;

  async function runTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name} -> ${err.message}`);
      failed++;
    }
  }

  try {
    await sequelize.authenticate();

    // Provision isolated test users via registration API
    const regA = await client.post('/auth/register', {
      name: 'Lockout Test A',
      email: userAEmail,
      password: testPassword,
    });
    assert.strictEqual(regA.status, 201, `Expected 201 creating User A, got ${regA.status}`);

    const regB = await client.post('/auth/register', {
      name: 'Lockout Test B',
      email: userBEmail,
      password: testPassword,
    });
    assert.strictEqual(regB.status, 201, `Expected 201 creating User B, got ${regB.status}`);

    // TEST 1: First incorrect login attempt
    await runTest('TEST 1: First incorrect login attempt returns HTTP 401 and does not lock account', async () => {
      const res = await client.post('/auth/login', {
        email: userAEmail,
        password: 'WrongPassword_1!',
      });
      assert.strictEqual(res.status, 401, `Expected 401, got ${res.status}`);
      const uA = await User.findOne({ where: { email: userAEmail }, attributes: ['failed_attempts', 'suspended_until'] });
      assert.strictEqual(uA.failed_attempts, 1);
      assert.strictEqual(uA.suspended_until, null);
    });

    // TEST 2: Successful login resets failed attempts
    await runTest('TEST 2: Three incorrect attempts followed by valid login returns 200 and resets failed_attempts=0', async () => {
      for (let i = 2; i <= 3; i++) {
        const r = await client.post('/auth/login', { email: userAEmail, password: `WrongPass_${i}!` });
        assert.strictEqual(r.status, 401);
      }
      const ok = await client.post('/auth/login', { email: userAEmail, password: testPassword });
      assert.strictEqual(ok.status, 200, `Expected 200 on valid login, got ${ok.status}`);
      const uA = await User.findOne({ where: { email: userAEmail }, attributes: ['failed_attempts', 'suspended_until'] });
      assert.strictEqual(uA.failed_attempts, 0);
      assert.strictEqual(uA.suspended_until, null);
    });

    // TEST 3: Five consecutive failed login attempts
    await runTest('TEST 3: Five consecutive failed attempts lock account for 24h (4x 401, 5th 423)', async () => {
      for (let i = 1; i <= 4; i++) {
        const r = await client.post('/auth/login', { email: userAEmail, password: `BadFive_${i}!` });
        assert.strictEqual(r.status, 401, `Attempt ${i} should return 401, got ${r.status}`);
      }
      const fifth = await client.post('/auth/login', { email: userAEmail, password: 'BadFive_5!' });
      assert.strictEqual(fifth.status, 423, `5th attempt should return 423, got ${fifth.status}`);
      const uA = await User.findOne({ where: { email: userAEmail }, attributes: ['failed_attempts', 'suspended_until'] });
      assert(uA.suspended_until && new Date(uA.suspended_until) > new Date(Date.now() + 23 * 60 * 60 * 1000));
    });

    // TEST 4: Account isolation on same IP
    await runTest('TEST 4: User B authenticates (200) from same IP while User A is locked', async () => {
      const okB = await client.post('/auth/login', { email: userBEmail, password: testPassword });
      assert.strictEqual(okB.status, 200, `Expected 200 for User B, got ${okB.status}`);
    });

    // TEST 5: Expired lockout
    await runTest('TEST 5: Expired lockout clears automatically on valid login (200) and resets counters', async () => {
      await User.update(
        { suspended_until: new Date(Date.now() - 60 * 1000), failed_attempts: 5 },
        { where: { email: userBEmail } }
      );
      const okB = await client.post('/auth/login', { email: userBEmail, password: testPassword });
      assert.strictEqual(okB.status, 200, `Expected 200 after expired lockout, got ${okB.status}`);
      const uB = await User.findOne({ where: { email: userBEmail }, attributes: ['failed_attempts', 'suspended_until'] });
      assert.strictEqual(uB.failed_attempts, 0);
      assert.strictEqual(uB.suspended_until, null);
    });

    // TEST 6: Admin unlock endpoint (strictly via HTTP API, never bypassed via DB)
    await runTest('TEST 6: Protected admin unlock endpoint clears User A lockout and restores login', async () => {
      let adminEmail = config.adminEmail;
      let adminPassword = config.adminPassword;

      if (!adminEmail || !adminPassword) {
        if (config.testEnv !== 'local') {
          throw new Error('TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD are required for staging.');
        }
        adminEmail = `lockout_admin_${uniqueTag}@aveora.test`;
        adminPassword = `Adm!${crypto.randomBytes(14).toString('hex')}`;
        createdEmails.push(adminEmail);
        await User.create({
          name: 'Temp Lockout Test Admin',
          email: adminEmail,
          password: adminPassword,
          role: 'admin',
          admin_role: 'super_admin',
          account_status: 'active',
          email_verified: true,
          two_factor_enabled: false,
        });
      }

      const adminLoginRes = await client.post('/auth/admin/login', {
        email: adminEmail,
        password: adminPassword,
      });
      assert.strictEqual(adminLoginRes.status, 200, `Admin login failed with status ${adminLoginRes.status}`);

      // Extract actual auth token format: HttpOnly accessToken cookie (or Bearer token if returned)
      const setCookies = adminLoginRes.headers['set-cookie'] || [];
      const cookieHeader = Array.isArray(setCookies)
        ? setCookies.map((c) => c.split(';')[0]).join('; ')
        : String(setCookies).split(';')[0];
      const adminToken = adminLoginRes.data?.token;
      assert(cookieHeader.includes('accessToken=') || adminToken, 'Admin login did not return accessToken cookie or token.');

      const userA = await User.findOne({ where: { email: userAEmail }, attributes: ['id'] });
      const authHeaders = {};
      if (cookieHeader) authHeaders.Cookie = cookieHeader;
      if (adminToken) authHeaders.Authorization = `Bearer ${adminToken}`;

      const unlockRes = await client.post(
        `/admin/users/${userA.id}/unlock`,
        {},
        { headers: authHeaders }
      );
      assert.strictEqual(unlockRes.status, 200, `Admin unlock failed with status ${unlockRes.status}`);

      const uAAfter = await User.findOne({ where: { email: userAEmail }, attributes: ['failed_attempts', 'suspended_until'] });
      assert.strictEqual(uAAfter.failed_attempts, 0);
      assert.strictEqual(uAAfter.suspended_until, null);

      const okA = await client.post('/auth/login', { email: userAEmail, password: testPassword });
      assert.strictEqual(okA.status, 200, `User A login after unlock failed with status ${okA.status}`);
    });
  } finally {
    try {
      await User.destroy({ where: { email: createdEmails } });
    } catch (cleanupErr) {
      console.error('⚠️ Cleanup warning:', cleanupErr.message);
    }
    await sequelize.close();
  }

  console.log(`\n📊 Login Lockout Security Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runLoginLockoutSuite().catch((err) => {
  console.error('Fatal security suite error:', err.message);
  process.exit(1);
});
