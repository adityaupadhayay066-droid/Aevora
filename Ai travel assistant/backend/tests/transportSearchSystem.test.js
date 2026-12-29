'use strict';

const assert = require('assert');
const express = require('express');
const http = require('http');
require('dotenv').config();

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sequelize, User, Session, TransportBooking, TransportService, Wallet, WalletTransaction, City } = require('../models');
const { seedTransportSystem } = require('../scripts/seedTransportSystem');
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
      assert.ok(r.body.results.every((s) => s.transport_type === 'bus' && s.total_price <= 1500));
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

    await test('10. Authenticated transport booking idempotency, strict payment verification, wallet debit/refund, seat tracking & cancel guard', async () => {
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

      const authReq = (method, path, body) =>
        new Promise((resolve, reject) => {
          const addr = server.address();
          const req = http.request(
            {
              hostname: '127.0.0.1',
              port: addr.port,
              path,
              method,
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
          if (body) req.write(JSON.stringify(body));
          req.end();
        });

      const searchRes = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&transport_type=bus');
      const busSvc = searchRes.body.results.find((s) => s.is_bookable);
      assert.ok(busSvc, 'At least one bookable bus service must exist');

      // Temporarily set available_seats=5 to verify atomic seat decrement & restore
      const dbSvc = await TransportService.findByPk(busSvc.id);
      const origSeats = dbSvc.available_seats;
      await dbSvc.update({ available_seats: 5 });

      let wallet = await Wallet.findOne({ where: { user_id: testUser.id } });
      const createdWallet = !wallet;
      if (!wallet) {
        wallet = await Wallet.create({ user_id: testUser.id, balance: 50000, currency: 'INR', status: 'ACTIVE' });
      }
      const origBalance = Number(wallet.balance);
      if (origBalance < 5000) {
        await wallet.update({ balance: 5000 });
      }
      const startBalance = Number((await Wallet.findByPk(wallet.id)).balance);

      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const bookingPayload = {
        service_id: busSvc.id,
        travel_date: tomorrow,
        seat_class: busSvc.fares?.[0]?.seat_class || 'Standard',
        passenger_details: [{ name: 'Test Traveler', age: 29, gender: 'Other' }],
      };

      const createRes = await authReq('POST', '/api/transport/bookings', bookingPayload);
      assert.strictEqual(createRes.status, 201);
      const bkId = createRes.body.booking.id;
      const bkRef = createRes.body.booking.booking_reference;
      const bkAmount = Number(createRes.body.booking.total_amount);

      // Seat decremented from 5 -> 4
      assert.strictEqual((await TransportService.findByPk(busSvc.id)).available_seats, 4);

      // Duplicate submission returns existing booking (idempotency guard)
      const dupRes = await authReq('POST', '/api/transport/bookings', bookingPayload);
      assert.strictEqual(dupRes.status, 200);
      assert.strictEqual(dupRes.body.idempotent_replay, true);
      assert.strictEqual(dupRes.body.booking.id, bkId);
      assert.strictEqual((await TransportService.findByPk(busSvc.id)).available_seats, 4);

      // Arbitrary 6-char fake payment reference MUST be rejected
      const fakePay = await authReq('POST', `/api/transport/bookings/${bkId}/confirm-payment`, {
        payment_reference: 'FAKE12',
      });
      assert.strictEqual(fakePay.status, 400);

      // Wallet payment MUST succeed (DEBIT with balance_after & reference)
      const wPay = await authReq('POST', `/api/transport/bookings/${bkId}/pay-wallet`);
      assert.strictEqual(wPay.status, 200);
      assert.strictEqual(wPay.body.booking.payment_status, 'Paid');
      assert.strictEqual(wPay.body.booking.booking_status, 'Confirmed');
      assert.strictEqual(Number(wPay.body.wallet.balance), Number((startBalance - bkAmount).toFixed(2)));

      // Cancelling a wallet-paid booking MUST refund wallet and restore seats
      const cancelRes = await authReq('POST', `/api/transport/bookings/${bkId}/cancel`);
      assert.strictEqual(cancelRes.status, 200);
      assert.strictEqual(cancelRes.body.booking.booking_status, 'Cancelled');
      assert.strictEqual(cancelRes.body.booking.payment_status, 'Refunded');
      assert.strictEqual(Number((await Wallet.findByPk(wallet.id)).balance), startBalance);
      assert.strictEqual((await TransportService.findByPk(busSvc.id)).available_seats, 5);

      // Paying a cancelled booking MUST be blocked with 400
      const payCancelled = await authReq('POST', `/api/transport/bookings/${bkId}/pay-wallet`);
      assert.strictEqual(payCancelled.status, 400);

      // Clean up test rows and restore original wallet/seats
      await WalletTransaction.destroy({
        where: { reference: [`TR-PAY-${bkRef}`, `TR-REFUND-${bkRef}`] },
      });
      await TransportBooking.destroy({ where: { id: bkId } });
      await Session.destroy({ where: { session_id: sessionId } });
      await dbSvc.update({ available_seats: origSeats });
      if (createdWallet) {
        await Wallet.destroy({ where: { id: wallet.id } });
      } else {
        await wallet.update({ balance: origBalance });
      }
    });

    await test('12. Partial segments scale fare/duration, Kullu->Manali excludes DEL->KUU flight, unique airport codes, idempotent reseed', async () => {
      await seedTransportSystem();
      const count1 = await TransportService.count();
      await seedTransportSystem();
      const count2 = await TransportService.count();
      assert.strictEqual(count1, count2, 'Reseeding must not duplicate services');

      // Kullu and Bhuntar must not share KUU
      const kullu = await City.findOne({ where: { city_name: 'Kullu' } });
      const bhuntar = await City.findOne({ where: { city_name: 'Bhuntar' } });
      assert.strictEqual(kullu.airport_code, null);
      assert.strictEqual(bhuntar.airport_code, 'KUU');

      // Kullu -> Manali must NOT include flight DEL->KUU
      const km = await requestJson(server, 'GET', '/api/transport/search?origin=Kullu&destination=Manali');
      assert.strictEqual(km.status, 200);
      assert.ok(km.body.results.every((s) => s.transport_type !== 'flight'), 'Kullu->Manali must not return flights');

      // Partial segment Delhi -> Mandi must have lower fare & duration than full Delhi -> Manali Volvo
      const fullRes = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&transport_type=bus');
      const fullVolvo = fullRes.body.results.find((s) => s.service_name.includes('Himsuta Volvo AC'));
      const partRes = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Mandi&transport_type=bus');
      const partVolvo = partRes.body.results.find((s) => s.service_name.includes('Himsuta Volvo AC'));
      assert.ok(fullVolvo && partVolvo);
      assert.ok(partVolvo.total_price < fullVolvo.total_price, 'Partial fare must be less than full fare');
      assert.ok(partVolvo.duration_minutes < fullVolvo.duration_minutes, 'Partial duration must be less than full duration');

      // Every service's first stop departure_time matches service departure_time (no shared stop list overwrite)
      assert.strictEqual(fullRes.status, 200);
      fullRes.body.results.forEach((s) => {
        if (Array.isArray(s.stops) && s.stops.length > 0) {
          assert.strictEqual(s.stops[0].departure_time, s.departure_time, `${s.service_name} first stop mismatch`);
        }
      });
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
