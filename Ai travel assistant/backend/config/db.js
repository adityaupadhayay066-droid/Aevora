const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // fallback to cwd if specified
const { Sequelize } = require('sequelize');

const dbUser = process.env.DB_USER || 'aveora_user';
const dbPassword = process.env.DB_PASSWORD;
if (typeof dbPassword === 'undefined' && process.env.NODE_ENV === 'production') {
  throw new Error('[Database Configuration Error] DB_PASSWORD is required in production.');
}

const isRemoteHost = process.env.DB_HOST &&
  process.env.DB_HOST !== 'localhost' &&
  process.env.DB_HOST !== '127.0.0.1' &&
  process.env.DB_HOST !== 'postgres';

const useSSL = process.env.DB_SSL === 'true' || (process.env.DB_SSL !== 'false' && isRemoteHost);
const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED === 'false'
  ? false
  : (process.env.NODE_ENV === 'production' && !process.env.DB_SSL_INSECURE ? true : false);

const slowQueryThresholdMs = Number(process.env.SLOW_QUERY_MS) || 300;
const logPerfQueries = process.env.PERF_LOGGING === 'true';

const sequelize = new Sequelize(
  process.env.DB_NAME || 'aveora_db',
  dbUser,
  dbPassword || '',
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    benchmark: true,
    logging: (sql, timingMs) => {
      if (typeof timingMs === 'number' && (logPerfQueries || timingMs >= slowQueryThresholdMs)) {
        // Log only SQL template & duration (never bind values or credentials)
        const compactSql = String(sql).replace(/\s+/g, ' ').slice(0, 140);
        console.warn(`[DB PERF] ${timingMs}ms | ${compactSql}`);
      }
    },
    dialectOptions: {
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 15000,
      idle_in_transaction_session_timeout: 15000,
      ...(useSSL ? {
        ssl: {
          require: true,
          rejectUnauthorized: rejectUnauthorized,
          ...(process.env.DB_CA_CERT ? { ca: process.env.DB_CA_CERT } : {})
        }
      } : {})
    },
    pool: {
      max: Number(process.env.DB_POOL_MAX) || (process.env.NODE_ENV === 'production' ? 10 : 20),
      min: Number(process.env.DB_POOL_MIN) || 1,
      acquire: 15000,
      idle: 10000,
      evict: 5000
    }
  }
);

module.exports = sequelize;
