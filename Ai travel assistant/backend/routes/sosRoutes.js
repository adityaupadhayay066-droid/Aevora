const express = require('express');
const router = express.Router();
const { triggerSOS, getAlerts, getMySosHistory } = require('../controllers/sosController');
const { protect, adminProtect } = require('../middleware/authMiddleware');
const { sosLimiter } = require('../middleware/rateLimiter');

router.post('/trigger', protect, sosLimiter, triggerSOS);
router.get('/history', protect, getMySosHistory);
router.get('/alerts', adminProtect, getAlerts);

module.exports = router;
