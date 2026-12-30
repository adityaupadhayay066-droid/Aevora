'use strict';

const {
  TravelDataSource,
  TravelTransportOption,
  DatasetImportLog,
  DataValidationIssue,
  User,
  AdminLog,
} = require('../models');
const { clearAccountLoginRateLimits } = require('../middleware/rateLimiter');
const { ingestTravelCsv } = require('../services/travelDataIngestionService');
const { retrieveGroundedRoutes } = require('../services/travelGroundingService');
const {
  CityDataService,
  DestinationDataService,
  RoutePlanningService,
  StopoverDataService,
  HotelDataService,
  ActivityDataService,
  DataValidationService,
} = require('../services/travelDatasetService');
const { searchUnifiedTransport } = require('../services/transportSearchService');

/**
 * GET /api/travel/reference-routes?origin=...&destination=...&mode=...
 * Returns structured reference routes, legs, price ranges with units, and verification status.
 * Clearly marks all data as REFERENCE_ESTIMATE (never live inventory).
 */
const getReferenceRoutes = async (req, res) => {
  try {
    const { origin, destination, mode, includeConflicting } = req.query;
    if (!origin && !destination) {
      return res.status(400).json({
        success: false,
        message: 'At least origin or destination query parameter is required.',
      });
    }

    const result = await retrieveGroundedRoutes({
      origin: origin ? String(origin).trim() : null,
      destination: destination ? String(destination).trim() : null,
      mode: mode ? String(mode).trim() : null,
      includeConflicting: includeConflicting !== 'false',
    });

    return res.json({
      success: true,
      data_classification: 'REFERENCE_ESTIMATE',
      is_live_inventory: false,
      freshness: result.freshness,
      conflicts: result.conflicts,
      routes: result.routes,
    });
  } catch (err) {
    console.error('[ReferenceRoutes Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to retrieve reference travel routes.' });
  }
};

/**
 * GET /api/travel/sources/metadata
 * Returns source attribution, reliability tiers, and dataset import freshness.
 */
const getSourcesMetadata = async (req, res) => {
  try {
    const [sources, latestImport] = await Promise.all([
      TravelDataSource.findAll({ order: [['reliability_tier', 'ASC'], ['domain', 'ASC']] }),
      DatasetImportLog.findOne({ order: [['imported_at', 'DESC']] }),
    ]);

    return res.json({
      success: true,
      latest_import: latestImport,
      sources,
    });
  } catch (err) {
    console.error('[SourcesMetadata Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load travel data sources metadata.' });
  }
};

/**
 * POST /api/admin/travel-data/ingest
 * Admin-only endpoint to ingest CSV (uploaded file or default avoera_travel_data_combined-v2.csv).
 */
const ingestTravelDataset = async (req, res) => {
  try {
    const csvContent = req.file ? req.file.buffer.toString('utf8') : null;
    const datasetName = req.file ? req.file.originalname : 'avoera_travel_data_combined-v2.csv';
    const datasetVersion = (req.body && req.body.dataset_version) ? String(req.body.dataset_version).trim() : 'v2';

    const report = await ingestTravelCsv({
      csvContent,
      datasetName,
      datasetVersion,
      importedBy: req.user?.id || null,
    });

    return res.status(report.success ? 200 : 400).json(report);
  } catch (err) {
    console.error('[Admin Ingest Error]:', err.message);
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'CSV dataset ingestion failed.',
    });
  }
};

/**
 * GET /api/admin/travel-data/issues
 * Admin-only endpoint returning import logs and flagged validation issues.
 */
const getTravelDataIssues = async (req, res) => {
  try {
    const [importLogs, issues] = await Promise.all([
      DatasetImportLog.findAll({ order: [['imported_at', 'DESC']], limit: 10 }),
      DataValidationIssue.findAll({ order: [['severity', 'ASC'], ['row_number', 'ASC']], limit: 200 }),
    ]);

    return res.json({
      success: true,
      import_logs: importLogs,
      issues,
    });
  } catch (err) {
    console.error('[Admin Issues Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to retrieve validation issues.' });
  }
};

/**
 * PATCH /api/admin/travel-data/options/:id/verify
 * Admin-only endpoint to update verification_status on a specific transport option.
 */
const updateOptionVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const { verification_status } = req.body || {};
    const allowed = ['verified', 'unverified_reference', 'conflicting', 'outdated'];
    if (!allowed.includes(verification_status)) {
      return res.status(400).json({ success: false, message: `verification_status must be one of: ${allowed.join(', ')}` });
    }

    const option = await TravelTransportOption.findByPk(id);
    if (!option) {
      return res.status(404).json({ success: false, message: 'Transport option not found.' });
    }

    await option.update({ verification_status });
    return res.json({ success: true, option });
  } catch (err) {
    console.error('[Admin Verify Option Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to update option verification status.' });
  }
};

/**
 * POST /api/admin/users/:id/unlock
 * Admin-only endpoint to clear stale/erroneous brute-force lockout for a single verified user account.
 */
const unlockUserAccount = async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (Number.isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Valid user ID is required.' });
    }

    const targetUser = await User.findByPk(userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    await targetUser.update({
      failed_attempts: 0,
      suspended_until: null,
    });

    await clearAccountLoginRateLimits(targetUser.email);

    if (req.user?.id) {
      await AdminLog.create({
        admin_id: req.user.id,
        action: 'UNLOCK_USER_ACCOUNT',
        target_user_id: targetUser.id,
        details: `Cleared login lockout for ${targetUser.email}`,
      }).catch(() => {});
    }

    return res.json({
      success: true,
      message: `Lockout cleared for ${targetUser.email}.`,
      user: {
        id: targetUser.id,
        email: targetUser.email,
        failed_attempts: 0,
        suspended_until: null,
      },
    });
  } catch (err) {
    console.error('[Admin UnlockUser Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to unlock user account.' });
  }
};

const getTravelCities = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const cities = await CityDataService.list({ q });
    return res.json({ success: true, count: cities.length, cities });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load travel cities.' });
  }
};

const getTravelDestinations = async (req, res) => {
  try {
    const { q = '', state = '', verification_status = '', page = 1, limit = 50 } = req.query;
    const all = await DestinationDataService.list({ q, state, verification_status });
    const p = Math.max(1, parseInt(page, 10) || 1);
    const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    return res.json({
      success: true,
      total: all.length,
      page: p,
      pages: Math.max(1, Math.ceil(all.length / l)),
      destinations: all.slice((p - 1) * l, p * l),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load travel destinations.' });
  }
};

const getTravelDestinationDetail = async (req, res) => {
  try {
    const detail = await DestinationDataService.getByNameOrId(req.params.id);
    if (!detail) {
      return res.status(404).json({ success: false, message: 'Destination not found in travel dataset.' });
    }
    return res.json({ success: true, destination: detail });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load destination details.' });
  }
};

const getTravelRoutes = async (req, res) => {
  try {
    const { origin = '', destination = '', mode = '' } = req.query;
    if (!origin && !destination) {
      const health = await DataValidationService.getHealth();
      const all = await RoutePlanningService.searchRoutes({ origin: '', destination: '' });
      return res.json({ success: true, data_classification: 'REFERENCE_ESTIMATE', routes: all.routes, total_routes: health.counts.routes });
    }
    const result = await RoutePlanningService.searchRoutes({ origin, destination, mode });
    return res.json({
      success: true,
      data_classification: 'REFERENCE_ESTIMATE',
      is_live_inventory: false,
      directMatch: result.directMatch,
      connectingMatch: result.connectingMatch,
      routes: result.routes,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to search travel routes.' });
  }
};

const searchTravelTransport = async (req, res) => {
  try {
    const { origin, destination, transport_type = 'all', departure_date, passengers = 1, min_price, max_price, sort_by = 'price_low', page = 1, limit = 20 } = req.query;
    if (!origin || !String(origin).trim() || !destination || !String(destination).trim()) {
      return res.status(400).json({ success: false, message: 'Both origin and destination query parameters are required.' });
    }
    const data = await searchUnifiedTransport({
      origin: String(origin).trim(),
      destination: String(destination).trim(),
      departureDate: departure_date || null,
      transportType: String(transport_type || 'all').trim().toLowerCase(),
      passengers: Math.max(1, parseInt(passengers, 10) || 1),
      minPrice: min_price,
      maxPrice: max_price,
      sortBy: sort_by,
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });
    return res.json({ success: true, ...data });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to search transport.' });
  }
};

const getTravelStopovers = async (req, res) => {
  try {
    const { route_id = '', city = '' } = req.query;
    const stopovers = await StopoverDataService.list({ route_id, city });
    return res.json({ success: true, count: stopovers.length, stopovers });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load stopovers.' });
  }
};

const getTravelHotels = async (req, res) => {
  try {
    const { destination = '', city = '', hotelType = '', minPrice, maxPrice } = req.query;
    const hotels = await HotelDataService.search({ destination, city, hotelType, minPrice, maxPrice });
    return res.json({
      success: true,
      data_classification: 'REFERENCE_ESTIMATE',
      is_live_inventory: false,
      count: hotels.length,
      hotels,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load reference hotels.' });
  }
};

const getTravelActivities = async (req, res) => {
  try {
    const { destination = '', city = '', category = '' } = req.query;
    const activities = await ActivityDataService.search({ destination, city, category });
    return res.json({ success: true, count: activities.length, activities });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load activities.' });
  }
};

const getTravelDataHealth = async (_req, res) => {
  try {
    const health = await DataValidationService.getHealth();
    return res.json({ success: true, health });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve dataset health.' });
  }
};

module.exports = {
  getReferenceRoutes,
  getSourcesMetadata,
  ingestTravelDataset,
  getTravelDataIssues,
  updateOptionVerification,
  unlockUserAccount,
  getTravelCities,
  getTravelDestinations,
  getTravelDestinationDetail,
  getTravelRoutes,
  searchTravelTransport,
  getTravelStopovers,
  getTravelHotels,
  getTravelActivities,
  getTravelDataHealth,
};
