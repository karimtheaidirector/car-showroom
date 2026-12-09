const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { z } = require('zod');
const pool = require('../db');
const config = require('../config');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Creates a short-lived access token (JWT, 15 min) + a random refresh token (7 days).
// Only the HASH of the refresh token is stored in the database.
async function issueTokens(user) {
  const accessToken = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: '15m' });
  const refreshToken = crypto.randomBytes(40).toString('hex');
  await pool.query(
    "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '7 days')",
    [user.id, hashToken(refreshToken)]
  );
  return { accessToken, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

const registerSchema = z.object({
  name: z.string().min(2, 'at least 2 characters').max(100),
  email: z.string().email('invalid email'),
  password: z.string().min(6, 'at least 6 characters').max(100),
});

router.post('/register', validate(registerSchema), async (req, res) => {
  const { name, password } = req.body;
  const email = req.body.email.toLowerCase();

  const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (exists.rowCount) throw new HttpError(409, 'Email is already registered');

  const passwordHash = await bcrypt.hash(password, 10); // salted hash
  const result = await pool.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'customer') RETURNING id, name, email, role",
    [name, email, passwordHash]
  );
  res.status(201).json(await issueTokens(result.rows[0])); // everyone who registers is a customer
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

router.post('/login', validate(loginSchema), async (req, res) => {
  const result = await pool.query('SELECT * FROM users WHERE email = $1', [req.body.email.toLowerCase()]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new HttpError(401, 'Wrong email or password');
  }
  res.json(await issueTokens(user));
});

// Refresh token ROTATION: the old refresh token is deleted and a new one is issued.
// Using an old token a second time fails.
router.post('/refresh', validate(z.object({ refreshToken: z.string().min(1) })), async (req, res) => {
  const deleted = await pool.query(
    'DELETE FROM refresh_tokens WHERE token_hash = $1 AND expires_at > now() RETURNING user_id',
    [hashToken(req.body.refreshToken)]
  );
  if (!deleted.rowCount) throw new HttpError(401, 'Invalid refresh token');

  const user = (await pool.query('SELECT * FROM users WHERE id = $1', [deleted.rows[0].user_id])).rows[0];
  res.json(await issueTokens(user));
});

router.post('/logout', validate(z.object({ refreshToken: z.string().min(1) })), async (req, res) => {
  await pool.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [hashToken(req.body.refreshToken)]);
  res.json({ message: 'Logged out' });
});

module.exports = router;
