'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const http = require('http');
require('dotenv').config();

const {
  DataValidationService,
  CityDataService,
  DestinationDataService,
  RoutePlanningService,
  StopoverDataService,
  HotelDataService,
  ActivityDataService,
} = require('../services/travelDatasetService');
const { searchUnifiedTransport } = require('../services/transportSearchService');
const {
  retrieveComprehensiveTravelContext,
  buildGroundedPromptContext,
  validateGeminiTravelResponse,
} = require('../services/travelGroundingService');
const hotelService = require('../services/hotelService');
const transportRoutes = require('../routes/transportRoutes');
const travelRoutes = require('../routes/travelRoutes');

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/transport', transportRoutes);
  app.use('/api/travel', travelRoutes);
  return app;
}

function requestJson(server, method, urlPath) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: urlPath,
        method,
        headers: { 'Content-Type': 'application/json' },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function runTests() {
  console.log('\n================================================================');
  console.log('🧪 Aveora CSV Travel Integration & Grounding Test Suite');
  console.log('================================================================\n');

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

  const app = createTestApp();
  const server = app.listen(0);

  try {
    // ── 1. CSV Ingestion & Validation ──────────────────────────────────────
    await test('1. Loads valid unified CSV and combined route CSV with expected counts', async () => {
      const health = await DataValidationService.getHealth();
      assert.strictEqual(health.missing_primary_files.length, 0);
      assert.strictEqual(health.counts.unified_rows_total, 74);
      assert.strictEqual(health.counts.unified_valid, 74);
      assert.strictEqual(health.counts.unified_invalid, 0);
      assert.strictEqual(health.counts.destinations, 26);
      assert.strictEqual(health.counts.transit_cities, 3);
      assert.strictEqual(health.counts.hotel_tariffs, 24);
      assert.strictEqual(health.counts.activities, 15);
      assert.ok(health.counts.routes >= 6);
    });

    await test('2. Reports missing files cleanly without crashing', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aveora-empty-'));
      try {
        const res = await DataValidationService.validateDirectory(tmpDir);
        assert.ok(res.health.missing_primary_files.includes('aveora_unified_travel_dataset.csv'));
        assert.strictEqual(res.destinations.length, 0);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    await test('3. Detects missing columns, duplicates, invalid FKs, coords, prices, and empty datasets', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aveora-bad-'));
      try {
        // Missing columns
        fs.writeFileSync(path.join(tmpDir, 'aveora_unified_travel_dataset.csv'), 'record_id,name\nX1,Test\n', 'utf8');
        let res = await DataValidationService.validateDirectory(tmpDir);
        assert.ok(res.health.issues.some((i) => i.code === 'MISSING_COLUMNS'));

        // Empty dataset (headers only)
        const fullHeader = 'record_id,record_type,name,category_or_type,destination_id,destination_name,city_id,city_name,state,country,price_min_inr,price_max_inr,currency,price_unit_or_room,price_display,price_type_or_basis,duration_or_hours,best_months,route_path,route_legs_count,stopover_city,source_id,source_or_research_date,verification_status,data_reliability_tier,latitude,longitude';
        fs.writeFileSync(path.join(tmpDir, 'aveora_unified_travel_dataset.csv'), fullHeader + '\n', 'utf8');
        res = await DataValidationService.validateDirectory(tmpDir);
        assert.ok(res.health.issues.some((i) => i.code === 'EMPTY_DATASET'));

        // Duplicate ID, invalid FK, invalid price, invalid coordinates
        const badRows = [
          'DST900,destination,TestPlace,tourist_destination,DST900,TestPlace,CIT900,TestPlace,Odisha,India,100,200,INR,per night,INR 100,ref,1h,Jan,Not Applicable,0,Not Applicable,SRC1,2026-01-01,unverified,Low,20.0,85.0',
          'DST900,destination,DupPlace,tourist_destination,DST999,DupPlace,CIT900,DupPlace,Odisha,India,500,100,INR,per night,INR 500,ref,1h,Jan,Not Applicable,0,Not Applicable,SRC1,2026-01-01,unverified,Low,99.0,200.0',
        ].join('\n');
        fs.writeFileSync(path.join(tmpDir, 'aveora_unified_travel_dataset.csv'), `${fullHeader}\n${badRows}\n`, 'utf8');
        res = await DataValidationService.validateDirectory(tmpDir);
        const codes = new Set(res.health.issues.map((i) => i.code));
        assert.ok(codes.has('DUPLICATE_RECORD_ID'));
        assert.ok(codes.has('INVALID_DESTINATION_FK'));
        assert.ok(codes.has('INVALID_PRICE_RANGE'));
        assert.ok(codes.has('INVALID_COORDINATES'));
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    // ── 2. Transport Search & Route Discovery ──────────────────────────────
    await test('4. Delhi -> Manali returns valid transport results', async () => {
      const res = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.results.length > 0, 'Expected Delhi -> Manali results');
    });

    await test('5. Ranchi -> Manali returns multi-leg connecting routes across Train/Flight/Bus/Cab', async () => {
      for (const mode of ['all', 'train', 'flight', 'bus', 'cab']) {
        const res = await requestJson(server, 'GET', `/api/transport/search?origin=Ranchi&destination=Manali&transport_type=${mode}`);
        assert.strictEqual(res.status, 200);
        assert.ok(res.body.results.length > 0, `Expected Ranchi -> Manali results for mode=${mode}`);
        const first = res.body.results[0];
        assert.strictEqual(first.is_reference_only, true);
        assert.strictEqual(first.is_bookable, false);
        assert.ok(first.legs.length >= 2, 'Expected multi-leg journey');
      }
    });

    await test('6. Kolkata -> Darjeeling returns connecting route R8 with Siliguri (NJP) stopover', async () => {
      const res = await requestJson(server, 'GET', '/api/travel/routes?origin=Kolkata&destination=Darjeeling');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.connectingMatch, true);
      assert.strictEqual(res.body.routes[0].stopover_city, 'Siliguri (NJP)');
    });

    await test('7. Unmapped corridors return structured NO_VERIFIED_ROUTE without fabrication', async () => {
      const missingCorridors = [
        ['Maharashtra', 'Shimla'],
        ['Bhubaneswar', 'Darjeeling'],
        ['Bengaluru', 'Goa'],
        ['Hyderabad', 'Jaipur'],
        ['Guwahati', 'Shillong'],
      ];
      for (const [orig, dest] of missingCorridors) {
        const res = await searchUnifiedTransport({ origin: orig, destination: dest, transportType: 'all' });
        assert.strictEqual(res.results.length, 0, `Expected 0 fabricated results for ${orig} -> ${dest}`);
        assert.strictEqual(res.no_data_info?.reason, 'NO_VERIFIED_ROUTE');
      }
    });

    await test('8. Invalid transport search inputs return 400', async () => {
      const missingOrig = await requestJson(server, 'GET', '/api/transport/search?destination=Manali');
      assert.strictEqual(missingOrig.status, 400);
      const badType = await requestJson(server, 'GET', '/api/transport/search?origin=Delhi&destination=Manali&transport_type=spaceship');
      assert.strictEqual(badType.status, 400);
    });

    // ── 3. AI Retrieval & Grounding ────────────────────────────────────────
    await test('9. AI retrieval gathers routes, hotels, activities, and stopovers with price basis', async () => {
      const ctx = await retrieveComprehensiveTravelContext({
        queryText: 'Plan a trip from Ranchi to Manali and also check Konark hotels and activities',
      });
      assert.ok(ctx.routes.length > 0);
      const promptBlock = buildGroundedPromptContext(ctx);
      assert.ok(promptBlock.includes('REFERENCE_ESTIMATE (NOT LIVE INVENTORY)'));
      assert.ok(promptBlock.includes('Ranchi'));

      const konarkCtx = await retrieveComprehensiveTravelContext({ queryText: 'Konark hotels and temples' });
      assert.ok(konarkCtx.hotels.some((h) => h.name.includes('OTDC Yatrinivas Konark')));
      assert.ok(konarkCtx.activities.some((a) => a.name.includes('Konark Sun Temple')));
    });

    await test('10. AI validator rejects fabricated prices/trains when dataset has no records', async () => {
      const emptyCtx = { routes: [], destinations: [], hotels: [], activities: [] };
      const check = validateGeminiTravelResponse('Take train 12345 for INR 1500', emptyCtx);
      assert.strictEqual(check.valid, false);
      assert.strictEqual(check.reason, 'HALLUCINATED_INVENTORY_WITHOUT_RECORDS');
    });

    // ── 4. Travel Domain Endpoints & Hotel Integration ─────────────────────
    await test('11. Travel domain endpoints (/cities, /destinations, /stopovers, /hotels, /activities, /data-health) work', async () => {
      const [cities, dests, stops, hotels, acts, health] = await Promise.all([
        requestJson(server, 'GET', '/api/travel/cities'),
        requestJson(server, 'GET', '/api/travel/destinations'),
        requestJson(server, 'GET', '/api/travel/stopovers'),
        requestJson(server, 'GET', '/api/travel/hotels?destination=Konark'),
        requestJson(server, 'GET', '/api/travel/activities?destination=Darjeeling'),
        requestJson(server, 'GET', '/api/travel/data-health'),
      ]);
      assert.strictEqual(cities.status, 200);
      assert.ok(cities.body.cities.length >= 21);
      assert.strictEqual(dests.status, 200);
      assert.strictEqual(dests.body.total, 26);
      assert.strictEqual(stops.status, 200);
      assert.strictEqual(stops.body.stopovers[0].stopover_city, 'Siliguri (NJP)');
      assert.strictEqual(hotels.status, 200);
      assert.strictEqual(hotels.body.is_live_inventory, false);
      assert.ok(hotels.body.hotels.length >= 1);
      assert.strictEqual(acts.status, 200);
      assert.ok(acts.body.activities.length >= 4);
      assert.strictEqual(health.status, 200);
      assert.strictEqual(health.body.health.counts.unified_valid, 74);
    });

    await test('12. HotelService includes CSV reference hotels marked isLiveAvailable=false', async () => {
      await hotelService.loadHotelData();
      const res = hotelService.searchHotels('Konark', { limit: 10 });
      assert.ok(res.hotels.some((h) => h.isCsvReferenceTariff === true && h.isLiveAvailable === false));
    });
  } finally {
    server.close();
  }

  console.log(`\n================================================================`);
  console.log(`CSV Travel Integration Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
