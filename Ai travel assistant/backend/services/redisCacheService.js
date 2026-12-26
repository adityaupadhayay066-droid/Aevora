'use strict';

const crypto = require('crypto');
const { getRedisClient, metrics } = require('../config/redis');

const TTL = {
  TRAINS: Number(process.env.CACHE_TTL_TRAINS) || 300,           // 5 minutes
  BUSES: Number(process.env.CACHE_TTL_BUSES) || 300,             // 5 minutes
  FLIGHTS: Number(process.env.CACHE_TTL_FLIGHTS) || 120,         // 2 minutes
  FERRIES: Number(process.env.CACHE_TTL_FERRIES) || 300,         // 5 minutes
  ROUTES: Number(process.env.CACHE_TTL_ROUTES) || 1800,          // 30 minutes
  DESTINATIONS: Number(process.env.CACHE_TTL_DESTINATIONS) || 86400, // 24 hours
  STATIONS: Number(process.env.CACHE_TTL_STATIONS) || 3600,      // 1 hour
  AI_PUBLIC: Number(process.env.CACHE_TTL_AI_PUBLIC) || 1800,    // 30 minutes
  TRACKING: Number(process.env.CACHE_TTL_TRACKING) || 60,        // 1 minute
  RECENT_SEARCH: 86400,                                          // 24 hours
};

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

function normalizePart(val) {
  if (val === undefined || val === null) return '';
  return String(val).trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildCacheKey(prefix, ...parts) {
  const normalized = parts
    .map((p) => {
      if (p && typeof p === 'object') {
        const json = JSON.stringify(p, Object.keys(p).sort());
        return crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
      }
      return normalizePart(p);
    })
    .filter((p) => p.length > 0);
  return `${prefix}:${normalized.length ? normalized.join(':') : 'default'}`;
}

async function getJson(key) {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    if (raw === null) {
      metrics.misses += 1;
      return null;
    }
    metrics.hits += 1;
    return JSON.parse(raw);
  } catch {
    metrics.errors += 1;
    return null;
  }
}

async function setJson(key, value, ttlSeconds) {
  const client = getRedisClient();
  if (!client || !ttlSeconds || ttlSeconds <= 0) return false;
  try {
    await client.set(key, JSON.stringify(value), { EX: Math.floor(ttlSeconds) });
    metrics.sets += 1;
    return true;
  } catch {
    metrics.errors += 1;
    return false;
  }
}

async function delPattern(pattern) {
  const client = getRedisClient();
  if (!client) return 0;
  let deleted = 0;
  try {
    const batch = [];
    for await (const chunk of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      if (Array.isArray(chunk)) {
        for (const k of chunk) {
          if (k) batch.push(k);
        }
      } else if (chunk) {
        batch.push(chunk);
      }
      if (batch.length >= 100) {
        deleted += await client.del(batch);
        batch.length = 0;
      }
    }
    if (batch.length > 0) {
      deleted += await client.del(batch);
    }
    metrics.invalidations += deleted;
    return deleted;
  } catch {
    metrics.errors += 1;
    return 0;
  }
}

async function acquireLock(lockKey, ttlSeconds = 8) {
  const client = getRedisClient();
  if (!client) return null;
  const token = crypto.randomBytes(12).toString('hex');
  try {
    const res = await client.set(lockKey, token, { NX: true, EX: Math.floor(ttlSeconds) });
    return res === 'OK' ? token : null;
  } catch {
    metrics.errors += 1;
    return null;
  }
}

async function releaseLock(lockKey, token) {
  const client = getRedisClient();
  if (!client || !token) return;
  try {
    await client.eval(RELEASE_LOCK_LUA, { keys: [lockKey], arguments: [token] });
  } catch {
    metrics.errors += 1;
  }
}

/**
 * Cache-aside pattern with stampede protection.
 * Falls back gracefully to fetcher() if Redis is unavailable.
 */
async function withCacheAside({ key, ttlSeconds, lockTtlSeconds = 8, fetcher, shouldCache = (v) => v !== null && v !== undefined }) {
  const cached = await getJson(key);
  if (cached !== null) {
    return { data: cached, fromCache: true };
  }

  const lockKey = `lock:${key}`;
  const lockToken = await acquireLock(lockKey, lockTtlSeconds);
  if (!lockToken && getRedisClient()) {
    // Another worker is currently populating this key; brief wait + re-check
    await new Promise((r) => setTimeout(r, 120));
    const retried = await getJson(key);
    if (retried !== null) {
      return { data: retried, fromCache: true };
    }
  }

  try {
    const fresh = await fetcher();
    if (shouldCache(fresh)) {
      await setJson(key, fresh, ttlSeconds);
    }
    return { data: fresh, fromCache: false };
  } finally {
    if (lockToken) {
      await releaseLock(lockKey, lockToken);
    }
  }
}

async function recordUserRecentSearch(userId, searchEntry, maxItems = 10) {
  const client = getRedisClient();
  if (!client || !userId || !searchEntry) return false;
  const key = `user:recent-searches:${userId}`;
  try {
    const serialized = JSON.stringify({
      ...searchEntry,
      searched_at: new Date().toISOString(),
    });
    await client.lRem(key, 0, serialized).catch(() => {});
    await client.lPush(key, serialized);
    await client.lTrim(key, 0, maxItems - 1);
    await client.expire(key, TTL.RECENT_SEARCH);
    return true;
  } catch {
    metrics.errors += 1;
    return false;
  }
}

async function getUserRecentSearches(userId, limit = 10) {
  const client = getRedisClient();
  if (!client || !userId) return [];
  const key = `user:recent-searches:${userId}`;
  try {
    const items = await client.lRange(key, 0, Math.max(0, limit - 1));
    return items.map((i) => JSON.parse(i)).filter(Boolean);
  } catch {
    metrics.errors += 1;
    return [];
  }
}

module.exports = {
  TTL,
  normalizePart,
  buildCacheKey,
  getJson,
  setJson,
  delPattern,
  acquireLock,
  releaseLock,
  withCacheAside,
  recordUserRecentSearch,
  getUserRecentSearches,
};
