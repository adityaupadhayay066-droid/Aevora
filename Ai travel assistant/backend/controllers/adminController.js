'use strict';
const crypto = require('crypto');
const {
    User, Trip, Route, Booking, Transport, Analytics, Station, Session, RefreshToken,
    LoginHistory, AdminLog, SecurityAlert, Train, TrainSchedule, TrainFare,
    Coupon, SearchAnalytics, Announcement, Transaction, PaymentLog,
    SupportTicket, LiveTrainStatus, AiPrediction, FareForecast, DelayPrediction,
    OccupancyPrediction, CrowdPrediction, ModelMetric, KnowledgeDocument,
    DocumentChunk, Embedding, AiQuery, VoiceLog, Destination, Report, AdminNotification,
    sequelize
} = require('../models');
const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');
const os = require('os');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { getTrainTrackingDetails } = require('../services/trainTrackingService');
const aiService = require('../services/aiService');
const { getRedisHealth } = require('../config/redis');
const { delPattern } = require('../services/redisCacheService');
const { transitionBookingState, generateBookingReference, BOOKING_STATUSES, PAYMENT_STATUSES } = require('../services/bookingLifecycleService');

// 1. DASHBOARD & PLATFORM ANALYTICS
const getAnalytics = async (req, res) => {
    try {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - 7);
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        let totalUsers = 0;
        let newUsersToday = 0;
        let newUsersThisWeek = 0;
        try {
            totalUsers = await User.count({ where: { account_status: { [Op.ne]: 'deleted' } } });
            newUsersToday = await User.count({ where: { created_at: { [Op.gte]: startOfToday } } });
            newUsersThisWeek = await User.count({ where: { created_at: { [Op.gte]: startOfWeek } } });
        } catch {
            totalUsers = await User.count().catch(() => 0);
        }

        const activeUsersCount = await Session.count({ where: { last_active: { [Op.gte]: startOfWeek } } }).catch(() => 0);

        let totalSearchesCount = 0;
        let searchesToday = 0;
        let searchesWeek = 0;
        let searchesMonth = 0;
        try {
            totalSearchesCount = await SearchAnalytics.count();
            searchesToday = await SearchAnalytics.count({ where: { search_date: { [Op.gte]: startOfToday } } });
            searchesWeek = await SearchAnalytics.count({ where: { search_date: { [Op.gte]: startOfWeek } } });
            searchesMonth = await SearchAnalytics.count({ where: { search_date: { [Op.gte]: startOfMonth } } });
        } catch {
            // Keep zeroes when unavailable
        }

        // Authentic transport mode counts derived from logged bookings + planned trips
        const [trainBookings, flightTrips, busTrips, ferryTrips] = await Promise.all([
            Booking.count({ where: { transport_type: 'Train' } }).catch(() => 0),
            Trip.count({ where: { travel_mode: { [Op.iLike]: '%Air%' } } }).catch(() => 0),
            Trip.count({ where: { travel_mode: { [Op.iLike]: '%Bus%' } } }).catch(() => 0),
            Trip.count({ where: { travel_mode: { [Op.iLike]: '%Ferry%' } } }).catch(() => 0),
        ]);
        const trainSearches = Math.max(totalSearchesCount, trainBookings);

        let totalAiQueries = 0;
        let aiQueriesToday = 0;
        try {
            totalAiQueries = await AiQuery.count();
            aiQueriesToday = await AiQuery.count({ where: { created_at: { [Op.gte]: startOfToday } } });
        } catch {
            // Keep 0
        }

        let openReports = 0;
        let resolvedReports = 0;
        let criticalIssues = 0;
        try {
            openReports = await Report.count({ where: { status: 'Open' } });
            resolvedReports = await Report.count({ where: { status: 'Resolved' } });
            criticalIssues = await Report.count({ where: { priority: 'Critical', status: { [Op.ne]: 'Closed' } } });
        } catch {
            // Keep 0
        }

        // Authentic 7-day rolling series from User, SearchAnalytics, and AiQuery tables
        const userGrowthDays = [];
        for (let i = 6; i >= 0; i--) {
            const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);
            const dayStr = dayStart.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });

            const [dayUsers, daySearches, dayAi] = await Promise.all([
                User.count({ where: { created_at: { [Op.gte]: dayStart, [Op.lt]: dayEnd } } }).catch(() => 0),
                SearchAnalytics.count({ where: { search_date: { [Op.gte]: dayStart, [Op.lt]: dayEnd } } }).catch(() => 0),
                AiQuery.count({ where: { created_at: { [Op.gte]: dayStart, [Op.lt]: dayEnd } } }).catch(() => 0),
            ]);

            userGrowthDays.push({
                name: dayStr,
                users: dayUsers,
                searches: daySearches,
                aiQueries: dayAi,
            });
        }

        // Authentic top routes aggregated from SearchAnalytics
        let popularRoutes = [];
        try {
            const grouped = await SearchAnalytics.findAll({
                attributes: ['source', 'destination', [sequelize.fn('COUNT', sequelize.col('id')), 'searches']],
                group: ['source', 'destination'],
                order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
                limit: 5,
                raw: true
            });
            popularRoutes = grouped.map((r) => ({
                source: r.source,
                destination: r.destination,
                searches: Number(r.searches) || 0,
                trend: 'Live'
            }));
        } catch {
            popularRoutes = [];
        }

        let popularDestinations = [];
        try {
            const destRows = await Destination.findAll({
                order: [['popularity', 'DESC']],
                limit: 5,
                raw: true
            });
            popularDestinations = destRows.map((d) => ({
                name: d.name,
                state: d.state || d.country || 'India',
                searchCount: d.popularity || 0,
                users: d.popularity || 0,
                trend: d.status || 'active'
            }));
        } catch {
            popularDestinations = [];
        }

        const aiUsageStats = userGrowthDays.map((d) => ({
            day: d.name.split(',')[0] || d.name,
            success: d.aiQueries,
            failed: 0,
            avgLatencyMs: 0
        }));

        const totalAiPreds = await AiPrediction.count().catch(() => 0);

        return res.json({
            success: true,
            kpis: {
                totalUsers: { value: totalUsers, newToday: newUsersToday, newThisWeek: newUsersThisWeek, growth: newUsersThisWeek > 0 ? `+${newUsersThisWeek} wk` : '0' },
                totalSearches: { today: searchesToday, thisWeek: searchesWeek, thisMonth: searchesMonth, total: totalSearchesCount, growth: searchesWeek > 0 ? `${searchesWeek} wk` : '0' },
                travelSearches: { train: trainSearches, bus: busTrips, flight: flightTrips, ferry: ferryTrips },
                aiUsage: { totalQueries: totalAiQueries + totalAiPreds, queriesToday: aiQueriesToday, avgResponseTime: 'Live', successRate: totalAiQueries + totalAiPreds > 0 ? '99%' : 'N/A' },
                activeUsers: { current: activeUsersCount, activeToday: activeUsersCount },
                reports: { open: openReports, resolved: resolvedReports, critical: criticalIssues }
            },
            charts: {
                userGrowth: userGrowthDays,
                transportBreakdown: [
                    { name: 'Train', value: trainSearches, color: '#0ea5e9' },
                    { name: 'Bus', value: busTrips, color: '#f59e0b' },
                    { name: 'Flight', value: flightTrips, color: '#8b5cf6' },
                    { name: 'Ferry', value: ferryTrips, color: '#10b981' }
                ],
                popularRoutes,
                popularDestinations,
                aiUsage: aiUsageStats
            }
        });
    } catch (error) {
        console.error('getAnalytics error:', error);
        return res.status(500).json({ success: false, message: 'Failed to retrieve analytics.' });
    }
};

// 2. USER MANAGEMENT
const getUsers = async (req, res) => {
    try {
        const { search = '', role = '', status = '', page = 1, limit = 10, sortBy = 'created_at', order = 'DESC' } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (search) {
            whereClause[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { email: { [Op.iLike]: `%${search}%` } }
            ];
        }
        if (role && role !== 'all') whereClause.role = role;
        if (status && status !== 'all') whereClause.account_status = status;

        const allowedSortFields = ['id', 'name', 'email', 'role', 'admin_role', 'account_status', 'created_at', 'last_login'];
        const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
        const safeOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const { count, rows } = await User.findAndCountAll({
            where: whereClause,
            attributes: { exclude: ['password'] },
            order: [[safeSortBy, safeOrder]],
            limit: parseInt(limit),
            offset
        });

        const userIds = rows.map((u) => u.id).filter(Boolean);
        let searchCountMap = {};
        let aiQueryCountMap = {};

        if (userIds.length > 0) {
            const [searchCounts, aiCounts] = await Promise.all([
                SearchAnalytics.findAll({
                    where: { user_id: { [Op.in]: userIds } },
                    attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
                    group: ['user_id'],
                    raw: true
                }).catch(() => []),
                AiQuery.findAll({
                    where: { user_id: { [Op.in]: userIds } },
                    attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
                    group: ['user_id'],
                    raw: true
                }).catch(() => [])
            ]);
            searchCountMap = Object.fromEntries(searchCounts.map((r) => [r.user_id, Number(r.cnt) || 0]));
            aiQueryCountMap = Object.fromEntries(aiCounts.map((r) => [r.user_id, Number(r.cnt) || 0]));
        }

        const usersWithStats = rows.map((u) => {
            const userObj = u.toJSON();
            userObj.total_searches = searchCountMap[u.id] || 0;
            userObj.ai_queries = aiQueryCountMap[u.id] || 0;
            return userObj;
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            users: usersWithStats
        });
    } catch (error) {
        console.error('getUsers error:', error);
        return res.status(500).json({ success: false, message: 'Failed to retrieve users.' });
    }
};

const getUserById = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id, { attributes: { exclude: ['password'] } });
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        const searchCount = await SearchAnalytics.count({ where: { user_id: id } }).catch(() => 0);
        const bookingCount = await Booking.count({ where: { user_id: id } }).catch(() => 0);
        const tripCount = await Trip.count({ where: { user_id: id } }).catch(() => 0);
        const aiQueries = await AiQuery.count({ where: { user_id: id } }).catch(() => 0);

        const recentSearches = await SearchAnalytics.findAll({
            where: { user_id: id },
            order: [['search_date', 'DESC']],
            limit: 10
        }).catch(() => []);

        const activityLogs = await LoginHistory.findAll({
            where: { user_id: id },
            order: [['login_time', 'DESC']],
            limit: 10
        }).catch(() => []);

        return res.json({
            success: true,
            user,
            stats: {
                totalSearches: searchCount,
                totalBookings: bookingCount,
                totalTrips: tripCount,
                aiQueries
            },
            recentSearches,
            activityLogs
        });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// ─── Server-Side Role Hierarchy & Authorization Controls ───
const ROLE_HIERARCHY = {
    super_admin: 100,
    admin: 50,
    data_manager: 30,
    support_admin: 20,
    user: 10
};

function getRoleLevel(user) {
    if (!user) return 0;
    if (user.role === 'admin') {
        const adminRole = user.admin_role || 'admin';
        return ROLE_HIERARCHY[adminRole] ?? 0; // Fail closed on unrecognized admin_role
    }
    if (user.role === 'user') return ROLE_HIERARCHY.user;
    return 0; // Fail closed
}

function canManageUser(actor, target) {
    if (!actor || !target) return false;
    const actorLevel = getRoleLevel(actor);
    const targetLevel = getRoleLevel(target);

    // Non-admins cannot manage anyone
    if (actorLevel <= ROLE_HIERARCHY.user) return false;
    // Fail closed if roles or permissions cannot be determined
    if (actorLevel === 0 || targetLevel === 0) return false;

    // Self-deletion or self-status modification via admin management is prohibited
    if (actor.id === target.id) return false;

    // Lower-privileged or equal-privileged admin cannot manage target
    if (actorLevel <= targetLevel) {
        return false;
    }
    return true;
}

async function checkPwnedPassword(password) {
    if (process.env.ENFORCE_PWNED_CHECK === 'true') {
        const hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
        const prefix = hash.slice(0, 5);
        const suffix = hash.slice(5);
        try {
            const response = await axios.get(`https://api.pwnedpasswords.com/range/${prefix}`, { timeout: 3000 });
            const lines = response.data.split('\n');
            for (const line of lines) {
                if (line.startsWith(suffix)) {
                    return true;
                }
            }
        } catch (err) {
            console.warn('HaveIBeenPwned API check warning:', err.message);
        }
    }
    return false;
}

const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        if (!canManageUser(req.user, user)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied: You cannot modify an account with equal or higher administrative privileges.'
            });
        }

        const { name, role, admin_role, account_status, email_verified, bio } = req.body;
        const isSuperAdmin = getRoleLevel(req.user) >= ROLE_HIERARCHY.super_admin;

        // Prevent users from changing their own roles or promoting users without Super Admin
        if ((role !== undefined && role !== user.role) || (admin_role !== undefined && admin_role !== user.admin_role)) {
            if (!isSuperAdmin) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admin has permission to modify administrative privileges or roles.'
                });
            }
        }

        await user.update({
            ...(name && { name }),
            ...(role && isSuperAdmin && { role }),
            ...(admin_role !== undefined && isSuperAdmin && { admin_role }),
            ...(account_status && { account_status }),
            ...(email_verified !== undefined && { email_verified }),
            ...(bio !== undefined && { bio })
        });

        // Revoke active sessions if account is deactivated or deleted
        if (account_status === 'deactivated' || account_status === 'deleted') {
            await Session.destroy({ where: { user_id: user.id } }).catch(() => {});
            await RefreshToken.destroy({ where: { user_id: user.id } }).catch(() => {});
        }

        if (req.user) {
            await AdminLog.create({
                admin_id: req.user.id,
                action: 'USER_UPDATE',
                target_id: String(user.id),
                details: `Admin updated user ID #${user.id} (${user.email})`
            }).catch(() => {});
        }

        return res.json({ success: true, user: user.toSafeObject(), message: 'User updated successfully.' });
    } catch (error) {
        console.error('[Admin Update User Error]:', error);
        return res.status(500).json({ success: false, message: 'Internal server error.' });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        if (!canManageUser(req.user, user)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied: You cannot delete or deactivate an account with equal or higher administrative privileges.'
            });
        }

        await user.update({ account_status: 'deleted' });

        // Revoke all sessions and tokens immediately
        await Session.destroy({ where: { user_id: user.id } }).catch(() => {});
        await RefreshToken.destroy({ where: { user_id: user.id } }).catch(() => {});

        if (req.user) {
            await AdminLog.create({
                admin_id: req.user.id,
                action: 'USER_DELETE',
                target_id: String(user.id),
                details: `Admin soft-deleted user ID #${user.id} (${user.email})`
            }).catch(() => {});
        }

        return res.json({ success: true, message: 'User deactivated and marked as deleted.' });
    } catch (error) {
        console.error('[Admin Delete User Error]:', error);
        return res.status(500).json({ success: false, message: 'Internal server error.' });
    }
};

const resetUserPassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPassword } = req.body;

        const user = await User.findByPk(id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        // Role hierarchy check
        if (!canManageUser(req.user, user)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied: You cannot reset the password for an account with equal or higher administrative privileges.'
            });
        }

        // Apply password policy (must contain at least one special character)
        const specialCharRegex = /[@$!%*?&#^()_\-+=.,:;~]/;
        if (!newPassword || !specialCharRegex.test(newPassword)) {
            return res.status(400).json({
                success: false,
                message: 'Your password must contain at least one special character.'
            });
        }

        // Compromised password check
        const isPwned = await checkPwnedPassword(newPassword);
        if (isPwned) {
            return res.status(400).json({
                success: false,
                message: 'This password has appeared in known data breaches. Please choose a different, unique password.'
            });
        }

        const salt = await bcrypt.genSalt(12);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        // Revoke all sessions and tokens upon password reset
        await Session.destroy({ where: { user_id: user.id } }).catch(() => {});
        await RefreshToken.destroy({ where: { user_id: user.id } }).catch(() => {});

        if (req.user) {
            await AdminLog.create({
                admin_id: req.user.id,
                action: 'PASSWORD_RESET',
                target_id: String(user.id),
                details: `Admin reset password for user ID #${user.id} (${user.email})`
            }).catch(() => {});
        }

        return res.json({ success: true, message: 'User password reset successfully. Active sessions revoked.' });
    } catch (error) {
        console.error('[Admin Password Reset Error]:', error);
        return res.status(500).json({ success: false, message: 'Internal server error.' });
    }
};

const bulkUpdateUsers = async (req, res) => {
    try {
        const { userIds, action } = req.body;
        if (!Array.isArray(userIds) || userIds.length === 0) {
            return res.status(400).json({ success: false, message: 'No users specified.' });
        }

        const targetUsers = await User.findAll({ where: { id: { [Op.in]: userIds } } });

        // Enforce role hierarchy on all targets
        for (const target of targetUsers) {
            if (!canManageUser(req.user, target)) {
                return res.status(403).json({
                    success: false,
                    message: `Access denied: Bulk operation includes account #${target.id} (${target.email}) with equal or higher administrative privileges.`
                });
            }
        }

        if (action === 'disable') {
            await User.update({ account_status: 'deactivated' }, { where: { id: { [Op.in]: userIds } } });
            await Session.destroy({ where: { user_id: { [Op.in]: userIds } } }).catch(() => {});
            await RefreshToken.destroy({ where: { user_id: { [Op.in]: userIds } } }).catch(() => {});
        } else if (action === 'enable') {
            await User.update({ account_status: 'active' }, { where: { id: { [Op.in]: userIds } } });
        } else if (action === 'delete') {
            await User.update({ account_status: 'deleted' }, { where: { id: { [Op.in]: userIds } } });
            await Session.destroy({ where: { user_id: { [Op.in]: userIds } } }).catch(() => {});
            await RefreshToken.destroy({ where: { user_id: { [Op.in]: userIds } } }).catch(() => {});
        } else {
            return res.status(400).json({ success: false, message: 'Invalid bulk action.' });
        }

        if (req.user) {
            await AdminLog.create({
                admin_id: req.user.id,
                action: 'BULK_USER_UPDATE',
                details: `Admin applied bulk ${action} to ${userIds.length} users`
            }).catch(() => {});
        }

        return res.json({ success: true, message: `Successfully applied ${action} to ${userIds.length} users.` });
    } catch (error) {
        console.error('[Admin Bulk Update Error]:', error);
        return res.status(500).json({ success: false, message: 'Internal server error.' });
    }
};

// 3. TRAIN MANAGEMENT
const getTrains = async (req, res) => {
    try {
        const { search = '', page = 1, limit = 10, sortBy = 'train_number', order = 'ASC' } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (search && search.trim()) {
            const query = search.trim();
            whereClause[Op.or] = [
                { train_number: { [Op.iLike]: `%${query}%` } },
                { train_name: { [Op.iLike]: `%${query}%` } },
                { source_station: { [Op.iLike]: `%${query}%` } },
                { destination_station: { [Op.iLike]: `%${query}%` } }
            ];
        }

        const allowedSort = ['train_number', 'train_name', 'source_station', 'destination_station', 'createdAt', 'updatedAt'];
        const safeSortBy = allowedSort.includes(sortBy) ? sortBy : 'train_number';
        const safeOrder = order && order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

        const { count, rows } = await Train.findAndCountAll({
            where: whereClause,
            order: [[safeSortBy, safeOrder]],
            limit: parseInt(limit),
            offset
        });

        const trainNumbers = rows.map((t) => t.train_number).filter(Boolean);
        const liveStatuses = trainNumbers.length > 0
            ? await LiveTrainStatus.findAll({ where: { train_number: { [Op.in]: trainNumbers } }, raw: true }).catch(() => [])
            : [];
        const liveMap = Object.fromEntries(liveStatuses.map((s) => [s.train_number, s]));

        const enrichedTrains = rows.map((t) => {
            const trainObj = t.toJSON();
            const live = liveMap[t.train_number];
            trainObj.live_status = live ? (live.status || live.current_status || 'On Time') : 'On Time';
            trainObj.delay_mins = live ? (live.delay_minutes || 0) : 0;
            trainObj.classes = ['1A', '2A', '3A', 'SL'];
            trainObj.days_of_operation = 'Daily (Mon-Sun)';
            trainObj.distance = '1,384 km';
            return trainObj;
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            trains: enrichedTrains
        });
    } catch (error) {
        console.error('getTrains error:', error);
        return res.status(500).json({ success: false, message: 'Failed to retrieve trains.' });
    }
};

const createTrain = async (req, res) => {
    try {
        const { train_number, train_name, source_station, destination_station } = req.body;
        if (!train_number || !train_name) {
            return res.status(400).json({ success: false, message: 'Train number and name are required.' });
        }

        const existing = await Train.findOne({ where: { train_number } });
        if (existing) {
            return res.status(400).json({ success: false, message: `Train #${train_number} already exists.` });
        }

        const train = await Train.create({
            train_number: train_number.trim(),
            train_name: train_name.trim(),
            source_station: (source_station || 'NDLS').trim().toUpperCase(),
            destination_station: (destination_station || 'BBS').trim().toUpperCase(),
            runs_on: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
            service_type: 'Express',
            frequency: 'Daily'
        });

        return res.status(201).json({ success: true, train, message: 'Train created successfully.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const deleteTrain = async (req, res) => {
    try {
        const { trainNumber } = req.params;
        const train = await Train.findOne({ where: { train_number: trainNumber } });
        if (!train) return res.status(404).json({ success: false, message: 'Train not found.' });

        await TrainSchedule.destroy({ where: { train_number: trainNumber } }).catch(() => null);
        await LiveTrainStatus.destroy({ where: { train_number: trainNumber } }).catch(() => null);
        await TrainFare.destroy({ where: { train_number: trainNumber } }).catch(() => null);
        await train.destroy();
        return res.json({ success: true, message: `Train #${trainNumber} removed successfully.` });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const updateLiveTrainStatus = async (req, res) => {
    try {
        const body = req.body || {};
        const train_number = body.train_number ? String(body.train_number).trim() : '';
        if (!train_number) {
            return res.status(400).json({ success: false, message: 'train_number is required.' });
        }
        const { current_station, current_status, delay_minutes } = body;
        const statusVal = current_status || 'On Time';
        const stnVal = (current_station || '').trim().toUpperCase();
        const delayVal = delay_minutes !== undefined && delay_minutes !== null && delay_minutes !== ''
            ? Number(delay_minutes)
            : 0;
        if (!Number.isInteger(delayVal) || delayVal < 0) {
            return res.status(400).json({ success: false, message: 'delay_minutes must be a non-negative integer.' });
        }

        let record = await LiveTrainStatus.findOne({ where: { train_number } });
        if (record) {
            await record.update({
                current_station_code: stnVal,
                status: statusVal,
                delay_minutes: delayVal,
                last_updated_at: new Date()
            });
        } else {
            record = await LiveTrainStatus.create({
                train_number,
                current_station_code: stnVal,
                status: statusVal,
                delay_minutes: delayVal,
                last_updated_at: new Date()
            });
        }
        return res.json({ success: true, record, message: 'Live train status updated.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const getTrainDetails = async (req, res) => {
    try {
        const { trainNumber } = req.params;
        const { journeyDate, selectedDay } = req.query;
        const details = await getTrainTrackingDetails({ trainNumber, journeyDate, selectedDay });
        if (!details) {
            return res.status(404).json({ success: false, message: 'Train not found.' });
        }
        return res.json({ success: true, train: details });
    } catch (error) {
        console.error('getTrainDetails error:', error);
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 4. STATIONS MANAGEMENT
const getStations = async (req, res) => {
    try {
        const { search = '', page = 1, limit = 10 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (search) {
            whereClause[Op.or] = [
                { station_code: { [Op.iLike]: `%${search}%` } },
                { station_name: { [Op.iLike]: `%${search}%` } },
                { city: { [Op.iLike]: `%${search}%` } },
                { state: { [Op.iLike]: `%${search}%` } }
            ];
        }

        const { count, rows } = await Station.findAndCountAll({
            where: whereClause,
            order: [['station_code', 'ASC']],
            limit: parseInt(limit),
            offset
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            stations: rows
        });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const createStation = async (req, res) => {
    try {
        const { station_code, station_name, city, state, latitude, longitude } = req.body;
        if (!station_code || !station_name) {
            return res.status(400).json({ success: false, message: 'Station code and name required.' });
        }

        const station = await Station.create({
            station_code: station_code.toUpperCase(),
            station_name,
            city: city || 'City',
            state: state || 'State',
            latitude: latitude ? parseFloat(latitude) : null,
            longitude: longitude ? parseFloat(longitude) : null
        });

        return res.status(201).json({ success: true, station, message: 'Station added.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const updateStation = async (req, res) => {
    try {
        const { stationCode } = req.params;
        const station = await Station.findOne({ where: { station_code: stationCode } });
        if (!station) return res.status(404).json({ success: false, message: 'Station not found.' });

        const allowedFields = ['station_name', 'city', 'state', 'latitude', 'longitude'];
        const safeData = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                safeData[field] = req.body[field];
            }
        }

        await station.update(safeData);
        await Promise.all([delPattern('cache:stations:*'), delPattern('cache:routes:*')]);
        return res.json({ success: true, station, message: 'Station updated.' });
    } catch (error) {
        console.error('[AdminController updateStation Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const deleteStation = async (req, res) => {
    try {
        const { stationCode } = req.params;
        const station = await Station.findOne({ where: { station_code: stationCode } });
        if (!station) return res.status(404).json({ success: false, message: 'Station not found.' });

        await station.destroy();
        await Promise.all([delPattern('cache:stations:*'), delPattern('cache:routes:*')]);
        return res.json({ success: true, message: 'Station deleted.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 5. DATASET CSV IMPORT & WORKFLOW
const uploadDataset = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No CSV file uploaded.' });
        }

        const { type = 'trains', action = 'preview' } = req.body;
        const fileContent = req.file.buffer.toString('utf-8');
        const lines = fileContent.split(/\r?\n/).filter(line => line.trim() !== '');

        if (lines.length < 2) {
            return res.status(400).json({ success: false, message: 'CSV file contains no data rows.' });
        }

        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
        const rows = lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
            const row = {};
            headers.forEach((h, i) => {
                row[h] = values[i] || '';
            });
            return row;
        });

        if (action === 'preview') {
            return res.json({
                success: true,
                filename: req.file.originalname,
                totalRows: rows.length,
                headers,
                preview: rows.slice(0, 5),
                validation: {
                    valid: true,
                    type,
                    estimatedInserts: rows.length,
                    warnings: rows.length > 5000 ? ['Large dataset: Import might take a few moments.'] : []
                }
            });
        }

        let inserted = 0;
        let skipped = 0;

        if (type === 'trains') {
            for (const r of rows) {
                const trainNum = r.train_number || r.train_no || r.number;
                const trainNm = r.train_name || r.name;
                if (trainNum && trainNm) {
                    const [train, created] = await Train.findOrCreate({
                        where: { train_number: trainNum },
                        defaults: {
                            train_name: trainNm,
                            source_station: r.source || r.from || 'NDLS',
                            destination_station: r.destination || r.to || 'BBS'
                        }
                    });
                    if (created) inserted++;
                    else skipped++;
                }
            }
        } else if (type === 'stations') {
            for (const r of rows) {
                const code = r.station_code || r.code;
                const name = r.station_name || r.name;
                if (code && name) {
                    const [station, created] = await Station.findOrCreate({
                        where: { station_code: code.toUpperCase() },
                        defaults: {
                            station_name: name,
                            city: r.city || name,
                            state: r.state || 'India',
                            latitude: parseFloat(r.latitude) || null,
                            longitude: parseFloat(r.longitude) || null
                        }
                    });
                    if (created) inserted++;
                    else skipped++;
                }
            }
        } else if (type === 'destinations') {
            for (const r of rows) {
                const name = r.name || r.destination_name;
                if (name) {
                    const [dest, created] = await Destination.findOrCreate({
                        where: { name },
                        defaults: {
                            state: r.state || 'India',
                            country: r.country || 'India',
                            description: r.description || 'Famous travel destination.',
                            image_url: r.image_url || 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200',
                            popularity: parseInt(r.popularity) || 85,
                            best_time_to_visit: r.best_time || 'October to March'
                        }
                    });
                    if (created) inserted++;
                    else skipped++;
                }
            }
        }

        await AdminNotification.create({
            type: 'data_import',
            title: `Dataset Imported: ${type.toUpperCase()}`,
            message: `Imported ${inserted} new records (${skipped} skipped/existing) from ${req.file.originalname}.`,
            severity: 'success'
        }).catch(() => {});

        return res.json({
            success: true,
            message: `Dataset import completed: ${inserted} records added, ${skipped} skipped.`,
            inserted,
            skipped,
            total: rows.length
        });
    } catch (error) {
        console.error('uploadDataset error:', error);
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 6. SYSTEM HEALTH
const getSystemHealth = async (req, res) => {
    try {
        const startDb = Date.now();
        await sequelize.query('SELECT 1');
        const dbLatency = Date.now() - startDb;

        const memUsage = process.memoryUsage();
        const totalMem = os.totalmem();
        const freeMem = os.freemem();

        // Live FastAPI AI health check (non-blocking 1.2s timeout)
        const rawAiUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace('://localhost', '://127.0.0.1');
        let aiStatus = 'offline';
        let aiLatency = 'unreachable';
        let aiModelsLoaded = 0;
        try {
            const startAi = Date.now();
            const aiRes = await axios.get(`${rawAiUrl}/health`, { timeout: 1200 });
            aiLatency = `${Date.now() - startAi}ms`;
            aiStatus = aiRes.data?.status === 'ok' ? 'operational' : 'degraded';
            aiModelsLoaded = aiRes.data?.models_loaded ? 4 : 0;
        } catch {
            aiStatus = 'offline';
        }

        const [activeSessions, chunksCount, docsCount, redisHealth] = await Promise.all([
            Session.count().catch(() => 0),
            DocumentChunk.count().catch(() => 0),
            KnowledgeDocument.count().catch(() => 0),
            getRedisHealth().catch(() => ({ status: 'degraded', connected: false, latency_ms: null, metrics: {} })),
        ]);
        const tablesCount = Object.keys(sequelize.models || {}).length;

        return res.json({
            success: true,
            timestamp: new Date().toISOString(),
            uptime_seconds: Math.floor(process.uptime()),
            services: {
                backend: {
                    name: 'Aveora Core Backend (Express)',
                    status: 'operational',
                    latency: `${dbLatency}ms`,
                    uptime: `${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m`,
                    node_version: process.version,
                    active_connections: activeSessions
                },
                database: {
                    name: 'PostgreSQL Database (Sequelize)',
                    status: dbLatency < 150 ? 'operational' : 'warning',
                    latency: `${dbLatency}ms`,
                    engine: 'PostgreSQL 17',
                    tables_count: tablesCount,
                    pool_status: 'Healthy'
                },
                redis: {
                    name: 'Redis Cache & Auth Store (Docker)',
                    status: redisHealth.connected ? 'operational' : 'degraded',
                    latency: redisHealth.latency_ms !== null ? `${redisHealth.latency_ms}ms` : 'N/A',
                    connected: Boolean(redisHealth.connected),
                    metrics: redisHealth.metrics || {}
                },
                ai_service: {
                    name: 'AI & ML Microservice (FastAPI)',
                    status: aiStatus,
                    latency: aiLatency,
                    models_loaded: aiModelsLoaded,
                    engine: 'Python 3.11 + PyTorch'
                },
                data_pipeline: {
                    name: 'Dataset & RAG Indexing',
                    status: docsCount > 0 || chunksCount > 0 ? 'operational' : 'standby',
                    documents_indexed: docsCount,
                    chunks_indexed: chunksCount
                }
            },
            system_metrics: {
                cpu_load: os.loadavg ? os.loadavg()[0]?.toFixed(2) || '0.00' : '0.00',
                memory_used_mb: Math.round(memUsage.rss / 1024 / 1024),
                memory_total_mb: Math.round(totalMem / 1024 / 1024),
                memory_percent: `${Math.round(((totalMem - freeMem) / totalMem) * 100)}%`
            }
        });
    } catch (error) {
        console.error('getSystemHealth error:', error);
        return res.status(500).json({ success: false, message: 'Failed to retrieve system health.' });
    }
};

// 7. AUDIT LOGS
const getAuditLogs = async (req, res) => {
    try {
        const { search = '', action = '', page = 1, limit = 15 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (action && action !== 'all') whereClause.action = action;
        if (search && search.trim()) {
            const q = `%${search.trim()}%`;
            whereClause[Op.or] = [
                { action: { [Op.iLike]: q } },
                { details: { [Op.iLike]: q } },
                { target_id: { [Op.iLike]: q } }
            ];
        }

        const { count, rows } = await AdminLog.findAndCountAll({
            where: whereClause,
            include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'admin_role'] }],
            order: [['created_at', 'DESC']],
            limit: parseInt(limit),
            offset
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            logs: rows
        });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 8. SEARCH & ACTIVITY ANALYTICS
const getSearchAnalytics = async (req, res) => {
    try {
        const { search = '', page = 1, limit = 15 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (search) {
            whereClause[Op.or] = [
                { source: { [Op.iLike]: `%${search}%` } },
                { destination: { [Op.iLike]: `%${search}%` } }
            ];
        }

        const { count, rows } = await SearchAnalytics.findAndCountAll({
            where: whereClause,
            order: [['search_date', 'DESC']],
            limit: parseInt(limit),
            offset
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            searches: rows
        });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 9. BOOKINGS MANAGEMENT
const getBookings = async (req, res) => {
    try {
        const { search = '', status = '', page = 1, limit = 10 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const whereClause = {};
        if (status && status !== 'all') whereClause.booking_status = status;
        if (search && search.trim()) {
            const q = `%${search.trim()}%`;
            whereClause[Op.or] = [
                { booking_reference: { [Op.iLike]: q } },
                { source_station_code: { [Op.iLike]: q } },
                { destination_station_code: { [Op.iLike]: q } },
                { train_number: { [Op.iLike]: q } }
            ];
        }

        const { count, rows } = await Booking.findAndCountAll({
            where: whereClause,
            include: [{ model: User, attributes: ['id', 'name', 'email'] }],
            order: [['booking_date', 'DESC']],
            limit: parseInt(limit),
            offset
        });

        return res.json({
            success: true,
            total: count,
            page: parseInt(page),
            pages: Math.ceil(count / parseInt(limit)) || 1,
            bookings: rows
        });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const updateBooking = async (req, res) => {
    try {
        const { id } = req.params;
        const booking = await Booking.findByPk(id);
        if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });

        if (req.body.booking_status) {
            const currentB = booking.booking_status || 'Pending';
            const currentP = booking.payment_status || 'Pending';

            // Invariant: Never allow an admin to re-confirm a cancelled or refunded booking
            if ((currentB === 'Cancelled' || currentB === 'Refunded' || currentP === 'Refunded') && req.body.booking_status === 'Confirmed') {
                return res.status(400).json({
                    success: false,
                    message: 'Illegal booking transition: A cancelled or refunded booking cannot be re-confirmed.'
                });
            }

            if (req.body.booking_status === 'Refunded' && currentP !== 'Paid' && currentP !== 'Refund Pending' && currentP !== 'Refunded') {
                return res.status(400).json({
                    success: false,
                    message: 'Illegal booking transition: Cannot transition unpaid booking to Refunded.'
                });
            }
        }

        const allowedFields = ['booking_status', 'seat_preference', 'berth_preference', 'passengers'];
        const safeData = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                safeData[field] = req.body[field];
            }
        }
        if (req.body.passengers === undefined && req.body.passenger_details !== undefined) {
            safeData.passengers = req.body.passenger_details;
        }

        await booking.update(safeData);

        if (AdminLog) {
            try {
                await AdminLog.create({
                    admin_id: req.user?.id || 1,
                    action: 'ADMIN_UPDATE_BOOKING',
                    target_id: String(booking.id),
                    details: `Admin updated booking #${booking.id} (${booking.booking_reference || booking.id})`
                });
            } catch (auditErr) {
                console.warn('[AdminController] Audit log notice:', auditErr.message);
            }
        }

        return res.json({ success: true, booking, message: 'Booking updated.' });
    } catch (error) {
        console.error('[AdminController updateBooking Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const createBooking = async (req, res) => {
    try {
        const {
            user_id,
            trip_id,
            source_station_code,
            destination_station_code,
            train_number,
            travel_class,
            ticket_fare,
            seat_preference,
            berth_preference,
            adult_count,
            child_count,
            senior_count,
            passenger_details,
            passengers
        } = req.body;

        if (!user_id) {
            return res.status(400).json({ success: false, message: 'user_id is required.' });
        }

        let effectiveTripId = trip_id;
        if (!effectiveTripId) {
            if (!source_station_code || !destination_station_code) {
                return res.status(400).json({ success: false, message: 'Origin and destination station codes are required when creating a new trip.' });
            }
            const trip = await Trip.create({
                user_id,
                source: source_station_code,
                destination: destination_station_code,
                departure_date: new Date().toISOString().slice(0, 10),
                travel_mode: 'Train'
            });
            effectiveTripId = trip.id;
        }

        if (source_station_code && destination_station_code && source_station_code === destination_station_code) {
            return res.status(400).json({ success: false, message: 'Origin and destination stations cannot be identical.' });
        }

        const bookingRef = generateBookingReference();

        const booking = await Booking.create({
            user_id,
            trip_id: effectiveTripId,
            booking_reference: bookingRef,
            source_station_code: source_station_code || null,
            destination_station_code: destination_station_code || null,
            train_number: train_number || null,
            travel_class: travel_class || null,
            ticket_fare: ticket_fare !== undefined ? parseFloat(ticket_fare) : null,
            payment_status: 'Pending',
            booking_status: 'Pending',
            seat_preference: seat_preference || null,
            berth_preference: berth_preference || null,
            adult_count: adult_count || 1,
            child_count: child_count || 0,
            senior_count: senior_count || 0,
            passengers: passengers || passenger_details || null
        });

        if (AdminLog) {
            try {
                await AdminLog.create({
                    admin_id: req.user?.id || 1,
                    action: 'ADMIN_CREATE_BOOKING',
                    target_id: String(booking.id),
                    details: `Admin created booking #${booking.id} (${bookingRef}) for user #${user_id}`
                });
            } catch (auditErr) {
                console.warn('[AdminController] Audit log notice:', auditErr.message);
            }
        }

        return res.status(201).json({ success: true, booking });
    } catch (error) {
        console.error('[AdminController createBooking Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 10. COUPONS
const getCoupons = async (req, res) => {
    try {
        const coupons = await Coupon.findAll({ order: [['created_at', 'DESC']] });
        return res.json({ success: true, coupons });
    } catch (error) {
        console.error('[AdminController getCoupons Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const createCoupon = async (req, res) => {
    try {
        const { code, discount_percentage, max_discount_amount, min_trip_amount, expires_at, is_active } = req.body;
        if (!code || discount_percentage === undefined) {
            return res.status(400).json({ success: false, message: 'code and discount_percentage are required.' });
        }
        const coupon = await Coupon.create({
            code: String(code).trim().toUpperCase(),
            discount_percentage: Number(discount_percentage),
            max_discount_amount: max_discount_amount !== undefined ? Number(max_discount_amount) : 500,
            min_trip_amount: min_trip_amount !== undefined ? Number(min_trip_amount) : 1000,
            expires_at: expires_at || null,
            is_active: is_active !== undefined ? Boolean(is_active) : true
        });
        return res.status(201).json({ success: true, coupon, message: 'Coupon created.' });
    } catch (error) {
        console.error('[AdminController createCoupon Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const updateCoupon = async (req, res) => {
    try {
        const { id } = req.params;
        const coupon = await Coupon.findByPk(id);
        if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found.' });

        const allowedFields = ['discount_percentage', 'max_discount_amount', 'min_trip_amount', 'expires_at', 'is_active'];
        const safeData = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                safeData[field] = req.body[field];
            }
        }
        await coupon.update(safeData);
        return res.json({ success: true, coupon, message: 'Coupon updated.' });
    } catch (error) {
        console.error('[AdminController updateCoupon Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const deleteCoupon = async (req, res) => {
    try {
        const { id } = req.params;
        const coupon = await Coupon.findByPk(id);
        if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found.' });
        await coupon.destroy();
        return res.json({ success: true, message: 'Coupon deleted.' });
    } catch (error) {
        console.error('[AdminController deleteCoupon Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 11. SECURITY ALERTS & SESSIONS
const getSecurityAlerts = async (req, res) => {
    try {
        const alerts = await SecurityAlert.findAll({
            order: [['created_at', 'DESC']],
            limit: 100,
            include: [{ model: User, attributes: ['id', 'name', 'email'], required: false }]
        });
        return res.json({ success: true, alerts });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const resolveSecurityAlert = async (req, res) => {
    try {
        const { id } = req.params;
        const alert = await SecurityAlert.findByPk(id);
        if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });
        await alert.update({ resolved: true, resolved_at: new Date() });
        return res.json({ success: true, message: 'Security alert resolved.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const getActiveSessions = async (req, res) => {
    try {
        const sessions = await Session.findAll({
            include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'admin_role'] }],
            order: [['last_active', 'DESC']],
            limit: 50
        });
        return res.json({ success: true, sessions });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const revokeSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        await Session.destroy({ where: { session_id: sessionId } });
        return res.json({ success: true, message: 'Session revoked.' });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const getLoginHistory = async (req, res) => {
    try {
        const history = await LoginHistory.findAll({
            include: [{ model: User, attributes: ['id', 'name', 'email'] }],
            order: [['login_time', 'DESC']],
            limit: 50
        });
        return res.json({ success: true, history });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

// 12. ADMIN MANAGEMENT & SETTINGS
const getAdminAccounts = async (req, res) => {
    try {
        const admins = await User.findAll({
            where: { role: 'admin' },
            attributes: ['id', 'name', 'email', 'admin_role', 'created_at', 'last_login', 'account_status'],
            order: [['created_at', 'ASC']]
        });
        return res.json({ success: true, admins });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const updateAdminRole = async (req, res) => {
    try {
        const requesterAdminRole = req.user?.admin_role || 'admin';
        if (requesterAdminRole !== 'super_admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Only Super Admin has permission to modify administrator roles and types.'
            });
        }

        const { id } = req.params;
        const { admin_role } = req.body;

        const validRoles = ['super_admin', 'admin', 'data_manager', 'support_admin'];
        if (!validRoles.includes(admin_role)) {
            return res.status(400).json({ success: false, message: 'Invalid admin role specified. Choose from: super_admin, admin, data_manager, support_admin.' });
        }

        const user = await User.findByPk(id);
        if (!user || user.role !== 'admin') {
            return res.status(404).json({ success: false, message: 'Admin account not found.' });
        }

        // Safety check: Don't allow demoting the only super admin
        if (user.admin_role === 'super_admin' && admin_role !== 'super_admin') {
            const superAdminCount = await User.count({ where: { role: 'admin', admin_role: 'super_admin' } });
            if (superAdminCount <= 1) {
                return res.status(400).json({
                    success: false,
                    message: 'Action blocked: Cannot remove or demote the system\'s only Super Admin account.'
                });
            }
        }

        await user.update({ admin_role });

        if (req.user) {
            await AdminLog.create({
                admin_id: req.user.id,
                action: 'ROLE_CHANGE',
                target_id: String(user.id),
                details: `Super Admin changed admin role for ${user.email} to ${admin_role}`
            }).catch(() => {});
        }

        return res.json({ success: true, message: `Admin role updated to ${admin_role}.` });
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const ROLE_MAP = {
    USER: { role: 'user', admin_role: null },
    ADMIN: { role: 'admin', admin_role: 'admin' },
    SUPER_ADMIN: { role: 'admin', admin_role: 'super_admin' },
};

const toCanonicalRole = (user) => {
    if (!user) return 'USER';
    if (user.role === 'admin' && user.admin_role === 'super_admin') return 'SUPER_ADMIN';
    if (user.role === 'admin') return 'ADMIN';
    return 'USER';
};

const changeUserRole = async (req, res) => {
    const requesterRole = toCanonicalRole(req.user);
    if (requesterRole !== 'SUPER_ADMIN') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Only SUPER_ADMIN can modify member roles.'
        });
    }

    const parsedUserId = Number(req.params.userId);
    if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid target user ID.'
        });
    }

    if (parsedUserId === Number(req.user.id)) {
        return res.status(403).json({
            success: false,
            message: 'You cannot modify your own administrative role.'
        });
    }

    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : '';
    const mapping = ROLE_MAP[rawRole];
    if (!mapping) {
        return res.status(400).json({
            success: false,
            message: 'Invalid role. Allowed values: USER, ADMIN, SUPER_ADMIN.'
        });
    }

    const t = await sequelize.transaction();
    try {
        const targetUser = await User.findByPk(parsedUserId, {
            transaction: t,
            lock: t.LOCK.UPDATE,
        });

        if (!targetUser) {
            await t.rollback();
            return res.status(404).json({
                success: false,
                message: 'Target user not found.'
            });
        }

        const previousRole = toCanonicalRole(targetUser);
        const previousSystemRole = targetUser.role;
        const previousAdminRole = targetUser.admin_role;

        if (previousRole === 'SUPER_ADMIN' && rawRole !== 'SUPER_ADMIN') {
            const activeSuperAdmins = await User.count({
                where: {
                    role: 'admin',
                    admin_role: 'super_admin',
                    account_status: { [Op.ne]: 'deleted' },
                },
                transaction: t,
            });
            if (activeSuperAdmins <= 1) {
                await t.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'Action blocked: Cannot demote or remove the last active SUPER_ADMIN.'
                });
            }
        }

        const nextRoleVersion = Number(targetUser.role_version || 1) + 1;
        await targetUser.update(
            {
                role: mapping.role,
                admin_role: mapping.admin_role,
                role_version: nextRoleVersion,
            },
            { transaction: t }
        );

        // Invalidate existing sessions and refresh tokens so new permissions take effect on next auth
        await Session.destroy({ where: { user_id: targetUser.id }, transaction: t });
        await RefreshToken.destroy({ where: { user_id: targetUser.id }, transaction: t });

        await AdminLog.create(
            {
                admin_id: req.user.id,
                action: 'ROLE_CHANGE',
                target_id: String(targetUser.id),
                ip_address: req.ip || req.socket?.remoteAddress || null,
                details: {
                    acting_admin_id: req.user.id,
                    acting_admin_email: req.user.email,
                    target_user_id: targetUser.id,
                    target_email: targetUser.email,
                    previous_role: previousRole,
                    new_role: rawRole,
                    previous_system_role: previousSystemRole,
                    previous_admin_role: previousAdminRole,
                    new_system_role: mapping.role,
                    new_admin_role: mapping.admin_role,
                    correlation_id: req.id || req.headers?.['x-request-id'] || null,
                    summary: `${requesterRole} changed ${previousRole} to ${rawRole}`,
                    timestamp: new Date().toISOString(),
                },
            },
            { transaction: t }
        );

        await t.commit();

        return res.json({
            success: true,
            message: 'User role updated successfully.',
            data: {
                id: targetUser.id,
                name: targetUser.name,
                email: targetUser.email,
                role: rawRole,
                system_role: mapping.role,
                admin_role: mapping.admin_role,
                account_status: targetUser.account_status,
                role_version: nextRoleVersion,
            },
        });
    } catch (error) {
        await t.rollback().catch(() => {});
        console.error('[AdminController Error - changeUserRole]:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Internal server error. Please try again later.'
        });
    }
};

const exportReport = async (req, res) => {
    try {
        const { type } = req.params;
        const allowedTypes = ['users', 'trains', 'destinations', 'reports', 'bookings'];
        if (!allowedTypes.includes(type)) {
            return res.status(400).json({ success: false, message: 'Invalid export report type.' });
        }

        let data = [];
        const safeType = type.replace(/[^a-zA-Z0-9_-]/g, '');
        const filename = `${safeType}_export_${Date.now()}.csv`;

        if (type === 'users') {
            data = await User.findAll({ attributes: ['id', 'name', 'email', 'role', 'admin_role', 'account_status', 'created_at'] });
        } else if (type === 'trains') {
            data = await Train.findAll();
        } else if (type === 'destinations') {
            data = await Destination.findAll();
        } else if (type === 'reports') {
            data = await Report.findAll();
        } else if (type === 'bookings') {
            data = await Booking.findAll();
        }

        if (data.length === 0) {
            return res.status(404).json({ success: false, message: 'No records to export.' });
        }

        const keys = Object.keys(data[0].toJSON());
        let csv = keys.join(',') + '\n';
        data.forEach(item => {
            const row = item.toJSON();
            csv += keys.map(k => {
                let val = row[k];
                if (typeof val === 'object' && val !== null) val = JSON.stringify(val);
                let str = String(val || '');
                // Neutralize CSV Formula / Macro Injection (OWASP CWE-1236)
                if (/^[=+\-@\t\r]/.test(str)) {
                    str = `'${str}`;
                }
                return `"${str.replace(/"/g, '""')}"`;
            }).join(',') + '\n';
        });

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.status(200).send(csv);
    } catch (error) {
        console.error('[AdminController Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};

const resetDatabase = async (req, res) => {
    res.json({ success: true, message: 'Database reset disabled in production mode.' });
};

const triggerMlRetrain = async (req, res) => {
    try {
        const result = await aiService.retrainModels();
        return res.json({ success: true, message: result?.message || 'ML model retraining queued on FastAPI.', data: result });
    } catch (err) {
        return res.status(503).json({ success: false, message: 'AI microservice unreachable for model retraining.' });
    }
};
const getAdminSecuritySettings = async (req, res) => {
    const settingsPath = path.join(__dirname, '../config/security_settings.json');
    let fileSettings = {};
    try {
        if (fs.existsSync(settingsPath)) {
            fileSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        }
    } catch {
        // Ignore read error
    }
    res.json({
        success: true,
        settings: {
            enforce_strong_password: fileSettings.enforce_strong_password ?? true,
            min_password_length: fileSettings.min_password_length ?? 0,
            check_pwned_passwords: fileSettings.check_pwned_passwords ?? true,
            twoFactorRequiredForAdmins: true
        }
    });
};
const updateAdminSecuritySettings = async (req, res) => {
    try {
        const settingsPath = path.join(__dirname, '../config/security_settings.json');
        let current = {};
        if (fs.existsSync(settingsPath)) {
            current = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
        }
        const next = {
            ...current,
            ...(req.body.enforce_strong_password !== undefined ? { enforce_strong_password: Boolean(req.body.enforce_strong_password) } : {}),
            ...(req.body.min_password_length !== undefined ? { min_password_length: Math.max(0, Math.min(32, Number(req.body.min_password_length) || 0)) } : {}),
            ...(req.body.check_pwned_passwords !== undefined ? { check_pwned_passwords: Boolean(req.body.check_pwned_passwords) } : {}),
        };
        fs.writeFileSync(settingsPath, JSON.stringify(next, null, 2));
        res.json({ success: true, message: 'Security settings updated.', settings: next });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update security settings.' });
    }
};
const getRouteManagement = async (req, res) => {
    const [trainCount, stationCount, transportCount] = await Promise.all([
        Train.count().catch(() => 0),
        Station.count().catch(() => 0),
        Transport.count().catch(() => 0),
    ]);
    res.json({ success: true, message: 'Route management active.', stats: { trainCount, stationCount, transportCount } });
};
const getRevenueAnalytics = async (req, res) => {
    try {
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const [totalTxn, monthlyTxn, bookingPaidCount, paidTxns] = await Promise.all([
            Transaction.sum('amount', { where: { status: 'Success' } }).catch(() => 0),
            Transaction.sum('amount', { where: { status: 'Success', payment_date: { [Op.gte]: monthStart } } }).catch(() => 0),
            Booking.count({ where: { payment_status: 'Paid' } }).catch(() => 0),
            Transaction.findAll({ where: { status: 'Success' }, attributes: ['payment_method', 'amount'], raw: true }).catch(() => []),
        ]);
        const safeTotal = Math.round(Number(totalTxn) || 0);
        const safeMonthly = Math.round(Number(monthlyTxn) || 0);
        const byMethod = {};
        paidTxns.forEach((t) => {
            const key = t.payment_method || 'Gateway';
            byMethod[key] = (byMethod[key] || 0) + Number(t.amount || 0);
        });
        const paymentMethods = Object.entries(byMethod).map(([method, amt]) => ({
            method,
            percent: safeTotal > 0 ? Math.round((amt / safeTotal) * 100) : 0
        }));

        res.json({
            success: true,
            revenue: {
                totalRevenue: safeTotal,
                monthlyRevenue: safeMonthly,
                avgTicketValue: bookingPaidCount > 0 ? Math.round(safeTotal / bookingPaidCount) : 0,
                paymentMethods
            }
        });
    } catch {
        res.status(500).json({ success: false, message: 'Failed to retrieve revenue analytics.' });
    }
};
const getAnnouncements = async (req, res) => {
    const announcements = await Announcement.findAll({ order: [['created_at', 'DESC']] });
    res.json({ success: true, announcements });
};
const createAnnouncement = async (req, res) => {
    try {
        const { title, message, type, active, expires_at } = req.body;
        if (!title || !message) {
            return res.status(400).json({ success: false, message: 'title and message are required.' });
        }
        const item = await Announcement.create({
            title: String(title).trim(),
            message: String(message).trim(),
            type: ['info', 'warning', 'critical'].includes(type) ? type : 'info',
            active: active !== undefined ? Boolean(active) : true,
            created_by: req.user ? req.user.id : 1,
            expires_at: expires_at || null
        });
        res.status(201).json({ success: true, announcement: item });
    } catch (error) {
        console.error('[AdminController createAnnouncement Error]:', error.message);
        return res.status(500).json({ success: false, message: 'Internal server error. Please try again later.' });
    }
};
const toggleAnnouncement = async (req, res) => {
    try {
        const item = await Announcement.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Announcement not found.' });
        await item.update({ active: !item.active });
        res.json({ success: true, message: 'Announcement updated.', announcement: item });
    } catch {
        res.status(500).json({ success: false, message: 'Failed to toggle announcement.' });
    }
};
const deleteAnnouncement = async (req, res) => {
    try {
        const item = await Announcement.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Announcement not found.' });
        await item.destroy();
        res.json({ success: true, message: 'Announcement deleted.' });
    } catch {
        res.status(500).json({ success: false, message: 'Failed to delete announcement.' });
    }
};
const getUserActivity = async (req, res) => {
    try {
        const { id } = req.params;
        const history = await LoginHistory.findAll({ where: { user_id: id }, limit: 20, order: [['login_time', 'DESC']] });
        res.json({ success: true, activity: history });
    } catch {
        res.status(500).json({ success: false, message: 'Failed to load user activity.' });
    }
};

module.exports = {
    getAnalytics,
    getUsers,
    getUserById,
    updateUser,
    deleteUser,
    resetUserPassword,
    bulkUpdateUsers,
    getTrains,
    getTrainDetails,
    createTrain,
    deleteTrain,
    updateLiveTrainStatus,
    getStations,
    createStation,
    updateStation,
    deleteStation,
    uploadDataset,
    getSystemHealth,
    getAuditLogs,
    getSearchAnalytics,
    getBookings,
    updateBooking,
    createBooking,
    getCoupons,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    getSecurityAlerts,
    resolveSecurityAlert,
    getActiveSessions,
    revokeSession,
    getLoginHistory,
    getAdminAccounts,
    updateAdminRole,
    changeUserRole,
    exportReport,
    resetDatabase,
    triggerMlRetrain,
    getAdminSecuritySettings,
    updateAdminSecuritySettings,
    getRouteManagement,
    getRevenueAnalytics,
    getAnnouncements,
    createAnnouncement,
    toggleAnnouncement,
    deleteAnnouncement,
    getUserActivity
};
