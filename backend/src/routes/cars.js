const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');
const { CAR_FIELDS, CAR_JOINS } = require('../utils/sql');

// Only these sort options are allowed (never put user text directly into ORDER BY)
const SORTS = { newest: 'c.created_at DESC', price_asc: 'c.price ASC', price_desc: 'c.price DESC' };

// GET /api/v1/cars?page=1&limit=9&search=bmw&brandId=2&categoryId=1&minPrice=&maxPrice=&status=&sort=
router.get('/', async (req, res) => {
  const { search, brandId, categoryId, minPrice, maxPrice, status, sort } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 9, 1), 50);

  // Build the WHERE part step by step. Values always go in "params" ($1, $2...) = no SQL injection.
  const where = [];
  const params = [];
  const addFilter = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  if (search) addFilter('(c.model ILIKE ? OR b.name ILIKE ?)', `%${search}%`);
  if (brandId) addFilter('c.brand_id = ?', brandId);
  if (categoryId) addFilter('c.category_id = ?', categoryId);
  if (minPrice) addFilter('c.price >= ?', minPrice);
  if (maxPrice) addFilter('c.price <= ?', maxPrice);
  if (status) addFilter('c.status = ?', status);
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

  const total = (await pool.query(`SELECT COUNT(*)::int AS count ${CAR_JOINS} ${whereSql}`, params)).rows[0].count;

  const rows = (
    await pool.query(
      `SELECT ${CAR_FIELDS} ${CAR_JOINS} ${whereSql}
       ORDER BY ${SORTS[sort] || SORTS.newest}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    )
  ).rows;

  res.json({ data: rows, page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) });
});

router.get('/:id', async (req, res) => {
  const result = await pool.query(`SELECT ${CAR_FIELDS} ${CAR_JOINS} WHERE c.id = $1`, [req.params.id]);
  if (!result.rowCount) throw new HttpError(404, 'Car not found');
  res.json(result.rows[0]);
});

const carSchema = z.object({
  brandId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  model: z.string().min(1, 'required').max(100),
  year: z.coerce.number().int().min(1990).max(2100),
  price: z.coerce.number().positive('must be more than 0'),
  mileage: z.coerce.number().int().min(0).default(0),
  color: z.string().max(50).default(''),
  description: z.string().max(2000).default(''),
  imageUrl: z.string().max(1000000).default(''),
  status: z.enum(['available', 'reserved', 'sold']).default('available'),
});

const staffOnly = [auth, allow('admin', 'staff')];

router.post('/', staffOnly, validate(carSchema), async (req, res) => {
  const c = req.body;
  const result = await pool.query(
    `INSERT INTO cars (brand_id, category_id, model, year, price, mileage, color, description, image_url, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [c.brandId, c.categoryId, c.model, c.year, c.price, c.mileage, c.color, c.description, c.imageUrl, c.status]
  );
  res.status(201).json({ id: result.rows[0].id });
});

router.put('/:id', staffOnly, validate(carSchema), async (req, res) => {
  const c = req.body;
  const result = await pool.query(
    `UPDATE cars SET brand_id=$1, category_id=$2, model=$3, year=$4, price=$5, mileage=$6,
       color=$7, description=$8, image_url=$9, status=$10 WHERE id=$11 RETURNING id`,
    [c.brandId, c.categoryId, c.model, c.year, c.price, c.mileage, c.color, c.description, c.imageUrl, c.status, req.params.id]
  );
  if (!result.rowCount) throw new HttpError(404, 'Car not found');
  res.json({ id: result.rows[0].id });
});

router.delete('/:id', staffOnly, async (req, res) => {
  const result = await pool.query('DELETE FROM cars WHERE id = $1 RETURNING id', [req.params.id]);
  if (!result.rowCount) throw new HttpError(404, 'Car not found');
  res.json({ message: 'Car deleted' });
});

module.exports = router;
