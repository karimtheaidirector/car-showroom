// Admin only: list users and change their role
const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');

router.use(auth, allow('admin'));

router.get('/', async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = 10;
  const total = (await pool.query('SELECT COUNT(*)::int AS count FROM users')).rows[0].count;
  const rows = (
    await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id LIMIT $1 OFFSET $2', [limit, (page - 1) * limit])
  ).rows;
  res.json({ data: rows, page, total, totalPages: Math.max(Math.ceil(total / limit), 1) });
});

router.patch('/:id/role', validate(z.object({ role: z.enum(['admin', 'staff', 'customer']) })), async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'You cannot change your own role');
  const result = await pool.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role', [req.body.role, req.params.id]);
  if (!result.rowCount) throw new HttpError(404, 'User not found');
  res.json(result.rows[0]);
});

module.exports = router;
