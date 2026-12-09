// Background job (runs by itself every hour): cancels pending test drives whose time has passed
const cron = require('node-cron');
const pool = require('./db');
const { notify } = require('./services/notify');

async function expireOldTestDrives() {
  const result = await pool.query(
    "UPDATE test_drives SET status = 'cancelled' WHERE status = 'pending' AND scheduled_at < now() RETURNING user_id"
  );
  for (const row of result.rows) {
    await notify(row.user_id, 'Your pending test drive request expired and was cancelled.');
  }
  return result.rowCount;
}

function startJobs() {
  cron.schedule('0 * * * *', expireOldTestDrives); // minute 0 of every hour
}

module.exports = { startJobs, expireOldTestDrives };
