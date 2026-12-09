// Saves uploaded car photos from staff/admin (disk locally, base64 data URL on serverless Vercel)
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { auth, allow } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');

const router = express.Router();
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

router.post('/', auth, allow('admin', 'staff'), express.raw({ type: 'image/*', limit: '5mb' }), (req, res) => {
  const mime = req.headers['content-type'];
  const ext = MIME_EXT[mime];
  if (!ext || !Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new HttpError(400, 'Please upload a valid PNG, JPG, WEBP, or GIF image (max 5 MB).');
  }

  if (process.env.VERCEL) {
    if (req.body.length > 500 * 1024) {
      throw new HttpError(400, 'Uploaded image must be 500 KB or smaller in cloud mode (or paste a photo URL).');
    }
    return res.status(201).json({ url: `data:${mime};base64,${req.body.toString('base64')}` });
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), req.body);
  res.status(201).json({ url: `/uploads/${filename}` });
});

module.exports = router;
