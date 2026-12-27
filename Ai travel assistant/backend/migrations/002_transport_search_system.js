'use strict';
const sequelize = require('../config/db');

async function runMigration() {
  console.log('🔄 Running PostgreSQL migration: 002_transport_search_system...');

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS cities (
      id SERIAL PRIMARY KEY,
      city_name VARCHAR(120) NOT NULL,
      state VARCHAR(120) NOT NULL DEFAULT '',
      country VARCHAR(120) NOT NULL DEFAULT 'India',
      airport_code VARCHAR(16) NULL,
      railway_station_code VARCHAR(16) NULL,
      latitude DECIMAL(10, 6) NOT NULL,
      longitude DECIMAL(10, 6) NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_name_country_unique
      ON cities (LOWER(city_name), LOWER(country));
    CREATE INDEX IF NOT EXISTS idx_cities_codes
      ON cities (airport_code, railway_station_code);
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_operators (
      id SERIAL PRIMARY KEY,
      operator_name VARCHAR(150) NOT NULL,
      transport_type VARCHAR(30) NOT NULL,
      logo_url VARCHAR(500) NULL,
      contact_details JSONB NULL,
      website VARCHAR(300) NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_operators_name_type_unique
      ON transport_operators (LOWER(operator_name), LOWER(transport_type));
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_routes (
      id SERIAL PRIMARY KEY,
      origin_city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
      destination_city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
      distance_km DECIMAL(8, 2) NOT NULL,
      estimated_duration_minutes INTEGER NOT NULL,
      route_type VARCHAR(40) NOT NULL DEFAULT 'direct',
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_routes_unique
      ON transport_routes (origin_city_id, destination_city_id, route_type);
    CREATE INDEX IF NOT EXISTS idx_transport_routes_origin_dest
      ON transport_routes (origin_city_id, destination_city_id);
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_services (
      id SERIAL PRIMARY KEY,
      operator_id INTEGER NOT NULL REFERENCES transport_operators(id) ON DELETE CASCADE,
      route_id INTEGER NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
      service_name VARCHAR(200) NOT NULL,
      transport_type VARCHAR(30) NOT NULL,
      departure_location VARCHAR(200) NOT NULL,
      arrival_location VARCHAR(200) NOT NULL,
      departure_time VARCHAR(20) NOT NULL,
      arrival_time VARCHAR(20) NOT NULL,
      duration_minutes INTEGER NOT NULL,
      base_fare DECIMAL(10, 2) NOT NULL,
      available_seats INTEGER NULL,
      travel_date DATE NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      data_source VARCHAR(80) NOT NULL DEFAULT 'reference_sample',
      verification_status VARCHAR(50) NOT NULL DEFAULT 'sample_reference',
      cancellation_policy VARCHAR(300) NULL,
      legs_metadata JSONB NULL,
      last_verified_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_services_unique
      ON transport_services (operator_id, route_id, service_name, departure_time);
    CREATE INDEX IF NOT EXISTS idx_transport_services_route_type
      ON transport_services (route_id, transport_type, is_active);
    CREATE INDEX IF NOT EXISTS idx_transport_services_travel_date
      ON transport_services (travel_date);
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_stops (
      id SERIAL PRIMARY KEY,
      service_id INTEGER NOT NULL REFERENCES transport_services(id) ON DELETE CASCADE,
      stop_name VARCHAR(200) NOT NULL,
      stop_city VARCHAR(120) NOT NULL,
      arrival_time VARCHAR(20) NULL,
      departure_time VARCHAR(20) NULL,
      stop_order INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_stops_unique
      ON transport_stops (service_id, stop_order);
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_fares (
      id SERIAL PRIMARY KEY,
      service_id INTEGER NOT NULL REFERENCES transport_services(id) ON DELETE CASCADE,
      seat_class VARCHAR(80) NOT NULL,
      base_price DECIMAL(10, 2) NOT NULL,
      taxes DECIMAL(10, 2) NOT NULL DEFAULT 0,
      total_price DECIMAL(10, 2) NOT NULL,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_fares_unique
      ON transport_fares (service_id, seat_class);
  `);

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS transport_bookings (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      service_id INTEGER NOT NULL REFERENCES transport_services(id) ON DELETE RESTRICT,
      booking_reference VARCHAR(64) NOT NULL UNIQUE,
      travel_date DATE NOT NULL,
      seat_class VARCHAR(80) NOT NULL DEFAULT 'Standard',
      passenger_count INTEGER NOT NULL DEFAULT 1,
      passenger_details JSONB NOT NULL,
      total_amount DECIMAL(10, 2) NOT NULL,
      booking_status VARCHAR(40) NOT NULL DEFAULT 'Pending',
      payment_status VARCHAR(40) NOT NULL DEFAULT 'Unpaid',
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_transport_bookings_user
      ON transport_bookings (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_transport_bookings_service
      ON transport_bookings (service_id);
  `);

  console.log('✅ PostgreSQL migration 002_transport_search_system complete.');
}

if (require.main === module) {
  runMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration 002 failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigration };
