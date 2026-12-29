const express = require('express');
const router = express.Router();
const { protect, optionalProtect } = require('../middleware/authMiddleware');
const { travelLimiter } = require('../middleware/rateLimiter');
const { 
    predictTrip, 
    optimizeTripRoute, 
    saveUserTrip, 
    getUserHistory,
    getUserAnalytics,
    searchRoutes,
    searchTrains,
    getLiveTrainStatus,
    getSourcesHealth,
    getCorridors,
    getBudgetSuggestions,
    getRecentSearches
} = require('../controllers/travelController');

const { searchStations } = require('../controllers/stationController');
const { getReferenceRoutes, getSourcesMetadata } = require('../controllers/travelDataController');

// Rate limited travel search & compute endpoints
router.get('/sources/health', getSourcesHealth);
router.get('/sources/metadata', travelLimiter, getSourcesMetadata);
router.get('/reference-routes', travelLimiter, getReferenceRoutes);
router.get('/corridors', travelLimiter, getCorridors);
router.get('/budget-suggestions', travelLimiter, optionalProtect, getBudgetSuggestions);
router.get('/stations/search', travelLimiter, searchStations);
router.post('/routes/search', travelLimiter, searchRoutes);
router.get('/trains/search', travelLimiter, searchTrains);
router.get('/trains/live-status/:trainNumber', travelLimiter, getLiveTrainStatus);
router.post('/predict', travelLimiter, predictTrip);
router.post('/optimize', travelLimiter, optimizeTripRoute);

// Protected routes
router.get('/recent-searches', protect, getRecentSearches);
router.post('/save-trip', protect, saveUserTrip);
router.get('/history', protect, getUserHistory);
router.get('/analytics', protect, getUserAnalytics);

module.exports = router;
