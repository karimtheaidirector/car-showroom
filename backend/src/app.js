const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const pool = require('./db');
const sanitize = require('./middleware/sanitize');
const errorHandler = require('./middleware/errorHandler');
const { expireOldTestDrives } = require('./jobs');

const app = express();
const inTests = process.env.NODE_ENV === 'test';

// Allow uploaded car photos on this API origin to be rendered by the frontend origin
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientUrl.split(',').map((s) => s.trim()) })); // only our frontend may call the API
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, skip: () => inTests })); // 300 requests / 15 min / IP
app.use('/api/v1/uploads', require('./routes/uploads'));
app.use(express.json({ limit: '100kb' }));
app.use(sanitize);

// Health check (used by the hosting platform and CI)
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

// Scheduled cleanup endpoint (called hourly by Vercel Schedules in production)
app.get('/api/cron/expire-test-drives', async (req, res) => {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const cancelled = await expireOldTestDrives();
  res.json({ cancelled });
});

// Stricter limit on login/register to slow down password guessing
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skip: () => inTests });

app.use('/api/v1/auth', authLimiter, require('./routes/auth'));
app.use('/api/v1/cars', require('./routes/cars'));
app.use('/api/v1', require('./routes/lookups')); // /brands and /categories
app.use('/api/v1/favorites', require('./routes/favorites'));
app.use('/api/v1/test-drives', require('./routes/testDrives'));
app.use('/api/v1/orders', require('./routes/orders'));
app.use('/api/v1/notifications', require('./routes/notifications'));
app.use('/api/v1/dashboard', require('./routes/dashboard'));
app.use('/api/v1/users', require('./routes/users'));
app.use('/api/v1/chatbot', require('./routes/chatbot'));
app.use('/api/v1/support-tickets', require('./routes/supportTickets'));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
