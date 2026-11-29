const router = require('express').Router();
const { pool } = require('../db');
const { ApiError, asyncHandler } = require('../utils/errors');
const { toId, check, checkWindow } = require('../utils/validate');

const BAY_TYPES = ['General', 'Body Repair', 'Wheel Alignment'];
const createRules = {
  name:    { required: true, type: 'string', max: 30 },
  type:    { required: true, type: 'string', oneOf: BAY_TYPES },
  hourly_rate: { required: true, type: 'number' },
  branch:      { required: true, type: 'string', max: 50 },
  status:      { type: 'string', oneOf: ['ACTIVE', 'MAINTENANCE'] },
};
const updateRules = Object.fromEntries(
  Object.entries(createRules).map(([k, r]) => [k, { ...r, required: false }])
);

async function findBay(id) {
  const [rows] = await pool.query('SELECT * FROM bays WHERE bay_id = ?', [id]);
  if (!rows.length) throw new ApiError(404, 'Bay not found');
  return rows[0];
}

// GET /api/bays?branch=Kandy
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = req.query.branch
    ? await pool.query('SELECT * FROM bays WHERE branch = ? ORDER BY bay_id', [req.query.branch])
    : await pool.query('SELECT * FROM bays ORDER BY bay_id');
  res.json(rows);
}));

// GET /api/bays/available?start_time=...&end_time=...  (declared before /:id)
router.get('/available', asyncHandler(async (req, res) => {
  const d = check({
    start_time: { required: true, type: 'datetime' },
    end_time:   { required: true, type: 'datetime' },
    branch:   { type: 'string', max: 50 },
  }, req.query);
  checkWindow(d.start_time, d.end_time);
  // A bay is free when no active booking overlaps: existing.start < new.end AND existing.end > new.start
  const params = [d.end_time, d.start_time];
  let sql = `SELECT s.* FROM bays s
              WHERE s.status = 'ACTIVE'
                AND NOT EXISTS (
                  SELECT 1 FROM bookings b
                   WHERE b.bay_id = s.bay_id
                     AND b.status IN ('SCHEDULED','IN_PROGRESS')
                     AND b.start_time < ? AND b.end_time > ?)`;
  if (d.branch) { sql += ' AND s.branch = ?'; params.push(d.branch); }
  const [rows] = await pool.query(sql + ' ORDER BY s.bay_id', params);
  res.json(rows);
}));

// GET /api/bays/:id
router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await findBay(toId(req.params.id)));
}));

// POST /api/bays
router.post('/', asyncHandler(async (req, res) => {
  const d = check(createRules, req.body);
  const [r] = await pool.query(
    'INSERT INTO bays (name, type, hourly_rate, branch, status) VALUES (?, ?, ?, ?, ?)',
    [d.name, d.type, d.hourly_rate, d.branch, d.status || 'ACTIVE']);
  res.status(201).json({ message: 'Bay created', bay: await findBay(r.insertId) });
}));

// PUT /api/bays/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  await findBay(id);
  const d = check(updateRules, req.body);
  const cols = Object.keys(d);
  if (!cols.length) throw new ApiError(422, 'Validation failed', { body: 'Send at least one field to update' });
  await pool.query(`UPDATE bays SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE bay_id = ?`,
    [...cols.map(c => d[c]), id]);
  res.json({ message: 'Bay updated', bay: await findBay(id) });
}));

// DELETE /api/bays/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  await findBay(id);
  await pool.query('DELETE FROM bays WHERE bay_id = ?', [id]);
  res.json({ message: 'Bay deleted' });
}));

module.exports = router;
