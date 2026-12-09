const router = require('express').Router();
const pool = require('../db');
const { auth } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');
const { CAR_FIELDS, CAR_JOINS } = require('../utils/sql');

router.use(auth); // every favorites route needs login

router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT ${CAR_FIELDS} ${CAR_JOINS} JOIN favorites f ON f.car_id = c.id WHERE f.user_id = $1 ORDER BY c.model`,
    [req.user.id]
  );
  res.json(result.rows);
});

router.post('/:carId', async (req, res) => {
  const car = await pool.query('SELECT id FROM cars WHERE id = $1', [req.params.carId]);
  if (!car.rowCount) throw new HttpError(404, 'Car not found');
  await pool.query('INSERT INTO favorites (user_id, car_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user.id, req.params.carId]);
  res.status(201).json({ message: 'Added to favorites' });
});

router.delete('/:carId', async (req, res) => {
  await pool.query('DELETE FROM favorites WHERE user_id = $1 AND car_id = $2', [req.user.id, req.params.carId]);
  res.json({ message: 'Removed from favorites' });
});

module.exports = router;
