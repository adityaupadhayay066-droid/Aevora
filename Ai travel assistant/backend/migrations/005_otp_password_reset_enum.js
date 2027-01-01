'use strict';
const sequelize = require('../config/db');

async function runMigration() {
  console.log('🔄 Running PostgreSQL migration: 005_otp_password_reset_enum...');

  try {
    await sequelize.query(
      "ALTER TYPE enum_otpverifications_purpose ADD VALUE IF NOT EXISTS 'password_reset';"
    );
    console.log("  ✅ Added 'password_reset' to enum_otpverifications_purpose");
  } catch (err) {
    const msg = err.message || '';
    if (/already exists/i.test(msg)) {
      console.log("  ℹ️ 'password_reset' already exists in enum_otpverifications_purpose");
    } else if (/does not exist/i.test(msg)) {
      console.log('  ℹ️ enum_otpverifications_purpose does not exist yet (will be created on sync).');
    } else {
      throw err;
    }
  }

  try {
    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_otpverifications_lookup
      ON otpverifications (user_id, type, purpose, verified, created_at DESC);
    `);
    console.log('  ✅ Verified idx_otpverifications_lookup index');
  } catch (err) {
    console.warn('  ⚠️ Index creation notice:', err.message);
  }

  console.log('🎉 Migration 005 completed successfully.');
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 005 failed:', err);
      process.exit(1);
    });
}

module.exports = runMigration;
