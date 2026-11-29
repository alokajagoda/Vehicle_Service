const router = require('express').Router();
const { pool } = require('../db');
const { ApiError, asyncHandler } = require('../utils/errors');
const { toId, check } = require('../utils/validate');

const thisYear = new Date().getFullYear();

const createRules = {
  plate:       { required: true, type: 'string', max: 15, pattern: /^[A-Za-z0-9 -]{3,15}$/, msg: 'plate must be 3-15 letters, digits, spaces or dashes' },
  make:             { required: true, type: 'string', max: 40 },
  model:            { required: true, type: 'string', max: 40 },
  year: { required: true, type: 'int', min: 1980, max: thisYear + 1 },
  owner_name:       { required: true, type: 'string', max: 100 },
  owner_phone:      { type: 'string', max: 20, pattern: /^[0-9+ -]{7,20}$/, msg: 'owner_phone is not a valid phone number' },
  owner_email:      { type: 'string', max: 100, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, msg: 'owner_email must be a valid email address' },
};
const updateRules = Object.fromEntries(
  Object.entries(createRules).map(([k, r]) => [k, { ...r, required: false }])
);

async function findVehicle(id) {
  const [rows] = await pool.query('SELECT * FROM vehicles WHERE vehicle_id = ?', [id]);
  if (!rows.length) throw new ApiError(404, 'Vehicle not found');
  return rows[0];
}

// GET /api/vehicles
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM vehicles ORDER BY vehicle_id');
  res.json(rows);
}));

// GET /api/vehicles/:id
router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await findVehicle(toId(req.params.id)));
}));

// GET /api/vehicles/:id/history  -> service history (temporal query, newest first)
router.get('/:id/history', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const vehicle = await findVehicle(id);
  const [history] = await pool.query(
    `SELECT b.id, b.service_type, b.start_time, b.end_time, b.cost,
            b.status, s.name AS bay_name, s.branch, b.created_at
       FROM bookings b
       JOIN bays s ON s.bay_id = b.bay_id
      WHERE b.vehicle_id = ?
      ORDER BY b.start_time DESC`, [id]);
  const total = history.filter(h => h.status === 'COMPLETED')
    .reduce((sum, h) => sum + Number(h.cost), 0);
  res.json({ vehicle, total_spent_on_completed_services: total.toFixed(2), history });
}));

// POST /api/vehicles
router.post('/', asyncHandler(async (req, res) => {
  const d = check(createRules, req.body);
  const [r] = await pool.query(
    `INSERT INTO vehicles (plate, make, model, year, owner_name, owner_phone, owner_email)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [d.plate.toUpperCase(), d.make, d.model, d.year, d.owner_name, d.owner_phone || null, d.owner_email || null]);
  res.status(201).json({ message: 'Vehicle registered', vehicle: await findVehicle(r.insertId) });
}));

// PUT /api/vehicles/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  await findVehicle(id);
  const d = check(updateRules, req.body);
  if (d.plate) d.plate = d.plate.toUpperCase();
  const cols = Object.keys(d);
  if (!cols.length) throw new ApiError(422, 'Validation failed', { body: 'Send at least one field to update' });
  await pool.query(`UPDATE vehicles SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE vehicle_id = ?`,
    [...cols.map(c => d[c]), id]);
  res.json({ message: 'Vehicle updated', vehicle: await findVehicle(id) });
}));

// DELETE /api/vehicles/:id  (blocked by the foreign key if the vehicle has bookings)
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  await findVehicle(id);
  await pool.query('DELETE FROM vehicles WHERE vehicle_id = ?', [id]);
  res.json({ message: 'Vehicle deleted' });
}));

module.exports = router;
