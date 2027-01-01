'use strict';
const sequelize = require('../config/db');

async function runMigration() {
  console.log('🔄 Running PostgreSQL migration: 006_brevo_otp_verification_columns...');

  try {
    await sequelize.query(
      "ALTER TYPE enum_otpverifications_purpose ADD VALUE IF NOT EXISTS 'booking_verify';"
    );
    console.log("  ✅ Verified 'booking_verify' in enum_otpverifications_purpose");
  } catch (err) {
    if (!/already exists/i.test(err.message || '')) {
      console.warn('  ⚠️ Enum update notice:', err.message);
    }
  }

  const columns = [
    { name: 'otp_hash', sql: 'VARCHAR(128) NULL' },
    { name: 'max_attempts', sql: 'INTEGER NOT NULL DEFAULT 5' },
    { name: 'booking_id', sql: 'INTEGER NULL REFERENCES bookings(id) ON DELETE CASCADE' },
    { name: 'verified_at', sql: 'TIMESTAMPTZ NULL' },
    { name: 'consumed_at', sql: 'TIMESTAMPTZ NULL' }
  ];

  for (const col of columns) {
    try {
      await sequelize.query(`ALTER TABLE otpverifications ADD COLUMN IF NOT EXISTS "${col.name}" ${col.sql};`);
      console.log(`  ✅ Verified column "${col.name}" on otpverifications`);
    } catch (err) {
      console.warn(`  ⚠️ Column "${col.name}" notice:`, err.message);
    }
  }

  try {
    await sequelize.query('ALTER TABLE otpverifications ALTER COLUMN otp_code DROP NOT NULL;');
  } catch {
    // Ignore if already nullable
  }

  const indexes = [
    `CREATE INDEX IF NOT EXISTS idx_otpverifications_user_purpose_active
     ON otpverifications (user_id, purpose, consumed_at, expires_at DESC);`,
    `CREATE INDEX IF NOT EXISTS idx_otpverifications_booking_purpose
     ON otpverifications (booking_id, purpose) WHERE booking_id IS NOT NULL;`
  ];

  for (const idxSql of indexes) {
    try {
      await sequelize.query(idxSql);
    } catch (err) {
      console.warn('  ⚠️ Index notice:', err.message);
    }
  }

  console.log('🎉 Migration 006 completed successfully.');
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 006 failed:', err);
      process.exit(1);
    });
}

module.exports = runMigration;
