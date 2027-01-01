'use strict';
const sequelize = require('../config/db');

/**
 * Migration 005: Indexes for mock payment idempotency and reservation payment lookups.
 */
async function up() {
  console.log('🔄 Running PostgreSQL migration: 005_mock_payment_indexes (up)...');
  await sequelize.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_idempotency_key
    ON transactions (idempotency_key)
    WHERE idempotency_key IS NOT NULL;
  `);
  await sequelize.query(`
    CREATE INDEX IF NOT EXISTS idx_transactions_booking_status
    ON transactions (booking_id, status);
  `);
  console.log('✅ Migration 005_mock_payment_indexes applied.');
}

async function down() {
  await sequelize.query('DROP INDEX IF EXISTS idx_transactions_idempotency_key;').catch(() => {});
  await sequelize.query('DROP INDEX IF EXISTS idx_transactions_booking_status;').catch(() => {});
}

if (require.main === module) {
  const dir = process.argv[2] === 'down' ? down : up;
  sequelize.authenticate()
    .then(() => dir())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration 005 failed:', err.message);
      process.exit(1);
    });
}

module.exports = { up, down };
