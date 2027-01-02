const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { protect } = require('../middleware/authMiddleware');
const { paymentLimiter } = require('../middleware/rateLimiter');

router.get('/', protect, walletController.getWallet);
router.post('/topup/order', protect, paymentLimiter, walletController.createTopUpOrder);
router.post('/topup/auth/initiate', protect, paymentLimiter, walletController.initiateTopUpAuth);
router.post('/topup/auth/resend', protect, paymentLimiter, walletController.resendTopUpAuth);
router.post('/topup/auth/verify', protect, paymentLimiter, walletController.verifyTopUpAuth);
router.post('/topup/verify', protect, paymentLimiter, walletController.verifyTopUpOrder);
router.post('/pay', protect, paymentLimiter, walletController.payWithWallet);
router.put('/status', protect, walletController.toggleWalletStatus);
router.get('/statement', protect, walletController.exportWalletStatement);
router.post('/pay-booking', protect, paymentLimiter, walletController.payBookingWithWallet);
router.post('/refund-booking', protect, paymentLimiter, walletController.refundBookingToWallet);

module.exports = router;
