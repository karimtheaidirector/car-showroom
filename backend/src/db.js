// One shared PostgreSQL connection pool used by the whole app
const { Pool } = require('pg');
require('./config'); // makes sure the .env file is loaded before we read DATABASE_URL

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Cloud databases (Neon, Supabase...) need SSL. Set DB_SSL=true there.
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Runs several queries as ONE unit: either all succeed (COMMIT) or none (ROLLBACK)
pool.withTransaction = async (work) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

module.exports = pool;
