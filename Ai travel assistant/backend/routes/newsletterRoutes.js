const express = require('express');
const { adminProtect } = require('../middleware/authMiddleware');
const {
  subscribe,
  unsubscribe,
  getSubscribers,
  updateSubscriberStatus,
  deleteSubscriber,
  exportSubscribersCsv,
  sendNewsletter,
} = require('../controllers/newsletterController');

const publicRouter = express.Router();
publicRouter.post('/subscribe', subscribe);
publicRouter.post('/unsubscribe', unsubscribe);
publicRouter.get('/unsubscribe/:token', unsubscribe);

const adminRouter = express.Router();
adminRouter.use(adminProtect);
adminRouter.get('/subscribers', getSubscribers);
adminRouter.get('/export', exportSubscribersCsv);
adminRouter.patch('/subscribers/:id', updateSubscriberStatus);
adminRouter.delete('/subscribers/:id', deleteSubscriber);
adminRouter.post('/send', sendNewsletter);

module.exports = { publicRouter, adminRouter };
