// Numbers for the admin/staff dashboard charts
const router = require('express').Router();
const pool = require('../db');
const { auth, allow } = require('../middleware/auth');

router.get('/stats', auth, allow('admin', 'staff'), async (req, res) => {
  const totals = (
    await pool.query(`SELECT
      (SELECT COUNT(*)::int FROM users) AS users,
      (SELECT COUNT(*)::int FROM cars) AS cars,
      (SELECT COUNT(*)::int FROM orders WHERE status = 'pending') AS "pendingOrders",
      (SELECT COUNT(*)::int FROM test_drives WHERE status = 'pending') AS "pendingTestDrives",
      (SELECT COUNT(*)::int FROM support_tickets WHERE status = 'open') AS "openTickets",
      (SELECT COALESCE(SUM(price), 0)::float FROM orders WHERE status = 'confirmed') AS revenue`)
  ).rows[0];

  const carsByStatus = (await pool.query('SELECT status AS name, COUNT(*)::int AS count FROM cars GROUP BY status ORDER BY status')).rows;

  const carsByBrand = (
    await pool.query(`SELECT b.name, COUNT(c.id)::int AS count FROM brands b
      LEFT JOIN cars c ON c.brand_id = b.id GROUP BY b.name ORDER BY count DESC, b.name`)
  ).rows;

  const ordersByMonth = (
    await pool.query(`SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COUNT(*)::int AS orders
      FROM orders GROUP BY 1 ORDER BY 1 DESC LIMIT 6`)
  ).rows.reverse();

  res.json({ totals, carsByStatus, carsByBrand, ordersByMonth });
});

module.exports = router;
