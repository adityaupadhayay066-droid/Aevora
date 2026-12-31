'use strict';
const jwt = require('jsonwebtoken');
const { User, Session } = require('../models');

/**
 * Core authentication middleware — verifies JWT + active database session.
 */
const protect = async (req, res, next) => {
    // Explicitly reset request auth properties to prevent any cross-request state leakage
    req.user = null;
    req.sessionId = null;
    req.sessionRecord = null;

    let token = null;
    // Support HttpOnly cookie and Bearer header only (URL tokens prohibited for general authentication)
    if (req.cookies && req.cookies.accessToken) {
        token = req.cookies.accessToken;
    } else if (req.headers && req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
        const authStart = Date.now();
        try {
            const jwtSecret = process.env.JWT_SECRET;
            if (!jwtSecret) {
                console.error('[authMiddleware Error]: JWT_SECRET is not configured.');
                return res.status(500).json({ message: 'Server authentication configuration error.' });
            }
            const decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });

            // Fetch session and user in parallel (1 DB RTT instead of 2 sequential RTTs)
            const [activeSession, user] = await Promise.all([
                Session.findOne({
                    where: { session_id: decoded.sessionId, user_id: decoded.id }
                }),
                User.findByPk(decoded.id, { attributes: { exclude: ['password'] } })
            ]);

            if (!activeSession) {
                return res.status(401).json({ message: 'Session revoked or expired. Please log in again.' });
            }

            // Expiry check
            if (new Date() > new Date(activeSession.expires_at)) {
                activeSession.destroy().catch(() => {});
                return res.status(401).json({ message: 'Session expired. Please log in again.' });
            }

            req.user = user;

            if (!req.user) {
                return res.status(401).json({ message: 'Not authorized — user account not found.' });
            }

            // Authoritative role/permission version check: invalidate stale JWTs after role changes
            if (
                decoded.roleVersion !== undefined &&
                req.user.role_version !== undefined &&
                Number(decoded.roleVersion) !== Number(req.user.role_version)
            ) {
                return res.status(401).json({ message: 'Account permissions changed. Please log in again.' });
            }

            // Account status checks
            if (req.user.account_status === 'deactivated') {
                return res.status(403).json({ message: 'This account has been deactivated by an administrator.' });
            }
            if (req.user.account_status === 'suspended') {
                return res.status(403).json({ message: 'This account has been suspended by an administrator.' });
            }
            if (req.user.account_status === 'deleted') {
                return res.status(403).json({ message: 'This account has been permanently deleted.' });
            }
            if (req.user.account_status === 'pending_verification') {
                return res.status(403).json({ message: 'Account verification required. Please verify your email first.' });
            }

            // Suspension check
            if (req.user.suspended_until && new Date() < new Date(req.user.suspended_until)) {
                return res.status(403).json({
                    message: `This account is temporarily suspended until ${new Date(req.user.suspended_until).toLocaleString()}.`
                });
            }

            // Attach session info
            req.sessionId = decoded.sessionId;
            req.sessionRecord = activeSession;

            // Throttle last_active writes (at most once per 60s) and run non-blocking
            const lastActiveMs = activeSession.last_active ? new Date(activeSession.last_active).getTime() : 0;
            if (Date.now() - lastActiveMs > 60000) {
                activeSession.last_active = new Date();
                activeSession.save().catch(() => {});
            }

            req._perf = { ...(req._perf || {}), authMs: Date.now() - authStart };
            return next();
        } catch (error) {
            console.error('[authMiddleware Error]:', error.message);
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({ message: 'Session token expired. Please log in again.' });
            }
            if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({ message: 'Invalid session token. Please log in again.' });
            }
            return res.status(401).json({ message: 'Authentication failed. Please log in again.' });
        }
    }

    return res.status(401).json({ message: 'Not authorized — no session token provided.' });
};

/**
 * Admin-only middleware — must be used AFTER protect middleware in the chain.
 */
const adminProtect = async (req, res, next) => {
    try {
        await protect(req, res, () => {
            if (res.headersSent) return;
            if (!req.user || req.user.role !== 'admin') {
                return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
            }
            next();
        });
    } catch (error) {
        if (!res.headersSent) {
            return res.status(401).json({ message: 'Authentication failed.' });
        }
    }
};

/**
 * Optional protection — attaches user if token exists and is valid, but allows anonymous requests if not.
 */
const optionalProtect = async (req, res, next) => {
    req.user = null;
    req.sessionId = null;
    let token = null;
    if (req.cookies && req.cookies.accessToken) {
        token = req.cookies.accessToken;
    } else if (req.headers && req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
        try {
            if (!process.env.JWT_SECRET) return next();
            const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
            const activeSession = await Session.findOne({
                where: { session_id: decoded.sessionId, user_id: decoded.id }
            });

            if (activeSession && new Date() < new Date(activeSession.expires_at)) {
                const user = await User.findByPk(decoded.id, { attributes: { exclude: ['password'] } });
                if (user && user.account_status === 'active') {
                    req.user = user;
                    req.sessionId = decoded.sessionId;
                    activeSession.last_active = new Date();
                    await activeSession.save();
                }
            }
        } catch (error) {
            // Ignore token errors, treat as anonymous
        }
    }
    return next();
};

/**
 * Role-based permission guard (e.g. ['super_admin', 'data_manager'])
 */
const requireAdminRole = (allowedRoles = []) => {
    return (req, res, next) => {
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
        }
        
        // Super admin has full access across all admin modules (strictly from persisted admin_role)
        const userAdminRole = req.user.admin_role || 'admin';
        if (userAdminRole === 'super_admin' || allowedRoles.length === 0 || allowedRoles.includes(userAdminRole)) {
            return next();
        }

        return res.status(403).json({
            message: `Permission denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${userAdminRole}`
        });
    };
};

/**
 * CSRF defense for state-changing requests authenticated via cookies (without Bearer header).
 */
const verifyCookieCsrf = (req, res, next) => {
    const hasBearer = Boolean(req.headers?.authorization && req.headers.authorization.startsWith('Bearer '));
    if (hasBearer) return next();

    if (req.cookies && req.cookies.accessToken) {
        const origin = req.headers.origin;
        const referer = req.headers.referer;
        const allowed = (process.env.ALLOWED_ORIGINS || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        if (process.env.NODE_ENV !== 'production') {
            allowed.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5000');
        }
        const source = origin || (referer ? (() => { try { return new URL(referer).origin; } catch { return ''; } })() : '');
        if (!source || (allowed.length > 0 && !allowed.includes(source))) {
            return res.status(403).json({ success: false, message: 'CSRF origin validation failed.' });
        }
    }
    return next();
};

module.exports = { protect, adminProtect, optionalProtect, requireAdminRole, verifyCookieCsrf };
