const crypto = require('crypto');
const {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse
} = require('@simplewebauthn/server');
const { getRedisClient, metrics } = require('../config/redis');

// In-memory fallback map (used by isolated unit tests or when Redis is offline)
const challengeStore = new Map();

// Periodic sweep for expired in-memory challenges (every 60s)
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of challengeStore.entries()) {
        if (now > data.expiresAt) {
            challengeStore.delete(token);
        }
    }
}, 60 * 1000).unref();

function storeChallenge(data, ttlMs = 5 * 60 * 1000) {
    const token = crypto.randomBytes(32).toString('hex');
    const payload = {
        ...data,
        expiresAt: Date.now() + ttlMs
    };
    challengeStore.set(token, payload);

    // Mirror asynchronously into Redis for multi-worker sharing
    const client = getRedisClient();
    if (client && ttlMs > 0) {
        const ttlSec = Math.max(1, Math.ceil(ttlMs / 1000));
        client.set(`session:webauthn:${token}`, JSON.stringify(payload), { EX: ttlSec }).catch(() => {
            metrics.errors += 1;
        });
    }
    return token;
}

function consumeChallenge(token) {
    if (!token || !challengeStore.has(token)) return null;
    const entry = challengeStore.get(token);
    challengeStore.delete(token); // Single-use: immediately prevent replay
    if (Date.now() > entry.expiresAt) {
        return null;
    }
    return entry;
}

async function storeChallengeAsync(data, ttlMs = 5 * 60 * 1000) {
    const token = crypto.randomBytes(32).toString('hex');
    const payload = {
        ...data,
        expiresAt: Date.now() + ttlMs
    };
    const client = getRedisClient();
    if (client && ttlMs > 0) {
        try {
            const ttlSec = Math.max(1, Math.ceil(ttlMs / 1000));
            await client.set(`session:webauthn:${token}`, JSON.stringify(payload), { EX: ttlSec });
            return token;
        } catch {
            metrics.errors += 1;
        }
    }
    challengeStore.set(token, payload);
    return token;
}

async function consumeChallengeAsync(token) {
    if (!token) return null;
    const client = getRedisClient();
    if (client) {
        try {
            const raw = await client.getDel(`session:webauthn:${token}`);
            if (raw) {
                challengeStore.delete(token);
                const parsed = JSON.parse(raw);
                if (Date.now() > parsed.expiresAt) return null;
                return parsed;
            }
        } catch {
            metrics.errors += 1;
        }
    }
    return consumeChallenge(token);
}

function getRpId(req) {
    if (process.env.WEBAUTHN_RP_ID) {
        return process.env.WEBAUTHN_RP_ID;
    }
    const host = req ? (req.hostname || req.headers?.['host']?.split(':')[0]) : 'localhost';
    return host || 'localhost';
}

function getExpectedOrigins(req) {
    const origins = new Set();
    if (process.env.WEBAUTHN_ORIGIN) {
        origins.add(process.env.WEBAUTHN_ORIGIN);
    }
    // Standard local dev origins
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:5000');
    origins.add('http://127.0.0.1:5000');

    if (req) {
        const originHeader = req.headers['origin'];
        if (originHeader) {
            try {
                const u = new URL(originHeader);
                if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || /\.(?:devtunnels\.ms|ngrok-free\.dev|ngrok-free\.app)$/i.test(u.hostname)) {
                    origins.add(originHeader);
                }
            } catch (e) {
                // Ignore invalid origin
            }
        }
    }
    return Array.from(origins);
}

module.exports = {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse,
    storeChallenge,
    consumeChallenge,
    storeChallengeAsync,
    consumeChallengeAsync,
    getRpId,
    getExpectedOrigins
};
