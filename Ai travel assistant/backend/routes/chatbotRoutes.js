const express = require('express');
const router = express.Router();
const { sendMessage, getCommonQuestions, getChatHistory, deleteChatHistoryItem, clearChatHistory } = require('../controllers/chatbotController');
const { aiLimiter } = require('../middleware/rateLimiter');

const { optionalProtect, protect } = require('../middleware/authMiddleware');

router.post('/message', aiLimiter, optionalProtect, sendMessage);
router.get('/questions', getCommonQuestions);
router.get('/history', protect, getChatHistory);
router.delete('/history', protect, clearChatHistory);
router.delete('/history/:id', protect, deleteChatHistoryItem);

module.exports = router;
