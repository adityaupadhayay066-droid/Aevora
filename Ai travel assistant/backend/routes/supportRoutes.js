const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const { protect, adminProtect } = require('../middleware/authMiddleware');
const { attachmentUpload } = require('../middleware/uploadMiddleware');

// User routes
router.post('/', protect, attachmentUpload.array('attachments', 3), supportController.createTicket);
router.get('/', protect, supportController.getUserTickets);
router.get('/attachment/:identifier', protect, supportController.getAttachment);
router.get('/:id', protect, supportController.getTicketDetails);
router.post('/:id/reply', protect, supportController.replyToTicket);

// Admin routes
router.get('/admin/all', protect, adminProtect, supportController.getAllTickets);
router.put('/admin/:id', protect, adminProtect, supportController.updateTicket);

module.exports = router;
