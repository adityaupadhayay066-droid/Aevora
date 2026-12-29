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

module.exports = {
  getReferenceRoutes,
  getSourcesMetadata,
  ingestTravelDataset,
  getTravelDataIssues,
  updateOptionVerification,
  unlockUserAccount,
};
