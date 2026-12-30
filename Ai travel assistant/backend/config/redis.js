'use strict';

const { createClient } = require('redis');

let client = null;
let connectPromise = null;
let isReady = false;

const metrics = {
  hits: 0,
  misses: 0,
  sets: 0,
  invalidations: 0,
  errors: 0,
};

function getRedisUrl() {
  return (process.env.REDIS_URL || 'redis://localhost:6379/0').trim();
}

function createRedisInstance() {
  const url = getRedisUrl();
  const c = createClient({
    url,
    socket: {
      connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT_MS) || 10000,
      reconnectStrategy: (retries) => {
        if (retries > 10) return false;
        return Math.min(retries * 200, 3000);
      },
    },
  });

  c.on('ready', () => {
    isReady = true;
  });

  c.on('end', () => {
    isReady = false;
  });

  c.on('error', (err) => {
    metrics.errors += 1;
    isReady = false;
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Redis Warning]:', err?.message || 'Redis connection error');
    }
  });

  return c;
}

async function initRedis() {
  if (client && isReady) return client;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    try {
      if (!client) {
        client = createRedisInstance();
      }
      if (!client.isOpen) {
        await client.connect();
      }
      await client.ping();
      isReady = true;
      if (process.env.NODE_ENV !== 'test') {
        console.log('✅ Connected to Redis (aveora-redis).');
      }
      return client;
    } catch (err) {
      metrics.errors += 1;
      isReady = false;
      if (client) {
        try {
          client.disconnect();
        } catch {}
        client = null;
      }
      if (process.env.NODE_ENV !== 'test') {
        console.warn('⚠️ [Redis Init] Unavailable (cache fallback active):', err?.message || err);
      }
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

async function closeRedis() {
  isReady = false;
  if (client) {
    const target = client;
    client = null;
    try {
      if (target.isOpen) {
        await target.quit();
      }
    } catch {
      try {
        target.disconnect();
      } catch {}
    }
  }
}

function getRedisClient() {
  return client && isReady ? client : null;
}

function isRedisConnected() {
  return Boolean(client && isReady && client.isOpen);
}

function getRedisMetrics() {
  const total = metrics.hits + metrics.misses;
  return {
    ...metrics,
    hit_ratio_percent: total > 0 ? Number(((metrics.hits / total) * 100).toFixed(2)) : 0,
  };
}

async function getRedisHealth() {
  const active = getRedisClient();
  if (!active) {
    return {
      status: 'degraded',
      connected: false,
      latency_ms: null,
      metrics: getRedisMetrics(),
    };
  }
  const t0 = Date.now();
  try {
    const res = await active.ping();
    return {
      status: res === 'PONG' ? 'ok' : 'degraded',
      connected: res === 'PONG',
      latency_ms: Date.now() - t0,
      metrics: getRedisMetrics(),
    };
  } catch {
    metrics.errors += 1;
    return {
      status: 'degraded',
      connected: false,
      latency_ms: null,
      metrics: getRedisMetrics(),
    };
  }
}

module.exports = {
  initRedis,
  closeRedis,
  getRedisClient,
  isRedisConnected,
  getRedisMetrics,
  getRedisHealth,
  metrics,
};
