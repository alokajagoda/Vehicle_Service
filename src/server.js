require('dotenv').config();
const express = require('express');
const { pool } = require('./db');
const { ApiError } = require('./utils/errors');

const app = express();
app.use(express.json());

app.get('/', (req, res) => res.json({ service: 'Vehicle Service Management API', status: 'running' }));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/bays', require('./routes/bays'));
app.use('/api/bookings', require('./routes/bookings'));

// Unknown route
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Central exception handling: the API always returns clear JSON, never a crash page
app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    const body = { error: err.message };
    if (err.details) body.errors = err.details;
    return res.status(err.status).json(body);
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A record with the same unique value already exists' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ error: 'Cannot delete: this record is used by existing bookings' });
  if (err.code === 'ER_LOCK_DEADLOCK' || err.code === 'ER_LOCK_WAIT_TIMEOUT') {
    return res.status(503).json({ error: 'The system is busy, please try again' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT || 3000);
pool.query('SELECT 1')
  .then(() => app.listen(port, () => console.log(`API running on http://127.0.0.1:${port}`)))
  .catch((e) => { console.error('Cannot connect to the database:', e.message); process.exit(1); });
