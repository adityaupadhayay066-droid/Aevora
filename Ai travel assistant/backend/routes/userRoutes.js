const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getFavorites,
  createFavorite,
  deleteFavorite,
  getRewards,
  getNotifications,
  markNotificationRead,
  getActiveCoupons,
  getWeather
} = require('../controllers/userController');
const { attachmentUpload } = require('../middleware/uploadMiddleware');
const {
  createTicket,
  getUserTickets,
  getTicketDetails,
  replyToTicket,
  getAttachment
} = require('../controllers/supportController');

// All endpoints protected under user token verification
router.use(protect);

router.get('/favorites', getFavorites);
router.post('/favorites', createFavorite);
router.delete('/favorites/:id', deleteFavorite);

router.get('/rewards', getRewards);
router.get('/notifications', getNotifications);
router.put('/notifications/:id/read', markNotificationRead);
router.get('/coupons', getActiveCoupons);
router.get('/weather', getWeather);

// Customer Support Tickets
router.post('/tickets', attachmentUpload.array('attachments', 3), createTicket);
router.get('/tickets', getUserTickets);
router.get('/tickets/attachment/:identifier', getAttachment);
router.get('/tickets/:id', getTicketDetails);
router.post('/tickets/:id/reply', replyToTicket);

module.exports = router;
