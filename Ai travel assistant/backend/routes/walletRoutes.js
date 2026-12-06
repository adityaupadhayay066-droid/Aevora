const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { protect } = require('../middleware/authMiddleware');
const { paymentLimiter } = require('../middleware/rateLimiter');

router.get('/', protect, walletController.getWallet);
router.post('/topup', protect, paymentLimiter, walletController.topUpWallet);
router.post('/pay', protect, paymentLimiter, walletController.payWithWallet);

module.exports = router;
