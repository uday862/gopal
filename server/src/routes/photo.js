const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const router = express.Router();

const PRIVATE_DIR = path.resolve(__dirname, '../../private');
const ALLOWED_TYPES = {
  'image/png': { ext: 'png' },
  'image/jpeg': { ext: 'jpg' },
  'image/webp': { ext: 'webp' },
};
const EXT_TO_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const PHOTO_VARIANTS = {
  running: 'photo-running.jpg',
  bench: 'photo-bench.jpg',
  'krishna-close': 'photo-krishna-close.jpg',
  'krishna-full': 'photo-krishna-full.jpg',
};

function ensurePrivateDir() {
  if (!fs.existsSync(PRIVATE_DIR)) {
    fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  }
}

function findHeroPhotoPath() {
  ensurePrivateDir();
  const candidates = ['hero.png', 'hero.jpg', 'hero.jpeg', 'hero.webp'];
  for (const name of candidates) {
    const full = path.join(PRIVATE_DIR, name);
    if (fs.existsSync(full)) {
      return full;
    }
  }
  return null;
}

function sendPrivateImage(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(filePath);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES[file.mimetype]) {
      return cb(new Error('Only PNG, JPEG, or WebP images are allowed.'));
    }
    return cb(null, true);
  },
});

// GET /api/hero-photo/list
router.get('/list', (_req, res) => {
  ensurePrivateDir();
  const available = Object.entries(PHOTO_VARIANTS)
    .filter(([, file]) => fs.existsSync(path.join(PRIVATE_DIR, file)))
    .map(([key]) => key);
  return res.json({ variants: available });
});

// GET /api/hero-photo/:variant
router.get('/:variant', (req, res) => {
  const fileName = PHOTO_VARIANTS[req.params.variant];
  if (!fileName) {
    return res.status(404).json({ error: 'Photo variant not found.' });
  }
  const full = path.join(PRIVATE_DIR, fileName);
  if (!fs.existsSync(full)) {
    const fallback = findHeroPhotoPath();
    if (!fallback) return res.status(404).json({ error: 'Photo not found.' });
    return sendPrivateImage(res, fallback);
  }
  return sendPrivateImage(res, full);
});

// GET /api/hero-photo
router.get('/', (_req, res) => {
  const photoPath = findHeroPhotoPath();
  if (!photoPath) {
    return res.status(404).json({ error: 'Hero photo has not been uploaded yet.' });
  }
  return sendPrivateImage(res, photoPath);
});

// POST /api/hero-photo (upload/replace main hero photo)
router.post('/', (req, res) => {
  upload.single('photo')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Could not upload photo.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file.' });
    }
    const typeInfo = ALLOWED_TYPES[req.file.mimetype];
    if (!typeInfo) {
      return res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are allowed.' });
    }
    ensurePrivateDir();
    for (const name of ['hero.png', 'hero.jpg', 'hero.jpeg', 'hero.webp']) {
      const oldPath = path.join(PRIVATE_DIR, name);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    const targetPath = path.join(PRIVATE_DIR, `hero.${typeInfo.ext}`);
    fs.writeFileSync(targetPath, req.file.buffer);
    return res.json({ ok: true, message: 'Hero photo updated!' });
  });
});

module.exports = router;
