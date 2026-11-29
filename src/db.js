require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'service_db',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // return DATETIME as plain strings (no timezone shifting)
});

/**
 * Runs fn(conn) inside one database transaction.
 * COMMIT if fn finishes, ROLLBACK if fn throws (Atomicity).
 * READ COMMITTED is used so that, after a row lock is released, the next
 * transaction sees the other transaction's newly committed bookings.
 */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, withTransaction };
