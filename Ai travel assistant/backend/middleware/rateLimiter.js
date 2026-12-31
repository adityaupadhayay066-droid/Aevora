const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { getRedisClient, metrics } = require('../config/redis');

// Configurable rate limit windows
const THREE_TO_FOUR_MINUTES_MS = Number(process.env.RATELIMIT_GENERAL_WINDOW_MS) || 3.5 * 60 * 1000;
const AUTH_WINDOW_MS = Number(process.env.RATELIMIT_AUTH_WINDOW_MS) || 15 * 60 * 1000; // 15 minutes

const RATE_LIMIT_LUA = `
local current = redis.call("incr", KEYS[1])
if current == 1 then
  redis.call("pexpire", KEYS[1], tonumber(ARGV[1]))
end
local pttl = redis.call("pttl", KEYS[1])
if pttl < 0 then
  redis.call("pexpire", KEYS[1], tonumber(ARGV[1]))
  pttl = tonumber(ARGV[1])
end
return {current, pttl}
`;

function createRedisStore(prefix, { failClosed = false } = {}) {
    let windowMs = THREE_TO_FOUR_MINUTES_MS;
    const localHits = new Map();

    // Periodic cleanup of local fallback counters
    setInterval(() => {
        const now = Date.now();
        for (const [k, v] of localHits.entries()) {
            if (now > v.resetAt) localHits.delete(k);
        }
    }, 60 * 1000).unref();

    return {
        init: (options) => {
            windowMs = options.windowMs || THREE_TO_FOUR_MINUTES_MS;
        },
        increment: async (key) => {
            const client = getRedisClient();
            const fullKey = `${prefix}${key}`;
            if (client) {
                try {
                    const res = await client.eval(RATE_LIMIT_LUA, {
                        keys: [fullKey],
                        arguments: [String(windowMs)],
                    });
                    const totalHits = Number(res?.[0] || 1);
                    const pttl = Math.max(1000, Number(res?.[1] || windowMs));
                    return { totalHits, resetTime: new Date(Date.now() + pttl) };
                } catch (err) {
                    metrics.errors += 1;
                    if (failClosed && process.env.FORCE_REDIS_FAIL_CLOSED === 'true') {
                        throw err;
                    }
                }
            } else if (failClosed && process.env.FORCE_REDIS_FAIL_CLOSED === 'true') {
                throw new Error('Redis unavailable for security rate limiting');
            }

            // Local fallback when Redis is unavailable in dev/isolated unit tests
            const now = Date.now();
            const existing = localHits.get(fullKey);
            if (!existing || now > existing.resetAt) {
                const entry = { count: 1, resetAt: now + windowMs };
                localHits.set(fullKey, entry);
                return { totalHits: 1, resetTime: new Date(entry.resetAt) };
            }
            existing.count += 1;
            return { totalHits: existing.count, resetTime: new Date(existing.resetAt) };
        },
        decrement: async (key) => {
            const client = getRedisClient();
            const fullKey = `${prefix}${key}`;
            if (client) {
                try {
                    await client.decr(fullKey);
                    return;
                } catch {}
            }
            const existing = localHits.get(fullKey);
            if (existing && existing.count > 0) existing.count -= 1;
        },
        resetKey: async (key) => {
            const client = getRedisClient();
            const fullKey = `${prefix}${key}`;
            localHits.delete(fullKey);
            if (client) {
                try {
                    await client.del(fullKey);
                } catch {}
            }
        },
    };
}

// Verified client IP extractor - binds to physical socket address unless behind trusted proxy
const isTrustProxy = process.env.TRUST_PROXY === 'true' || 
                     process.env.TRUST_PROXY === '1' || 
                     (!isNaN(process.env.TRUST_PROXY) && Number(process.env.TRUST_PROXY) > 0);

const getClientIp = (req) => {
    let rawIp = '127.0.0.1';
    if (isTrustProxy) {
        rawIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    } else {
        // Default: use socket address to prevent X-Forwarded-For spoofing and header rotation bypasses
        rawIp = req.socket?.remoteAddress || req.ip || '127.0.0.1';
    }
    return ipKeyGenerator(rawIp);
};

// Optional bypass if explicitly disabled via environment variable
const shouldSkip = () => process.env.DISABLE_RATE_LIMIT === 'true';

// General API rate limiter (applied to /api)
const apiLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: Number(process.env.RATELIMIT_API_MAX) || (process.env.NODE_ENV === 'production' ? 300 : 500),
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:api:'),
    message: { 
        success: false, 
        message: 'Too many API requests. Please wait a few minutes before trying again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Login limiter (scoped per IP + email so one user never locks out others on the same IP/NAT)
const LOGIN_LOCKOUT_WINDOW_MS = Number(process.env.RATELIMIT_LOGIN_WINDOW_MS) || 15 * 60 * 1000; // 15 minutes
const getLoginRateLimitKey = (req) => {
    const ip = getClientIp(req);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return email ? `${ip}:${email}` : ip;
};

const loginLimiter = rateLimit({
    windowMs: LOGIN_LOCKOUT_WINDOW_MS,
    max: Number(process.env.RATELIMIT_LOGIN_MAX) || 10,
    keyGenerator: getLoginRateLimitKey,
    store: createRedisStore('ratelimit:login:', { failClosed: true }),
    skipSuccessfulRequests: true,
    message: { 
        success: false, 
        message: 'Too many failed login attempts. Please wait 15 minutes before trying again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

const resetLoginRateLimit = async (req, email) => {
    const client = getRedisClient();
    if (!client) return;
    const ip = getClientIp(req);
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const keys = [
        ...(cleanEmail ? [`ratelimit:login:${ip}:${cleanEmail}`] : []),
        `ratelimit:login:${ip}`,
    ];
    try {
        await Promise.all(keys.map((k) => client.del(k)));
    } catch {
        // Non-fatal if Redis cleanup fails
    }
};

const clearAccountLoginRateLimits = async (email) => {
    const client = getRedisClient();
    if (!client || !email) return;
    const cleanEmail = String(email).trim().toLowerCase();
    try {
        const keys = await client.keys(`ratelimit:login:*:${cleanEmail}`);
        if (keys && keys.length > 0) {
            await client.del(keys);
        }
    } catch {
        // Non-fatal
    }
};

// Registration limiter (15m window)
const registerLimiter = rateLimit({
    windowMs: AUTH_WINDOW_MS,
    max: Number(process.env.RATELIMIT_REGISTER_MAX) || 10,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:register:', { failClosed: true }),
    skipSuccessfulRequests: true,
    message: { 
        success: false, 
        message: 'Too many registration attempts. Please wait 15 minutes before trying again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// OTP Limiter (15m window)
const otpLimiter = rateLimit({
    windowMs: AUTH_WINDOW_MS,
    max: Number(process.env.RATELIMIT_OTP_MAX) || 8,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:otp:', { failClosed: true }),
    skipSuccessfulRequests: true,
    message: { 
        success: false, 
        message: 'Too many OTP requests. Please wait 15 minutes before requesting again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Profile Limiter
const profileLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: Number(process.env.RATELIMIT_PROFILE_MAX) || 60,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:profile:'),
    message: { 
        success: false, 
        message: 'Too many profile requests. Please slow down and try again shortly.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Sensitive Profile Actions Limiter
const profileSensitiveLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: 10,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:profile-sensitive:', { failClosed: true }),
    message: { 
        success: false, 
        message: 'Too many sensitive account modification attempts. Please try again shortly.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// AI & Chatbot Limiter
const aiLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: Number(process.env.RATELIMIT_AI_MAX) || 25,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:ai:'),
    message: { 
        success: false, 
        message: 'Too many AI / Chatbot requests in a short window. Please wait a few minutes.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Travel Search & Route Optimization Limiter
const travelLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: Number(process.env.RATELIMIT_TRAVEL_MAX) || 60,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:travel:'),
    message: { 
        success: false, 
        message: 'Too many travel queries. Please wait a few minutes before searching again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Payment & Checkout Limiter
const paymentLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: 15,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:payment:'),
    message: { 
        success: false, 
        message: 'Too many checkout transaction requests. Please wait a few minutes before trying again.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// SOS Emergency Limiter
const sosLimiter = rateLimit({
    windowMs: THREE_TO_FOUR_MINUTES_MS,
    max: 10,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:sos:'),
    message: { 
        success: false, 
        message: 'Too many SOS emergency alerts triggered. Please contact authorities directly.' 
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

// Admin Role Management Limiter
const adminRoleChangeLimiter = rateLimit({
    windowMs: AUTH_WINDOW_MS,
    max: Number(process.env.RATELIMIT_ADMIN_ROLE_MAX) || 25,
    keyGenerator: getClientIp,
    store: createRedisStore('ratelimit:admin_role:'),
    message: {
        success: false,
        message: 'Too many role modification requests. Please wait before trying again.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: shouldSkip,
});

module.exports = {
    loginLimiter,
    registerLimiter,
    otpLimiter,
    apiLimiter,
    profileLimiter,
    profileSensitiveLimiter,
    aiLimiter,
    travelLimiter,
    paymentLimiter,
    sosLimiter,
    adminRoleChangeLimiter,
    createRedisStore,
    resetLoginRateLimit,
    clearAccountLoginRateLimits
};

