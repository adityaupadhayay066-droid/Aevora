'use strict';

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const assert = require('assert');
const { initRedis, closeRedis, getRedisClient, getRedisHealth, getRedisMetrics } = require('../config/redis');
const {
  TTL,
  buildCacheKey,
  getJson,
  setJson,
  delPattern,
  withCacheAside,
  recordUserRecentSearch,
  getUserRecentSearches,
} = require('../services/redisCacheService');
const { issueOtp, verifyOtpAtomic, getOtpKey } = require('../services/redisOtpService');
const { storeChallengeAsync, consumeChallengeAsync } = require('../utils/webauthn');
const { createRedisStore } = require('../middleware/rateLimiter');

async function runTests() {
  console.log('\n================================================================');
  console.log('⚡ Aveora Redis Integration, Cache, OTP & Rate Limit Test Suite');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed += 1;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}\n     -> ${err.message}`);
      failed += 1;
    }
  }

  try {
    await initRedis();
    const client = getRedisClient();

    await test('1. Redis connection established to aveora-redis', async () => {
      assert.ok(client, 'Redis client must be connected');
      const pong = await client.ping();
      assert.strictEqual(pong, 'PONG');
    });

    await test('2. Redis health check & metrics reporting', async () => {
      const health = await getRedisHealth();
      assert.strictEqual(health.status, 'ok');
      assert.strictEqual(health.connected, true);
      assert.ok(typeof health.latency_ms === 'number' && health.latency_ms >= 0);
      assert.ok(health.metrics && typeof health.metrics.hits === 'number');
    });

    await test('3. Cache miss then cache hit via cache-aside pattern', async () => {
      const key = buildCacheKey('cache:trains:test', 'New Delhi', 'Ballia', '2026-12-30');
      await client.del(key);

      let dbCalls = 0;
      const fetcher = async () => {
        dbCalls += 1;
        return [{ train_number: '12562', name: 'Swatantrata Senani' }];
      };

      const miss = await withCacheAside({ key, ttlSeconds: 30, fetcher });
      assert.strictEqual(miss.fromCache, false);
      assert.strictEqual(dbCalls, 1);

      const hit = await withCacheAside({ key, ttlSeconds: 30, fetcher });
      assert.strictEqual(hit.fromCache, true);
      assert.strictEqual(dbCalls, 1, 'Fetcher must NOT run on cache hit');
      assert.strictEqual(hit.data[0].train_number, '12562');

      await client.del(key);
    });

    await test('4. Cache key normalization prevents case/spacing duplicates', async () => {
      const k1 = buildCacheKey('cache:destinations:detail', '  Spiti   Valley ');
      const k2 = buildCacheKey('cache:destinations:detail', 'spiti valley');
      assert.strictEqual(k1, k2);
      assert.strictEqual(TTL.TRAINS, 300);
      assert.strictEqual(TTL.BUSES, 300);
      assert.strictEqual(TTL.FLIGHTS, 120);
      assert.strictEqual(TTL.ROUTES, 1800);
      assert.strictEqual(TTL.DESTINATIONS, 86400);
      assert.strictEqual(TTL.STATIONS, 3600);
    });

    await test('5. Cache expiration removes key automatically after TTL', async () => {
      const key = 'cache:trains:test_expiry';
      await setJson(key, { ok: true }, 1);
      const immediate = await getJson(key);
      assert.deepStrictEqual(immediate, { ok: true });

      await new Promise((r) => setTimeout(r, 1250));
      const expired = await getJson(key);
      assert.strictEqual(expired, null);
    });

    await test('6. Cache invalidation clears matching namespace pattern cleanly', async () => {
      await setJson('cache:destinations:test_a', { id: 1 }, 60);
      await setJson('cache:destinations:test_b', { id: 2 }, 60);
      const removed = await delPattern('cache:destinations:test_*');
      assert.ok(removed >= 2, `Expected >=2 deleted, got ${removed}`);
      assert.strictEqual(await getJson('cache:destinations:test_a'), null);
    });

    await test('7. OTP stored as HMAC-SHA256 (never plaintext) and single-use verified atomically', async () => {
      const subject = `test_user_${Date.now()}`;
      const issued = await issueOtp({
        subject,
        channel: 'email',
        purpose: 'login_2fa',
        ttlSeconds: 30,
        cooldownSeconds: 5,
        enforceCooldown: false,
      });
      assert.strictEqual(issued.success, true);
      assert.match(issued.otpCode, /^\d{6}$/);

      const rawRedisDoc = await client.get(getOtpKey('email', 'login_2fa', subject));
      assert.ok(rawRedisDoc, 'OTP record must exist in Redis');
      assert.strictEqual(rawRedisDoc.includes(issued.otpCode), false, 'Plaintext OTP must NEVER be stored in Redis');

      const verifyOk = await verifyOtpAtomic({ subject, otpCode: issued.otpCode, channel: 'email', purpose: 'login_2fa' });
      assert.strictEqual(verifyOk.success, true);

      // Reuse prevention
      const reuse = await verifyOtpAtomic({ subject, otpCode: issued.otpCode, channel: 'email', purpose: 'login_2fa' });
      assert.strictEqual(reuse.success, false, 'Consumed OTP must not work twice');
      await client.del(`otp:cooldown:email:login_2fa:${subject}`);
    });

    await test('8. OTP wrong attempts & lockout after max attempts (5)', async () => {
      const subject = `test_lockout_${Date.now()}`;
      const issued = await issueOtp({
        subject,
        channel: 'phone',
        purpose: 'phone_verify',
        ttlSeconds: 30,
        cooldownSeconds: 0,
        maxAttempts: 5,
        enforceCooldown: false,
      });
      assert.strictEqual(issued.success, true);

      for (let i = 1; i <= 4; i++) {
        const res = await verifyOtpAtomic({ subject, otpCode: '000000', channel: 'phone', purpose: 'phone_verify' });
        assert.strictEqual(res.success, false);
        assert.strictEqual(res.remainingAttempts, 5 - i);
      }

      // 5th invalid attempt locks & deletes the key
      const fifth = await verifyOtpAtomic({ subject, otpCode: '000000', channel: 'phone', purpose: 'phone_verify' });
      assert.strictEqual(fifth.success, false);
      assert.strictEqual(fifth.locked, true);

      // Valid code must now fail because OTP was invalidated
      const afterLock = await verifyOtpAtomic({ subject, otpCode: issued.otpCode, channel: 'phone', purpose: 'phone_verify' });
      assert.strictEqual(afterLock.success, false);
    });

    await test('9. OTP expiration invalidates OTP cleanly after TTL', async () => {
      const subject = `test_exp_${Date.now()}`;
      const issued = await issueOtp({
        subject,
        channel: 'email',
        purpose: 'registration',
        ttlSeconds: 1,
        cooldownSeconds: 0,
        enforceCooldown: false,
      });
      assert.strictEqual(issued.success, true);
      await new Promise((r) => setTimeout(r, 1250));
      const res = await verifyOtpAtomic({ subject, otpCode: issued.otpCode, channel: 'email', purpose: 'registration' });
      assert.strictEqual(res.success, false);
      assert.strictEqual(res.expired, true);
    });

    await test('10. OTP resend cooldown blocks rapid repeated OTP generation', async () => {
      const subject = `test_cd_${Date.now()}`;
      const first = await issueOtp({
        subject,
        channel: 'email',
        purpose: 'login_2fa',
        ttlSeconds: 30,
        cooldownSeconds: 10,
        enforceCooldown: true,
      });
      assert.strictEqual(first.success, true);

      const second = await issueOtp({
        subject,
        channel: 'email',
        purpose: 'login_2fa',
        ttlSeconds: 30,
        cooldownSeconds: 10,
        enforceCooldown: true,
      });
      assert.strictEqual(second.success, false);
      assert.strictEqual(second.cooldownActive, true);
      assert.ok(second.retryAfterSeconds > 0);

      await client.del(getOtpKey('email', 'login_2fa', subject));
      await client.del(`otp:cooldown:email:login_2fa:${subject}`);
    });

    await test('11. Atomic Redis rate limiting store increments & enforces window', async () => {
      const store = createRedisStore('ratelimit:test:');
      store.init({ windowMs: 10000 });
      const testIp = `127.0.0.99_${Date.now()}`;
      await store.resetKey(testIp);

      const r1 = await store.increment(testIp);
      const r2 = await store.increment(testIp);
      assert.strictEqual(r1.totalHits, 1);
      assert.strictEqual(r2.totalHits, 2);

      await store.resetKey(testIp);
    });

    await test('12. Recent user searches & WebAuthn Redis challenge lifecycle', async () => {
      const uid = 999999;
      await client.del(`user:recent-searches:${uid}`);
      await recordUserRecentSearch(uid, { source: 'NDLS', destination: 'BUI', departureDate: '2026-12-30' });
      const recents = await getUserRecentSearches(uid, 5);
      assert.strictEqual(recents.length, 1);
      assert.strictEqual(recents[0].source, 'NDLS');
      await client.del(`user:recent-searches:${uid}`);

      const tok = await storeChallengeAsync({ challenge: 'webauthn-ch-1', userId: uid, type: 'login' }, 30000);
      const firstConsume = await consumeChallengeAsync(tok);
      assert.strictEqual(firstConsume.challenge, 'webauthn-ch-1');
      const replayConsume = await consumeChallengeAsync(tok);
      assert.strictEqual(replayConsume, null);
    });

    await test('13. Redis outage handling: cache degrades cleanly while OTP fails closed', async () => {
      await closeRedis();
      process.env.FORCE_REDIS_FAIL_CLOSED = 'true';

      // Cache-aside must fall back to DB/fetcher smoothly
      const fallback = await withCacheAside({
        key: 'cache:trains:offline_test',
        ttlSeconds: 30,
        fetcher: async () => [{ ok: 'db_fallback' }],
      });
      assert.strictEqual(fallback.fromCache, false);
      assert.strictEqual(fallback.data[0].ok, 'db_fallback');

      // OTP must FAIL CLOSED
      const otpFailClosed = await verifyOtpAtomic({
        subject: 'any',
        otpCode: '123456',
        channel: 'email',
        purpose: 'login_2fa',
      });
      assert.strictEqual(otpFailClosed.success, false);
      assert.strictEqual(otpFailClosed.failClosed, true);

      delete process.env.FORCE_REDIS_FAIL_CLOSED;
      await initRedis();
      assert.ok(getRedisMetrics().hits >= 0);
    });
  } finally {
    await closeRedis();
  }

  console.log(`\nRedis Integration Summary: ${passed} Passed, ${failed} Failed\n`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
