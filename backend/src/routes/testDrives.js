const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');
const { notify, notifyStaff } = require('../services/notify');

router.use(auth);

const bookSchema = z.object({
  carId: z.coerce.number().int().positive(),
  scheduledAt: z.string().refine((v) => !isNaN(Date.parse(v)), 'invalid date'),
});

// Customer books a test drive
router.post('/', allow('customer'), validate(bookSchema), async (req, res) => {
  const when = new Date(req.body.scheduledAt);
  if (when <= new Date()) throw new HttpError(400, 'Date must be in the future');

  const car = (await pool.query('SELECT id, model, status FROM cars WHERE id = $1', [req.body.carId])).rows[0];
  if (!car) throw new HttpError(404, 'Car not found');
  if (car.status === 'sold') throw new HttpError(409, 'This car is already sold');

  // Business rule: the same car cannot be booked twice within 1 hour
  const clash = await pool.query(
    `SELECT 1 FROM test_drives
     WHERE car_id = $1 AND status IN ('pending', 'approved')
       AND scheduled_at > $2::timestamptz - interval '1 hour'
       AND scheduled_at < $2::timestamptz + interval '1 hour'`,
    [car.id, when.toISOString()]
  );
  if (clash.rowCount) throw new HttpError(409, 'This car is already booked around that time');

  const result = await pool.query(
    'INSERT INTO test_drives (user_id, car_id, scheduled_at) VALUES ($1, $2, $3) RETURNING *',
    [req.user.id, car.id, when.toISOString()]
  );
  await notifyStaff(`New test drive request for ${car.model}`);
  res.status(201).json(result.rows[0]);
});

// Customer sees own test drives, staff/admin see all
router.get('/', async (req, res) => {
  const isCustomer = req.user.role === 'customer';
  const result = await pool.query(
    `SELECT t.id, t.scheduled_at, t.status, t.car_id, b.name AS brand, c.model, u.name AS customer
     FROM test_drives t
     JOIN cars c ON c.id = t.car_id
     JOIN brands b ON b.id = c.brand_id
     JOIN users u ON u.id = t.user_id
     ${isCustomer ? 'WHERE t.user_id = $1' : ''}
     ORDER BY t.scheduled_at DESC`,
    isCustomer ? [req.user.id] : []
  );
  res.json(result.rows);
});

// Staff approves / rejects / completes
router.patch('/:id/status', allow('admin', 'staff'), validate(z.object({ status: z.enum(['approved', 'rejected', 'completed']) })), async (req, res) => {
  const result = await pool.query('UPDATE test_drives SET status = $1 WHERE id = $2 RETURNING user_id, car_id', [req.body.status, req.params.id]);
  if (!result.rowCount) throw new HttpError(404, 'Test drive not found');
  const car = (await pool.query('SELECT model FROM cars WHERE id = $1', [result.rows[0].car_id])).rows[0];
  await notify(result.rows[0].user_id, `Your test drive for ${car.model} is now ${req.body.status}.`);
  res.json({ message: 'Updated' });
});

// Customer cancels own test drive
router.patch('/:id/cancel', allow('customer'), async (req, res) => {
  const result = await pool.query(
    "UPDATE test_drives SET status = 'cancelled' WHERE id = $1 AND user_id = $2 AND status IN ('pending', 'approved') RETURNING id",
    [req.params.id, req.user.id]
  );
  if (!result.rowCount) throw new HttpError(404, 'Test drive not found or cannot be cancelled');
  res.json({ message: 'Cancelled' });
});

module.exports = router;
