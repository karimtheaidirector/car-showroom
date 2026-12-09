const router = require('express').Router();
const pool = require('../db');
const { auth } = require('../middleware/auth');

router.use(auth);

router.get('/', async (req, res) => {
  const result = await pool.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 20', [req.user.id]);
  res.json(result.rows);
});

router.patch('/read-all', async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
  res.json({ message: 'Done' });
});

module.exports = router;
