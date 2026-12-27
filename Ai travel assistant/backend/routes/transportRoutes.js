'use strict';

const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transportController');
const { protect } = require('../middleware/authMiddleware');
const { travelLimiter } = require('../middleware/rateLimiter');

router.get('/search', travelLimiter, transportController.searchTransport);
router.get('/cities', travelLimiter, transportController.getCities);
router.get('/routes', travelLimiter, transportController.getRoutes);
router.get('/services/:service_id', travelLimiter, transportController.getServiceById);
router.get('/operators', travelLimiter, transportController.getOperators);
router.get('/filters', travelLimiter, transportController.getFilters);

router.post('/bookings', protect, transportController.createTransportBooking);
router.get('/bookings', protect, transportController.getUserTransportBookings);
router.post('/bookings/:id/pay-wallet', protect, transportController.payTransportBookingWithWallet);
router.post('/bookings/:id/confirm-payment', protect, transportController.confirmTransportPayment);
router.post('/bookings/:id/cancel', protect, transportController.cancelTransportBooking);

module.exports = router;
