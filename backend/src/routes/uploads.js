// Saves uploaded car photos from staff/admin to backend/uploads/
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
  const ext = MIME_EXT[req.headers['content-type']];
  if (!ext || !Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new HttpError(400, 'Please upload a valid PNG, JPG, WEBP, or GIF image (max 5 MB).');
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), req.body);
  res.status(201).json({ url: `/uploads/${filename}` });
});

module.exports = router;
