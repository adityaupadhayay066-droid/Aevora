const express = require('express');
const { adminProtect } = require('../middleware/authMiddleware');
const { storyCoverUpload } = require('../middleware/uploadMiddleware');
const {
  getPublishedStories,
  getPublishedStoryByIdOrSlug,
  getAdminStories,
  createStory,
  updateStory,
  toggleStoryStatus,
  deleteStory,
  uploadStoryCover,
} = require('../controllers/storyController');

const publicRouter = express.Router();
publicRouter.get('/', getPublishedStories);
publicRouter.get('/:idOrSlug', getPublishedStoryByIdOrSlug);

const adminRouter = express.Router();
adminRouter.use(adminProtect);
adminRouter.get('/', getAdminStories);
adminRouter.post('/', createStory);
adminRouter.post(
  '/upload-cover',
  (req, res, next) => {
    storyCoverUpload.single('cover')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || 'Invalid cover image upload.' });
      }
      next();
    });
  },
  uploadStoryCover
);
adminRouter.put('/:id', updateStory);
adminRouter.patch('/:id/status', toggleStoryStatus);
adminRouter.delete('/:id', deleteStory);

module.exports = { publicRouter, adminRouter };
