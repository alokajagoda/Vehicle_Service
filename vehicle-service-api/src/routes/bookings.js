const router = require('express').Router();
const { pool, withTransaction } = require('../db');
const { ApiError, asyncHandler } = require('../utils/errors');
const { toId, check, checkWindow, asMs } = require('../utils/validate');

const SERVICE_TYPES = ['Oil Change', 'Full Service', 'Brake Inspection', 'Wheel Alignment',
  'Tyre Replacement', 'Battery Replacement', 'Body Repair', 'AC Service', 'Engine Diagnostics'];

const createRules = {
  vehicle_id:   { required: true, type: 'int', min: 1 },
  bay_id:       { required: true, type: 'int', min: 1 },
  service_type: { required: true, type: 'string', oneOf: SERVICE_TYPES },
  start_time:     { required: true, type: 'datetime' },
  end_time:       { required: true, type: 'datetime' },
  notes:        { type: 'string', max: 255 },
};
const rescheduleRules = {
  service_type: { type: 'string', oneOf: SERVICE_TYPES },
  start_time:     { type: 'datetime' },
  end_time:       { type: 'datetime' },
  notes:        { type: 'string', max: 255 },
};

// Allowed status changes (a simple state machine)
const TRANSITIONS = {
  SCHEDULED:   ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED:   [],
  CANCELLED:   [],
};


function mustBeInFuture(start) {
  if (asMs(start) <= Date.now()) {
    throw new ApiError(422, 'Validation failed', { start_time: 'start_time must be in the future' });
  }
}

/**
 * Overlap rule (temporal): existing.start_time < new.end_time AND existing.end_time > new.start_time
 * Only SCHEDULED / IN_PROGRESS bookings block a time slot.
 */
async function hasOverlap(conn, column, id, start, end, ignoreId = null) {
  const [rows] = await conn.query(
    `SELECT id FROM bookings
      WHERE ${column} = ? AND status IN ('SCHEDULED','IN_PROGRESS')
        AND start_time < ? AND end_time > ?
        AND id <> ?
      LIMIT 1`, [id, end, start, ignoreId || 0]);
  return rows.length > 0;
}

const money = (n) => Math.round(n * 100) / 100;

async function loadBooking(id) {
  const [rows] = await pool.query(
    `SELECT b.*, v.plate, v.owner_name, s.name AS bay_name, s.branch
       FROM bookings b
       JOIN vehicles v ON v.vehicle_id = b.vehicle_id
       JOIN bays s ON s.bay_id = b.bay_id
      WHERE b.id = ?`, [id]);
  if (!rows.length) throw new ApiError(404, 'Booking not found');
  return rows[0];
}

// GET /api/bookings?vehicle_id=&bay_id=&status=&date=YYYY-MM-DD
router.get('/', asyncHandler(async (req, res) => {
  const where = []; const params = [];
  if (req.query.vehicle_id) { where.push('b.vehicle_id = ?'); params.push(toId(req.query.vehicle_id, 'vehicle_id')); }
  if (req.query.bay_id)     { where.push('b.bay_id = ?');     params.push(toId(req.query.bay_id, 'bay_id')); }
  if (req.query.status) {
    if (!Object.keys(TRANSITIONS).includes(req.query.status)) throw new ApiError(422, 'status must be one of: ' + Object.keys(TRANSITIONS).join(', '));
    where.push('b.status = ?'); params.push(req.query.status);
  }
  if (req.query.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) throw new ApiError(422, 'date must be YYYY-MM-DD');
    where.push('DATE(b.start_time) = ?'); params.push(req.query.date);
  }
  const [rows] = await pool.query(
    `SELECT b.*, v.plate, s.name AS bay_name, s.branch
       FROM bookings b
       JOIN vehicles v ON v.vehicle_id = b.vehicle_id
       JOIN bays s ON s.bay_id = b.bay_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY b.start_time`, params);
  res.json(rows);
}));

// GET /api/bookings/:id
router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await loadBooking(toId(req.params.id)));
}));

// POST /api/bookings  -> Transaction 1: create a service booking
router.post('/', asyncHandler(async (req, res) => {
  const d = check(createRules, req.body);
  const hours = checkWindow(d.start_time, d.end_time);
  mustBeInFuture(d.start_time);

  const bookingId = await withTransaction(async (conn) => {
    // 1. Lock the bay row (then the vehicle row). Other bookings for this bay wait here.
    const [bays] = await conn.query('SELECT * FROM bays WHERE bay_id = ? FOR UPDATE', [d.bay_id]);
    if (!bays.length) throw new ApiError(404, 'Bay not found');
    if (bays[0].status !== 'ACTIVE') throw new ApiError(409, 'Bay is under maintenance');
    const [vehicles] = await conn.query('SELECT vehicle_id FROM vehicles WHERE vehicle_id = ? FOR UPDATE', [d.vehicle_id]);
    if (!vehicles.length) throw new ApiError(404, 'Vehicle not found');

    // 2. Check for clashes
    if (await hasOverlap(conn, 'bay_id', d.bay_id, d.start_time, d.end_time)) {
      throw new ApiError(409, 'Bay already booked for this time');
    }
    if (await hasOverlap(conn, 'vehicle_id', d.vehicle_id, d.start_time, d.end_time)) {
      throw new ApiError(409, 'Vehicle already has a service booked for this time');
    }

    // 3. Calculate cost and insert
    const cost = money(hours * Number(bays[0].hourly_rate));
    const [r] = await conn.query(
      `INSERT INTO bookings (vehicle_id, bay_id, service_type, start_time, end_time, cost, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED', ?)`,
      [d.vehicle_id, d.bay_id, d.service_type, d.start_time, d.end_time, cost, d.notes || null]);
    return r.insertId;
  });
  res.status(201).json({ message: 'Booking created', booking: await loadBooking(bookingId) });
}));

// PUT /api/bookings/:id  -> Transaction 2: reschedule / edit a booking
router.put('/:id', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const d = check(rescheduleRules, req.body);
  if (!Object.keys(d).length) throw new ApiError(422, 'Validation failed', { body: 'Send at least one field to update' });
  const first = await loadBooking(id); // plain read, only to learn bay_id / vehicle_id

  await withTransaction(async (conn) => {
    // Same lock order everywhere: bay -> vehicle -> booking (prevents deadlocks)
    const [bays] = await conn.query('SELECT * FROM bays WHERE bay_id = ? FOR UPDATE', [first.bay_id]);
    await conn.query('SELECT vehicle_id FROM vehicles WHERE vehicle_id = ? FOR UPDATE', [first.vehicle_id]);
    const [rows] = await conn.query('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [id]);
    const cur = rows[0];
    if (!cur) throw new ApiError(404, 'Booking not found');
    if (cur.status !== 'SCHEDULED') throw new ApiError(409, `Only SCHEDULED bookings can be changed (this one is ${cur.status})`);

    const start = d.start_time || cur.start_time;
    const end = d.end_time || cur.end_time;
    const hours = checkWindow(start, end);
    if (d.start_time) mustBeInFuture(start);

    if (await hasOverlap(conn, 'bay_id', cur.bay_id, start, end, id)) throw new ApiError(409, 'Bay already booked for this time');
    if (await hasOverlap(conn, 'vehicle_id', cur.vehicle_id, start, end, id)) throw new ApiError(409, 'Vehicle already has a service booked for this time');

    await conn.query(
      `UPDATE bookings SET service_type = ?, start_time = ?, end_time = ?, cost = ?, notes = ?
        WHERE id = ?`,
      [d.service_type || cur.service_type, start, end, money(hours * Number(bays[0].hourly_rate)),
       d.notes !== undefined ? d.notes : cur.notes, id]);
  });
  res.json({ message: 'Booking updated', booking: await loadBooking(id) });
}));

// PATCH /api/bookings/:id/status  -> Transaction 3: start / complete / cancel
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const id = toId(req.params.id);
  const { status } = check({ status: { required: true, type: 'string', oneOf: Object.keys(TRANSITIONS) } }, req.body);
  const first = await loadBooking(id);

  await withTransaction(async (conn) => {
    await conn.query('SELECT bay_id FROM bays WHERE bay_id = ? FOR UPDATE', [first.bay_id]);
    const [rows] = await conn.query('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [id]);
    const cur = rows[0];
    if (!cur) throw new ApiError(404, 'Booking not found');
    if (!TRANSITIONS[cur.status].includes(status)) {
      throw new ApiError(409, `Cannot change status from ${cur.status} to ${status}`);
    }
    await conn.query('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
  });
  res.json({ message: `Booking ${status.toLowerCase().replace('_', ' ')}`, booking: await loadBooking(id) });
}));

module.exports = router;
