'use strict';
const sequelize = require('../config/db');

/**
 * Migration 003: Add role_version to users for authoritative JWT/session synchronization.
 */
async function up() {
  console.log('🔄 Running PostgreSQL migration: 003_user_role_version (up)...');
  await sequelize.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS role_version INTEGER NOT NULL DEFAULT 1;
  `);
  console.log('✅ Migration 003_user_role_version applied.');
}

async function down() {
  console.log('🔄 Reverting PostgreSQL migration: 003_user_role_version (down)...');
  await sequelize.query(`
    ALTER TABLE users
    DROP COLUMN IF EXISTS role_version;
  `);
  console.log('✅ Migration 003_user_role_version reverted.');
}

if (require.main === module) {
  const dir = process.argv[2] === 'down' ? down : up;
  sequelize.authenticate()
    .then(() => dir())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration 003 failed:', err.message);
      process.exit(1);
    });
}

module.exports = { up, down };
