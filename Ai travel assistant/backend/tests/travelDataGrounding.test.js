'use strict';

const assert = require('assert');
const path = require('path');
const { sequelize } = require('../models');
const {
  normalizeCityName,
  parseDurationHours,
  validateAndAnalyzeCsvRows,
  ingestTravelCsv,
} = require('../services/travelDataIngestionService');
const {
  STRICT_GROUNDING_POLICY,
  extractCorridorQuery,
  retrieveGroundedRoutes,
  buildGroundedPromptContext,
  validateGeminiTravelResponse,
} = require('../services/travelGroundingService');

async function runTests() {
  console.log('🧪 Starting Aveora Verified Travel Data Grounding Test Suite...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name} -> ${err.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name} -> ${err.message}`);
      failed++;
    }
  }

  // 1. Normalization & Duration Parsing
  test('normalizeCityName maps New Delhi -> delhi and Bhuntar -> bhuntar (kullu)', () => {
    assert.strictEqual(normalizeCityName('New Delhi'), 'delhi');
    assert.strictEqual(normalizeCityName('Bhuntar'), 'bhuntar (kullu)');
  });

  test('parseDurationHours parses ranges, decimals, and open-ended durations', () => {
    assert.deepStrictEqual(parseDurationHours('17-28'), { valid: true, min: 17, max: 28, openEnded: false });
    assert.deepStrictEqual(parseDurationHours('1.3'), { valid: true, min: 1.3, max: 1.3, openEnded: false });
    assert.deepStrictEqual(parseDurationHours('2+'), { valid: true, min: 2, max: null, openEnded: true });
    assert.strictEqual(parseDurationHours('28-17').valid, false);
  });

  // 2. Invalid CSV structure & invalid rows
  test('validateAndAnalyzeCsvRows rejects missing mandatory columns', () => {
    const res = validateAndAnalyzeCsvRows([{ origin_city: 'Ranchi' }], ['origin_city']);
    assert.strictEqual(res.validStructure, false);
    assert.strictEqual(res.issues[0].issue_code, 'MISSING_COLUMN');
  });

  test('validateAndAnalyzeCsvRows flags invalid prices and broken multi-leg continuity', () => {
    const badRows = [
      {
        origin_state: 'Jharkhand', origin_city: 'Ranchi', destination: 'Manali',
        route_id: 'RX', route_name: 'Broken route', leg_no: '1',
        from: 'Ranchi', to: 'Patna', mode: 'Train', class_or_type: '3A',
        price_min_inr: '-100', price_max_inr: '50', price_unit: 'per person',
        duration_hours: '10-12', source: 'https://www.redbus.in/',
      },
      {
        origin_state: 'Jharkhand', origin_city: 'Ranchi', destination: 'Manali',
        route_id: 'RX', route_name: 'Broken route', leg_no: '2',
        from: 'Delhi', to: 'Manali', mode: 'Bus', class_or_type: 'Volvo',
        price_min_inr: '1200', price_max_inr: '1500', price_unit: 'per person',
        duration_hours: '12', source: 'https://www.redbus.in/',
      },
    ];
    const res = validateAndAnalyzeCsvRows(badRows);
    assert.strictEqual(res.validStructure, true);
    const codes = res.issues.map((i) => i.issue_code);
    assert(codes.includes('PRICE_INVALID'), 'Expected PRICE_INVALID');
    assert(codes.includes('CONTINUITY_GAP'), 'Expected CONTINUITY_GAP');
    assert.strictEqual(res.routeSummaries[0].continuityValid, false);
  });

  // 3. Full PostgreSQL CSV Ingestion & Real Dataset Quality Checks
  await asyncTest('ingestTravelCsv imports avoera_travel_data_combined-v2.csv and flags R1/R2 duplicates, duration conflicts & mode mismatches', async () => {
    await sequelize.authenticate();
    await sequelize.sync({ alter: false });

    const report = await ingestTravelCsv({
      csvPath: path.resolve(__dirname, '../data/avoera_travel_data_combined-v2.csv'),
      datasetName: 'avoera_travel_data_combined-v2.csv',
      datasetVersion: 'v2',
    });

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.summary.totalRows, 51);
    assert.strictEqual(report.summary.routesImported, 5);

    const issueCodes = new Set(report.issues.map((i) => i.issue_code));
    assert(issueCodes.has('DUPLICATE_ROUTE'), 'Expected DUPLICATE_ROUTE for R2 vs R1');
    assert(issueCodes.has('DURATION_CONFLICT'), 'Expected DURATION_CONFLICT for R4/R5 Train 2+ vs 17-28');
    assert(issueCodes.has('DURATION_OUTLIER'), 'Expected DURATION_OUTLIER for Flight 17-28h');
    assert(issueCodes.has('MODE_ROUTE_MISMATCH'), 'Expected MODE_ROUTE_MISMATCH');
    assert(issueCodes.has('OPEN_ENDED_DURATION'), 'Expected OPEN_ENDED_DURATION for 2+');
  });

  // 4. Exact Route Retrieval & Unit Preservation
  await asyncTest('retrieveGroundedRoutes returns Ranchi->Manali routes with REFERENCE_ESTIMATE and preserves per person vs per vehicle', async () => {
    const res = await retrieveGroundedRoutes({ origin: 'Ranchi', destination: 'Manali' });
    assert.strictEqual(res.dataType, 'REFERENCE_ESTIMATE');
    assert.strictEqual(res.routes.length, 5);
    assert(res.conflicts.length > 0, 'Expected conflict disclosures for R2 duplicate and conflicting routes');

    const allOptions = res.routes.flatMap((r) => r.legs.flatMap((l) => l.options));
    const cabOptions = allOptions.filter((o) => o.mode === 'Cab');
    const trainOptions = allOptions.filter((o) => o.mode === 'Train');
    assert(cabOptions.every((c) => c.price_unit === 'per vehicle'), 'Cab prices must preserve per vehicle unit');
    assert(trainOptions.every((t) => t.price_unit === 'per person'), 'Train prices must preserve per person unit');
  });

  // 5. Missing Corridor Handling
  await asyncTest('retrieveGroundedRoutes returns empty routes for unknown corridor', async () => {
    const res = await retrieveGroundedRoutes({ origin: 'Ranchi', destination: 'Atlantis' });
    assert.strictEqual(res.routes.length, 0);
    const ctx = buildGroundedPromptContext(res);
    assert(ctx.includes('NO_MATCHING_RECORDS'));
  });

  // 6. Query Understanding & Adversarial Hallucination Prevention
  test('extractCorridorQuery extracts origin, destination, and mode', () => {
    const q = extractCorridorQuery('What is the cheapest train from Ranchi to Manali?');
    assert.strictEqual(q.origin, 'Ranchi');
    assert.strictEqual(q.destination, 'Manali');
    assert.strictEqual(q.mode, 'Train');
  });

  test('validateGeminiTravelResponse blocks adversarial hallucinated prices/trains when DB has 0 records', () => {
    const emptyRetrieval = { routes: [] };
    const adversarialOutputs = [
      'Take Train 12801 Purushottam Express for ₹1,450 per person.',
      'Flight 6E-402 costs INR 5400 and departs at 06:30 AM.',
    ];
    for (const bad of adversarialOutputs) {
      const check = validateGeminiTravelResponse(bad, emptyRetrieval);
      assert.strictEqual(check.valid, false);
      assert.strictEqual(check.reason, 'HALLUCINATED_INVENTORY_WITHOUT_RECORDS');
      assert(check.sanitizedText.includes('unavailable'));
    }
    assert(STRICT_GROUNDING_POLICY.includes('NEVER invent'));
  });

  await sequelize.close();

  console.log(`\n📊 Grounding Test Results: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
