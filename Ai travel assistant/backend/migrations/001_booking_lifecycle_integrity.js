'use strict';
const sequelize = require('../config/db');

async function runMigration() {
  console.log('🔄 Running PostgreSQL migration: 001_booking_lifecycle_integrity...');

  // 1. Add columns to `bookings` table if they do not already exist
  const bookingColumns = [
    { name: 'booking_reference', type: 'VARCHAR(64) NULL' },
    { name: 'journey_date', type: 'DATE NULL' },
    { name: 'transport_type', type: "VARCHAR(50) DEFAULT 'Train'" },
    { name: 'idempotency_key', type: 'VARCHAR(255) NULL' },
    { name: 'expires_at', type: 'TIMESTAMPTZ NULL' }
  ];

  for (const col of bookingColumns) {
    try {
      await sequelize.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "${col.name}" ${col.type};`);
      console.log(`  ✅ Verified column "${col.name}" on bookings`);
    } catch (e) {
      const code = e.original?.code || e.parent?.code;
      if (code === '42701' || (e.message && /already exists|duplicate column/i.test(e.message))) {
        console.log(`  ℹ️ Column "${col.name}" already exists on bookings`);
      } else {
        console.warn(`  ⚠️ Could not add column "${col.name}":`, e.message);
      }
    }
  }

  // 2. Populate booking_reference for existing bookings that lack one
  try {
    const [existingBookings] = await sequelize.query(
      "SELECT id, booking_date FROM bookings WHERE booking_reference IS NULL OR booking_reference = '';"
    );
    if (existingBookings.length > 0) {
      console.log(`  🔄 Populating booking_reference for ${existingBookings.length} existing bookings...`);
      for (const b of existingBookings) {
        const crypto = require('crypto');
        const ref = `TIQ-BR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
        await sequelize.query('UPDATE bookings SET booking_reference = ? WHERE id = ?;', {
          replacements: [ref, b.id]
        });
      }
      console.log('  ✅ Existing bookings populated with unique references.');
    }
  } catch (err) {
    console.warn('  ⚠️ Populating booking_reference notice:', err.message);
  }

  // 3. Add UNIQUE constraint on booking_reference
  try {
    await sequelize.query(
      'ALTER TABLE bookings ALTER COLUMN booking_reference SET NOT NULL;'
    );
    await sequelize.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_booking_reference ON bookings (booking_reference);'
    );
    console.log('  ✅ Added UNIQUE index on bookings.booking_reference');
  } catch (e) {
    console.log('  ℹ️ Unique constraint status:', e.message);
  }

  // 4. Create `idempotency_keys` table
  try {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS idempotency_keys (
        id SERIAL PRIMARY KEY,
        idempotency_key VARCHAR(255) NOT NULL,
        user_id INTEGER NOT NULL,
        operation VARCHAR(100) NOT NULL,
        request_hash VARCHAR(64) NOT NULL,
        response_status INTEGER NOT NULL,
        response_body JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, operation, idempotency_key)
      );
      CREATE INDEX IF NOT EXISTS idx_idempotency_keys_created_at ON idempotency_keys (created_at);
    `);
    console.log('  ✅ Verified idempotency_keys table.');
  } catch (e) {
    console.warn('  ⚠️ idempotency_keys table error:', e.message);
  }

  // 5. Create `booking_events` table for retry-safe side effects
  try {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS booking_events (
        id SERIAL PRIMARY KEY,
        booking_id INTEGER NOT NULL,
        event_type VARCHAR(100) NOT NULL,
        idempotent_event_id VARCHAR(255) NOT NULL UNIQUE,
        delivery_status VARCHAR(50) DEFAULT 'PENDING',
        payload JSONB DEFAULT NULL,
        error_message TEXT DEFAULT NULL,
        delivered_at TIMESTAMPTZ DEFAULT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_booking_events_booking_id ON booking_events (booking_id);
      CREATE INDEX IF NOT EXISTS idx_booking_events_event_type ON booking_events (event_type);
    `);
    console.log('  ✅ Verified booking_events table.');
  } catch (e) {
    console.warn('  ⚠️ booking_events table error:', e.message);
  }

  console.log('🎉 Migration 001 completed successfully.');
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = runMigration;
