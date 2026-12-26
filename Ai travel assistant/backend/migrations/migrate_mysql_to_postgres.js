'use strict';

/**
 * AVEORA — Authoritative MySQL to PostgreSQL Schema & Data Migration Script
 *
 * Transfers all tables, schemas, indexes, views, sequences, and records
 * from source MySQL (`traveliq`) into target PostgreSQL (`aveora_db`)
 * without modifying or deleting the source MySQL database.
 */
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const { Client } = require('pg');

const envPath = path.resolve(__dirname, '../.env');
const parsedEnv = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};

const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || parsedEnv.MYSQL_HOST || parsedEnv.DB_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || parsedEnv.MYSQL_PORT || parsedEnv.DB_PORT || 3306),
  user: process.env.MYSQL_USER || parsedEnv.MYSQL_USER || parsedEnv.DB_USER || 'traveliq_app',
  password: process.env.MYSQL_PASSWORD ?? parsedEnv.MYSQL_PASSWORD ?? parsedEnv.DB_PASSWORD ?? '',
  database: process.env.MYSQL_DB || parsedEnv.MYSQL_DB || parsedEnv.DB_NAME || 'traveliq',
};

const PG_CONFIG = {
  host: process.env.PG_HOST || 'localhost',
  port: Number(process.env.PG_PORT || 5432),
  user: process.env.PG_USER || 'aveora_user',
  password: process.env.PG_PASSWORD || process.env.DB_PASSWORD || '',
  database: process.env.PG_DB || 'aveora_db',
};

// Point Sequelize to target PostgreSQL before importing models
process.env.DB_DIALECT = 'postgres';
process.env.DB_HOST = PG_CONFIG.host;
process.env.DB_PORT = String(PG_CONFIG.port);
process.env.DB_USER = PG_CONFIG.user;
process.env.DB_PASSWORD = PG_CONFIG.password;
process.env.DB_NAME = PG_CONFIG.database;

const { sequelize } = require('../models');

// Parent-first table ordering to satisfy all foreign key constraints
const ORDERED_TABLES = [
  'users',
  'stations',
  'trains',
  'destinations',
  'transports',
  'coupons',
  'model_metrics',
  'chatbotknowledges',
  'knowledge_documents',
  'stories',
  'newsletter_subscribers',
  'food_recommendations',
  'processed_webhook_events',
  'station_models',
  // User child tables
  'analytics',
  'user_security',
  'user_loyalty',
  'user_passkeys',
  'wallets',
  'wallet_transactions',
  'sessions',
  'otpverifications',
  'refreshtokens',
  'login_histories',
  'user_activity_logs',
  'securityalerts',
  'adminlogs',
  'admin_notifications',
  'announcements',
  'search_analytics',
  'favorite_routes',
  'chathistories',
  'ai_predictions',
  'ai_queries',
  'voice_logs',
  'recommendation_logs',
  'reports',
  'sos_alerts',
  'hotel_reservations',
  // Organizations & API keys
  'organizations',
  'api_keys',
  'api_usage_logs',
  // Trains / Stations child tables
  'train_schedules',
  'train_fares',
  'live_train_statuses',
  'crowd_predictions',
  'delay_predictions',
  'fare_forecasts',
  'occupancy_predictions',
  // Trips -> Bookings -> Payments
  'trips',
  'routes',
  'bookings',
  'booking_events',
  'transactions',
  'paymentlogs',
  'carbon_emissions',
  'idempotency_keys',
  // Support
  'supporttickets',
  'supportmessages',
  'supportattachments',
  // RAG hierarchy
  'document_chunks',
  'embeddings',
];

function sanitizeValue(val, pgType, pgUdt) {
  if (val === null || val === undefined) return null;

  if (typeof val === 'string') {
    // Strip null bytes (rejected by PostgreSQL UTF-8)
    val = val.replace(/\u0000/g, '');
    if (val === '0000-00-00' || val === '0000-00-00 00:00:00') {
      return null;
    }
  }

  if (pgType === 'boolean') {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0;
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'true' || lower === '1' || lower === 'yes') return true;
      if (lower === 'false' || lower === '0' || lower === 'no') return false;
    }
    return Boolean(val);
  }

  if (pgType === 'json' || pgType === 'jsonb') {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return null;
      try {
        JSON.parse(trimmed);
        return trimmed;
      } catch {
        return JSON.stringify(val);
      }
    }
    return JSON.stringify(val);
  }

  if (pgUdt === 'date' && val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }

  return val;
}

async function run() {
  console.log('================================================================');
  console.log('🔄 AVEORA MySQL -> PostgreSQL Migration Runner');
  console.log(`   Source MySQL : ${MYSQL_CONFIG.user}@${MYSQL_CONFIG.host}:${MYSQL_CONFIG.port}/${MYSQL_CONFIG.database}`);
  console.log(`   Target PG    : ${PG_CONFIG.user}@${PG_CONFIG.host}:${PG_CONFIG.port}/${PG_CONFIG.database}`);
  console.log('================================================================\n');

  // 1. Connect to PostgreSQL via Sequelize and synchronize all 62 models
  await sequelize.authenticate();
  console.log('✅ Connected to PostgreSQL via Sequelize.');
  await sequelize.sync({ alter: false });
  console.log('✅ Synchronized all 62 ORM tables in PostgreSQL.');

  // Ensure startup schema tweaks and train_stops view exist
  await sequelize.query('ALTER TABLE train_schedules ADD COLUMN IF NOT EXISTS distance_from_source INTEGER NULL');
  await sequelize.query('ALTER TABLE securityalerts ALTER COLUMN user_id DROP NOT NULL');
  await sequelize.query('ALTER TABLE user_security ADD COLUMN IF NOT EXISTS emergency_contacts JSON NULL');
  await sequelize.query(`
    CREATE OR REPLACE VIEW train_stops AS
    SELECT id, train_number AS train_no, train_number, station_code, arrival_time, departure_time, day_count, stop_sequence
    FROM train_schedules
  `);
  console.log('✅ Verified PostgreSQL view `train_stops` and extra columns.');

  // 2. Connect raw MySQL and raw PG clients for bulk data transfer
  const mysqlConn = await mysql.createConnection(MYSQL_CONFIG);
  const pgClient = new Client(PG_CONFIG);
  await pgClient.connect();
  console.log('✅ Direct MySQL & PostgreSQL clients connected.\n');

  try {
    const [mysqlTablesRows] = await mysqlConn.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
    const mysqlTableSet = new Set(mysqlTablesRows.map((r) => Object.values(r)[0].toLowerCase()));

    const pgTablesRes = await pgClient.query(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
    );
    const pgTableSet = new Set(pgTablesRes.rows.map((r) => r.tablename));

    // Include any tables present in both not explicitly listed
    const tablesToMigrate = [
      ...ORDERED_TABLES.filter((t) => mysqlTableSet.has(t) && pgTableSet.has(t)),
      ...Array.from(pgTableSet).filter((t) => !ORDERED_TABLES.includes(t) && mysqlTableSet.has(t)),
    ];

    // Inspect target PG column types
    const colMetaRes = await pgClient.query(
      "SELECT table_name, column_name, data_type, udt_name FROM information_schema.columns WHERE table_schema = 'public'"
    );
    const pgColMeta = new Map();
    for (const r of colMetaRes.rows) {
      if (!pgColMeta.has(r.table_name)) pgColMeta.set(r.table_name, new Map());
      pgColMeta.get(r.table_name).set(r.column_name, { dataType: r.data_type, udtName: r.udt_name });
    }

    // Truncate target tables cleanly (reverse order cascade) so reruns are idempotent
    await pgClient.query('BEGIN');
    const allPgTablesList = Array.from(pgTableSet).map((t) => `"${t}"`).join(', ');
    if (allPgTablesList) {
      await pgClient.query(`TRUNCATE TABLE ${allPgTablesList} RESTART IDENTITY CASCADE`);
    }
    await pgClient.query('COMMIT');
    console.log('🧹 Cleared target PostgreSQL tables (RESTART IDENTITY CASCADE).\n');

    let totalMigratedRows = 0;
    const mismatches = [];

    for (const table of tablesToMigrate) {
      const [[{ cnt: mysqlCountRaw }]] = await mysqlConn.query(`SELECT COUNT(*) AS cnt FROM \`${table}\``);
      const mysqlCount = Number(mysqlCountRaw);

      if (mysqlCount === 0) {
        console.log(`  - ${table.padEnd(28)} : 0 rows (empty)`);
        continue;
      }

      const [rows] = await mysqlConn.query(`SELECT * FROM \`${table}\``);
      const targetColsMap = pgColMeta.get(table) || new Map();
      const sourceCols = Object.keys(rows[0]).filter((c) => targetColsMap.has(c));

      // Disable FK triggers on this table during import in case of legacy orphans
      await pgClient.query(`ALTER TABLE "${table}" DISABLE TRIGGER ALL`);

      const BATCH_SIZE = 400;
      await pgClient.query('BEGIN');
      try {
        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          const chunk = rows.slice(i, i + BATCH_SIZE);
          const params = [];
          const valueTuples = [];
          let pIdx = 1;

          for (const row of chunk) {
            const placeholders = [];
            for (const col of sourceCols) {
              const meta = targetColsMap.get(col);
              params.push(sanitizeValue(row[col], meta.dataType, meta.udtName));
              placeholders.push(`$${pIdx++}`);
            }
            valueTuples.push(`(${placeholders.join(', ')})`);
          }

          const colsSql = sourceCols.map((c) => `"${c}"`).join(', ');
          const insertSql = `INSERT INTO "${table}" (${colsSql}) VALUES ${valueTuples.join(', ')} ON CONFLICT DO NOTHING`;
          await pgClient.query(insertSql, params);
        }
        await pgClient.query('COMMIT');
      } catch (err) {
        await pgClient.query('ROLLBACK');
        await pgClient.query(`ALTER TABLE "${table}" ENABLE TRIGGER ALL`);
        throw new Error(`Failed migrating table "${table}": ${err.message}`);
      }

      await pgClient.query(`ALTER TABLE "${table}" ENABLE TRIGGER ALL`);

      // Reset SERIAL sequence if column 'id' exists and has a sequence
      if (targetColsMap.has('id')) {
        const seqCheck = await pgClient.query(`SELECT pg_get_serial_sequence($1, 'id') AS seq`, [table]);
        const seqName = seqCheck.rows[0]?.seq;
        if (seqName) {
          await pgClient.query(
            `SELECT setval($1, COALESCE((SELECT MAX(id) FROM "${table}"), 1), (SELECT MAX(id) IS NOT NULL FROM "${table}"))`,
            [seqName]
          );
        }
      }

      const pgCountRes = await pgClient.query(`SELECT COUNT(*) AS cnt FROM "${table}"`);
      const pgCount = Number(pgCountRes.rows[0].cnt);
      totalMigratedRows += pgCount;

      const statusIcon = pgCount === mysqlCount ? '✅' : '⚠️';
      console.log(`  ${statusIcon} ${table.padEnd(28)} : MySQL=${mysqlCount} -> PostgreSQL=${pgCount}`);
      if (pgCount !== mysqlCount) {
        mismatches.push({ table, mysqlCount, pgCount });
      }
    }

    // Check view works
    const viewTest = await pgClient.query('SELECT COUNT(*) AS cnt FROM train_stops');
    console.log(`\n👁️ View train_stops row count: ${viewTest.rows[0].cnt}`);
    console.log(`\n🎉 Migration finished. Total rows migrated: ${totalMigratedRows}`);

    if (mismatches.length > 0) {
      console.warn('⚠️ Row count mismatches detected:', mismatches);
      process.exitCode = 1;
    } else {
      console.log('✅ 100% row count match verified across all migrated tables!');
    }
  } finally {
    await mysqlConn.end();
    await pgClient.end();
    await sequelize.close();
  }
}

run().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
