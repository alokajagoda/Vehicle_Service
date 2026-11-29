const { ApiError } = require('./errors');

const DT_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

function toId(value, name = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(422, `${name} must be a positive integer`);
  return n;
}

/** Accepts "YYYY-MM-DD HH:MM[:SS]" or ISO "T" form; returns "YYYY-MM-DD HH:MM:SS" or null. */
function normalizeDateTime(value) {
  if (typeof value !== 'string' || !DT_RE.test(value.trim())) return null;
  let s = value.trim().replace('T', ' ');
  if (s.length === 16) s += ':00';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 19).replace('T', ' ') !== s) return null;
  return s;
}

const asMs = (s) => new Date(s.replace(' ', 'T') + 'Z').getTime();

/** Validates body against rules; throws one 422 listing every problem. */
function check(rules, body) {
  const errors = {};
  const out = {};
  for (const [field, rule] of Object.entries(rules)) {
    let v = body ? body[field] : undefined;
    if (v === undefined || v === null || v === '') {
      if (rule.required) errors[field] = `${field} is required`;
      continue;
    }
    if (rule.type === 'string') {
      if (typeof v !== 'string') { errors[field] = `${field} must be text`; continue; }
      v = v.trim();
      if (rule.max && v.length > rule.max) { errors[field] = `${field} must be at most ${rule.max} characters`; continue; }
      if (rule.pattern && !rule.pattern.test(v)) { errors[field] = rule.msg || `${field} is invalid`; continue; }
      if (rule.oneOf && !rule.oneOf.includes(v)) { errors[field] = `${field} must be one of: ${rule.oneOf.join(', ')}`; continue; }
    } else if (rule.type === 'int') {
      v = Number(v);
      if (!Number.isInteger(v)) { errors[field] = `${field} must be a whole number`; continue; }
      if (rule.min !== undefined && v < rule.min) { errors[field] = `${field} must be at least ${rule.min}`; continue; }
      if (rule.max !== undefined && v > rule.max) { errors[field] = `${field} must be at most ${rule.max}`; continue; }
    } else if (rule.type === 'number') {
      v = Number(v);
      if (!Number.isFinite(v) || v <= 0) { errors[field] = `${field} must be a positive number`; continue; }
    } else if (rule.type === 'datetime') {
      v = normalizeDateTime(v);
      if (!v) { errors[field] = `${field} must be a valid date-time like 2026-12-10 09:00`; continue; }
    }
    out[field] = v;
  }
  if (Object.keys(errors).length) throw new ApiError(422, 'Validation failed', errors);
  return out;
}

/** Business rules for a booking window. Returns duration in hours. */
function checkWindow(start, end) {
  const hours = (asMs(end) - asMs(start)) / 3600000;
  if (hours <= 0) throw new ApiError(422, 'Validation failed', { end_time: 'end_time must be after start_time' });
  if (hours > 12) throw new ApiError(422, 'Validation failed', { end_time: 'A single booking cannot exceed 12 hours' });
  return hours;
}

module.exports = { toId, check, checkWindow, normalizeDateTime, asMs };
