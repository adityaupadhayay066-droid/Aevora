const express = require('express');
const router = express.Router();
const {
    registerUser,
    loginUser,
    adminLogin,
    adminVerifyOtp,
    registerAdmin,
    getCurrentUser,
    logoutUser,
    refreshSession,
    verify2FA,
    passkeyLoginChallenge,
    passkeyLoginVerify,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    resendOtp,
    sendVerificationOtp,
    confirmVerificationOtp
} = require('../controllers/authController');
const { protect, optionalProtect } = require('../middleware/authMiddleware');
const { loginLimiter, registerLimiter, otpLimiter } = require('../middleware/rateLimiter');
const { validateRequest, schemas } = require('../middleware/validationMiddleware');

router.post('/register', registerLimiter, validateRequest(schemas.register), registerUser);
router.post('/login', loginLimiter, validateRequest(schemas.login), loginUser);
router.post('/admin/login', loginLimiter, validateRequest(schemas.adminLogin), adminLogin);
router.post('/admin/register', registerLimiter, optionalProtect, validateRequest(schemas.adminRegister), registerAdmin);
router.post('/refresh', refreshSession);
router.post('/forgot-password', otpLimiter, validateRequest(schemas.forgotPassword), forgotPassword);
router.post('/verify-reset-otp', otpLimiter, validateRequest(schemas.verifyResetOtp), verifyResetOtp);
router.post('/reset-password', otpLimiter, validateRequest(schemas.resetPassword), resetPassword);
router.post('/resend-otp', otpLimiter, resendOtp);
router.post('/otp/send', protect, otpLimiter, sendVerificationOtp);
router.post('/otp/verify', protect, otpLimiter, confirmVerificationOtp);

router.post('/verify-2fa', loginLimiter, verify2FA);
router.post('/admin/verify-2fa', loginLimiter, adminVerifyOtp);
router.post('/passkey/login-challenge', loginLimiter, passkeyLoginChallenge);
router.post('/passkey/login-verify', loginLimiter, passkeyLoginVerify);

router.get('/me', protect, getCurrentUser);
router.post('/logout', protect, logoutUser);

module.exports = router;
