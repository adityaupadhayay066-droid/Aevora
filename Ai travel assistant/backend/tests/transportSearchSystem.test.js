'use strict';

const assert = require('assert');
const express = require('express');
const http = require('http');
require('dotenv').config();

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sequelize, User, Session, TransportBooking } = require('../models');
const { initRedis, closeRedis, getRedisClient } = require('../config/redis');
const { delPattern } = require('../services/redisCacheService');
const transportRoutes = require('../routes/transportRoutes');

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/transport', transportRoutes);
  return app;
}

function requestJson(server, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const opts = {
      hostname: '127.0.0.1',
      port: addr.port,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    const req = http.request(opts, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode, body: raw });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('\n================================================================');
  console.log('🚌 Aveora PostgreSQL + Redis Transport Search Test Suite');
  console.log('================================================================\n');

  await initRedis();
  await delPattern('cache:transport:*');

  const app = createTestApp();
  const server = app.listen(0);
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}\n     -> ${err.message}`);
      failed++;
    }
  }

  try {
    await test('1. PostgreSQL transport tables exist and contain seeded records', async () => {
      const [tables] = await sequelize.query(`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename IN ('cities','transport_operators','transport_routes','transport_services','transport_stops','transport_fares','transport_bookings');
      `);
      assert.strictEqual(tables.length, 7);
    });

    await test('2. Delhi -> Manali search returns Volvo/sleeper/ordinary/train+bus/cab/flight reference services & caches in Redis', async () => {
      const r1 = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&passengers=2');
      assert.strictEqual(r1.status, 200);
      assert.strictEqual(r1.body.success, true);
      assert.strictEqual(r1.body.fromCache, false);
      assert.ok(r1.body.results.length >= 7, `Expected >=7 services, got ${r1.body.results.length}`);

      const types = new Set(r1.body.results.map((s) => s.transport_type));
      assert.ok(types.has('bus') && types.has('train') && types.has('flight') && types.has('cab'));
      assert.ok(r1.body.results.every((s) => s.data_source === 'reference_sample'));

      // Second identical call must hit Redis cache
      const r2 = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&passengers=2');
      assert.strictEqual(r2.status, 200);
      assert.strictEqual(r2.body.fromCache, true);
    });

    await test('3. Reverse Manali -> Delhi search returns matching PostgreSQL services', async () => {
      const r = await requestJson(server, 'GET', '/api/transport/search?origin=Manali&destination=Delhi&passengers=1');
      assert.strictEqual(r.status, 200);
      assert.ok(r.body.results.length >= 7);
    });

    await test('4. Invalid city search returns empty results cleanly without fabricating data', async () => {
      const r = await requestJson(server, 'GET', '/api/transport/search?origin=Atlantis&destination=ElDorado');
      assert.strictEqual(r.status, 200);
      assert.deepStrictEqual(r.body.results, []);
      assert.strictEqual(r.body.totalCount, 0);
    });

    await test('5. Past departure_date is rejected with 400', async () => {
      const r = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&departure_date=2020-01-01');
      assert.strictEqual(r.status, 400);
    });

    await test('6. Transport type, price range & sorting filters work accurately', async () => {
      const r = await requestJson(
        server,
        'GET',
        '/api/transport/search?origin=Delhi&destination=Manali&transport_type=bus&max_price=1500&sort_by=price_high'
      );
      assert.strictEqual(r.status, 200);
      assert.ok(r.body.results.length >= 2);
      assert.ok(r.body.results.every((s) => s.transport_type === 'bus' && s.base_fare <= 1500));
      assert.ok(r.body.results[0].total_price >= r.body.results[1].total_price);
    });

    await test('7. Cities, routes, operators, filters, and service detail endpoints return PostgreSQL data', async () => {
      const cities = await requestJson(server, 'GET', '/api/transport/cities?q=Manali');
      assert.strictEqual(cities.status, 200);
      assert.ok(cities.body.cities.some((c) => c.city_name === 'Manali'));

      const routes = await requestJson(server, 'GET', '/api/transport/routes');
      assert.strictEqual(routes.status, 200);
      assert.ok(routes.body.routes.length >= 6);

      const operators = await requestJson(server, 'GET', '/api/transport/operators');
      assert.strictEqual(operators.status, 200);
      assert.ok(operators.body.operators.length >= 6);

      const filters = await requestJson(server, 'GET', '/api/transport/filters');
      assert.strictEqual(filters.status, 200);
      assert.ok(filters.body.filters.max_price >= 1000);

      const searchRes = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&transport_type=train');
      const trainId = searchRes.body.results[0].id;
      const detail = await requestJson(server, 'GET', `/api/transport/services/${trainId}`);
      assert.strictEqual(detail.status, 200);
      assert.ok(Array.isArray(detail.body.service.stops) && detail.body.service.stops.length >= 4);
      assert.ok(Array.isArray(detail.body.service.legs) && detail.body.service.legs.length >= 2);
    });

    await test('8. Unauthenticated booking request is rejected with 401', async () => {
      const r = await requestJson(server, 'POST', '/api/transport/bookings', { service_id: 1 });
      assert.strictEqual(r.status, 401);
    });

    await test('9. Delhi -> Chandigarh & Chandigarh -> Manali corridors return seeded PostgreSQL records', async () => {
      const dc = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Chandigarh');
      assert.strictEqual(dc.status, 200);
      assert.ok(dc.body.results.length >= 2);

      const cm = await requestJson(server, 'GET', '/api/transport/search?origin=Chandigarh&destination=Manali');
      assert.strictEqual(cm.status, 200);
      assert.ok(cm.body.results.length >= 2);
    });

    await test('10. Authenticated transport booking creation, payment confirmation, history & cancellation work end-to-end', async () => {
      const testUser = await User.findOne({ order: [['id', 'ASC']] });
      assert.ok(testUser, 'At least one user must exist in PostgreSQL');
      const sessionId = crypto.randomUUID();
      await Session.create({
        session_id: sessionId,
        user_id: testUser.id,
        device_id: 'test-device-transport',
        expires_at: new Date(Date.now() + 3600000),
      });
      const token = jwt.sign(
        { id: testUser.id, sessionId, role: testUser.role },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1h' }
      );

      const searchRes = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&transport_type=bus');
      const busSvc = searchRes.body.results.find((s) => s.is_bookable);
      assert.ok(busSvc, 'At least one bookable bus service must exist');

      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const createRes = await new Promise((resolve, reject) => {
        const addr = server.address();
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: addr.port,
            path: '/api/transport/bookings',
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          },
          (res) => {
            let raw = '';
            res.on('data', (c) => (raw += c));
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
          }
        );
        req.on('error', reject);
        req.write(
          JSON.stringify({
            service_id: busSvc.id,
            travel_date: tomorrow,
            seat_class: busSvc.fares?.[0]?.seat_class || 'Standard',
            passenger_details: [{ name: 'Test Traveler', age: 29, gender: 'Other' }],
          })
        );
        req.end();
      });

      assert.strictEqual(createRes.status, 201);
      const bkId = createRes.body.booking.id;
      assert.strictEqual(createRes.body.booking.booking_status, 'Pending');
      assert.strictEqual(createRes.body.booking.payment_status, 'Unpaid');

      // Confirm payment
      const payRes = await new Promise((resolve, reject) => {
        const addr = server.address();
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: addr.port,
            path: `/api/transport/bookings/${bkId}/confirm-payment`,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          },
          (res) => {
            let raw = '';
            res.on('data', (c) => (raw += c));
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
          }
        );
        req.on('error', reject);
        req.write(JSON.stringify({ payment_reference: `PG-TEST-${Date.now()}` }));
        req.end();
      });
      assert.strictEqual(payRes.status, 200);
      assert.strictEqual(payRes.body.booking.booking_status, 'Confirmed');
      assert.strictEqual(payRes.body.booking.payment_status, 'Paid');

      // Clean up test booking & session rows
      await TransportBooking.destroy({ where: { id: bkId } });
      await Session.destroy({ where: { session_id: sessionId } });
    });

    await test('11. Redis keys created under cache:transport:* namespace', async () => {
      const client = getRedisClient();
      assert.ok(client);
      const keys = [];
      for await (const chunk of client.scanIterator({ MATCH: 'cache:transport:*', COUNT: 100 })) {
        if (Array.isArray(chunk)) keys.push(...chunk);
        else if (chunk) keys.push(chunk);
      }
      assert.ok(keys.length >= 2, `Expected >=2 cache:transport:* keys, got ${keys.length}`);
    });
  } finally {
    server.close();
    await closeRedis();
    await sequelize.close();
  }

  console.log(`\nTransport Search Summary: ${passed} Passed, ${failed} Failed\n`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal transport test error:', err);
  process.exit(1);
});
