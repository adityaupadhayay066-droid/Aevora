const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '..', 'uploads', 'avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${req.user?.id || 'anon'}-${Date.now()}`;
    const safeExt = MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `avatar-${uniqueSuffix}${safeExt}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];

  if (allowedTypes.includes(file.mimetype) && allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPG, PNG, and WEBP images are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  }
});

const ALLOWED_ATTACHMENT_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);
const ALLOWED_ATTACHMENT_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

const attachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const attachDir = path.join(__dirname, '..', 'uploads', 'attachments');
    if (!fs.existsSync(attachDir)) {
      fs.mkdirSync(attachDir, { recursive: true });
    }
    cb(null, attachDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_ATTACHMENT_EXT.has(ext) ? ext : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  }
});

const attachmentUpload = multer({
  storage: attachmentStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_ATTACHMENT_EXT.has(ext) || !ALLOWED_ATTACHMENT_MIME.has(mime)) {
      return cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and PDF documents are allowed.'), false);
    }
    cb(null, true);
  }
});

const storyCoverStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const storyDir = path.join(__dirname, '..', 'uploads', 'stories');
    if (!fs.existsSync(storyDir)) {
      fs.mkdirSync(storyDir, { recursive: true });
    }
    cb(null, storyDir);
  },
  filename: (req, file, cb) => {
    const safeExt = MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `story-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  }
});

const storyCoverUpload = multer({
  storage: storyCoverStorage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  }
});

module.exports = { upload, attachmentUpload, storyCoverUpload };
