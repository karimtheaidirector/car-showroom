const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { HttpError } = require('../utils/httpError');
const { notify, notifyStaff } = require('../services/notify');

router.use(auth);

// Customer buys a car. Order + car status change happen in ONE transaction.
router.post('/', allow('customer'), validate(z.object({ carId: z.coerce.number().int().positive() })), async (req, res) => {
  const { order, car } = await pool.withTransaction(async (db) => {
    // FOR UPDATE locks the row, so two customers cannot buy the same car at the same moment
    const car = (await db.query('SELECT id, model, price, status FROM cars WHERE id = $1 FOR UPDATE', [req.body.carId])).rows[0];
    if (!car) throw new HttpError(404, 'Car not found');
    if (car.status !== 'available') throw new HttpError(409, 'This car is not available');

    const order = (
      await db.query('INSERT INTO orders (user_id, car_id, price) VALUES ($1, $2, $3) RETURNING *', [req.user.id, car.id, car.price])
    ).rows[0];
    await db.query("UPDATE cars SET status = 'reserved' WHERE id = $1", [car.id]);
    return { order, car };
  });

  await notifyStaff(`New order for ${car.model}`);
  res.status(201).json(order);
});

// Customer sees own orders, staff/admin see all
router.get('/', async (req, res) => {
  const isCustomer = req.user.role === 'customer';
  const result = await pool.query(
    `SELECT o.id, o.price::float AS price, o.status, o.created_at, o.car_id, b.name AS brand, c.model, u.name AS customer
     FROM orders o
     JOIN cars c ON c.id = o.car_id
     JOIN brands b ON b.id = c.brand_id
     JOIN users u ON u.id = o.user_id
     ${isCustomer ? 'WHERE o.user_id = $1' : ''}
     ORDER BY o.created_at DESC`,
    isCustomer ? [req.user.id] : []
  );
  res.json(result.rows);
});

// Staff confirms (car becomes SOLD) or cancels (car becomes AVAILABLE again)
router.patch('/:id/status', allow('admin', 'staff'), validate(z.object({ status: z.enum(['confirmed', 'cancelled']) })), async (req, res) => {
  const order = await pool.withTransaction(async (db) => {
    const order = (await db.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [req.params.id])).rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.status !== 'pending') throw new HttpError(409, 'Only pending orders can be changed');

    await db.query('UPDATE orders SET status = $1 WHERE id = $2', [req.body.status, order.id]);
    const carStatus = req.body.status === 'confirmed' ? 'sold' : 'available';
    await db.query('UPDATE cars SET status = $1 WHERE id = $2', [carStatus, order.car_id]);
    return order;
  });

  await notify(order.user_id, `Your order #${order.id} was ${req.body.status}.`);
  res.json({ message: 'Updated' });
});

// Customer cancels own pending order
router.patch('/:id/cancel', allow('customer'), async (req, res) => {
  await pool.withTransaction(async (db) => {
    const result = await db.query(
      "UPDATE orders SET status = 'cancelled' WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING car_id",
      [req.params.id, req.user.id]
    );
    if (!result.rowCount) throw new HttpError(404, 'Order not found or cannot be cancelled');
    await db.query("UPDATE cars SET status = 'available' WHERE id = $1", [result.rows[0].car_id]);
  });
  res.json({ message: 'Cancelled' });
});

module.exports = router;
