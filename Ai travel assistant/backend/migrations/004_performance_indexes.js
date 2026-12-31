'use strict';
const sequelize = require('../config/db');

/**
 * Migration 004: Performance indexes for auth, sessions, bookings, and audit logs.
 */
async function up() {
  console.log('🔄 Running PostgreSQL migration: 004_performance_indexes (up)...');
  const statements = [
    'CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email))',
    'CREATE INDEX IF NOT EXISTS idx_sessions_session_user ON sessions (session_id, user_id)',
    'CREATE INDEX IF NOT EXISTS idx_sessions_user_last_active ON sessions (user_id, last_active)',
    'CREATE INDEX IF NOT EXISTS idx_refreshtokens_user_revoked ON refreshtokens (user_id, revoked)',
    'CREATE INDEX IF NOT EXISTS idx_bookings_user_status_created ON bookings (user_id, booking_status, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_adminlogs_created ON adminlogs (created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_login_histories_user_created ON login_histories (user_id, created_at DESC)',
  ];
  for (const sql of statements) {
    try {
      await sequelize.query(sql);
    } catch (err) {
      console.warn(`[Migration 004] Notice on "${sql}":`, err.message);
    }
  }
  console.log('✅ Migration 004_performance_indexes applied.');
}

async function down() {
  console.log('🔄 Reverting PostgreSQL migration: 004_performance_indexes (down)...');
  const drops = [
    'DROP INDEX IF EXISTS idx_users_lower_email',
    'DROP INDEX IF EXISTS idx_sessions_session_user',
    'DROP INDEX IF EXISTS idx_sessions_user_last_active',
    'DROP INDEX IF EXISTS idx_refreshtokens_user_revoked',
    'DROP INDEX IF EXISTS idx_bookings_user_status_created',
    'DROP INDEX IF EXISTS idx_adminlogs_created',
    'DROP INDEX IF EXISTS idx_login_histories_user_created',
  ];
  for (const sql of drops) {
    await sequelize.query(sql).catch(() => {});
  }
  console.log('✅ Migration 004_performance_indexes reverted.');
}

if (require.main === module) {
  const dir = process.argv[2] === 'down' ? down : up;
  sequelize.authenticate()
    .then(() => dir())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration 004 failed:', err.message);
      process.exit(1);
    });
}

module.exports = { up, down };
