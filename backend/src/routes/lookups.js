// Brands and categories (small lists used by filters and the car form)
const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');

const nameSchema = z.object({ name: z.string().min(1).max(50) });

for (const table of ['brands', 'categories']) {
  router.get(`/${table}`, async (req, res) => {
    res.json((await pool.query(`SELECT id, name FROM ${table} ORDER BY name`)).rows);
  });

  router.post(`/${table}`, auth, allow('admin', 'staff'), validate(nameSchema), async (req, res) => {
    const result = await pool.query(`INSERT INTO ${table} (name) VALUES ($1) RETURNING id, name`, [req.body.name]);
    res.status(201).json(result.rows[0]);
  });
}

module.exports = router;
