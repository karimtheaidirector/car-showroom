// Saves a notification in the database AND pushes it live through the WebSocket
const pool = require('../db');
const { emitToUser } = require('../socket');

async function notify(userId, message) {
  const result = await pool.query('INSERT INTO notifications (user_id, message) VALUES ($1, $2) RETURNING *', [userId, message]);
  emitToUser(userId, 'notification', result.rows[0]);
}

async function notifyStaff(message) {
  const staff = await pool.query("SELECT id FROM users WHERE role IN ('admin', 'staff')");
  for (const user of staff.rows) await notify(user.id, message);
}

module.exports = { notify, notifyStaff };
