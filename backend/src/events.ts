import { Router } from 'express';
import { pool } from './db';
import { requireAdmin } from './auth';
import { HttpError, parseId, wrap } from './errors';
import { processEventRefunds } from './payments';
import { inTransaction } from './bookings';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];
/** Column list shared by every event query; maps DB names to the API's camelCase. */
export const EVENT_COLS = `id, code, name, venue, category, description, starts_at AS "dateTime", price::float8 AS price, seats_available AS "seatsAvailable", status`;

/** Validates an event payload and returns DB-ready values. */
function parseEvent(b: any) {
  const text = (v: unknown, label: string) => {
    if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `${label} is required`);
    return v.trim();
  };
  const code = text(b?.code, 'Event code'), name = text(b?.name, 'Name'), venue = text(b?.venue, 'Venue');
  const description = typeof b?.description === 'string' ? b.description : (b?.description ?? null);
  if (!CATEGORIES.includes(b?.category)) throw new HttpError(400, `Category must be one of: ${CATEGORIES.join(', ')}`);
  const startsAt = new Date(b?.dateTime);
  if (isNaN(startsAt.getTime())) throw new HttpError(400, 'A valid date and time is required');
  if (typeof b.price !== 'number' || !(b.price >= 0)) throw new HttpError(400, 'Price must be a number, 0 or more');
  if (!Number.isInteger(b.seatsAvailable) || b.seatsAvailable < 0) throw new HttpError(400, 'Seats must be a whole number, 0 or more');
  return [code, name, venue, b.category, description, startsAt.toISOString(), b.price, b.seatsAvailable];
}

const rethrowDuplicate = (err: any): never => {
  if (err.code === '23505') throw new HttpError(409, 'Event code already exists');
  throw err;
};

export const eventsRouter = Router();

eventsRouter.get('/events', wrap(async (_req, res) => {
  const r = await pool.query(`SELECT ${EVENT_COLS} FROM events WHERE status = 'UPCOMING' AND starts_at > now() ORDER BY starts_at`);
  res.json(r.rows);
}));

eventsRouter.get('/events/search', wrap(async (req, res) => {
  const q = req.query as Record<string, string>;
  const where = ['status = \'UPCOMING\'', 'starts_at > now()'];
  const args: unknown[] = [];
  const add = (sql: string, v: unknown) => { args.push(v); where.push(sql.replace('?', `$${args.length}`)); };
  const day = (v: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, 'Dates must be YYYY-MM-DD'); return v; };
  const num = (v: string) => { if (isNaN(Number(v))) throw new HttpError(400, 'Prices must be numbers'); return Number(v); };

  if (q.name) add('name ILIKE ?', `%${q.name}%`);
  if (q.venue) add('venue ILIKE ?', `%${q.venue}%`);
  if (q.category) add('category = ?', q.category);
  if (q.dateFrom) add('starts_at >= ?::date', day(q.dateFrom));
  if (q.dateTo) add('starts_at < (?::date + 1)', day(q.dateTo));
  if (q.minPrice) add('price >= ?', num(q.minPrice));
  if (q.maxPrice) add('price <= ?', num(q.maxPrice));

  const r = await pool.query(`SELECT ${EVENT_COLS} FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at`, args);
  res.json(r.rows);
}));

eventsRouter.post('/events', requireAdmin, wrap(async (req, res) => {
  const v = parseEvent(req.body);
  try {
    const r = await pool.query(
      `INSERT INTO events (code, name, venue, category, description, starts_at, price, seats_available, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'UPCOMING') RETURNING ${EVENT_COLS}`, v);
    res.status(201).json(r.rows[0]);
  } catch (err) { rethrowDuplicate(err); }
}));

eventsRouter.put('/events/:id', requireAdmin, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const v = parseEvent(req.body);
  try {
    const check = await pool.query('SELECT status FROM events WHERE id = $1', [id]);
    if (!check.rowCount) throw new HttpError(404, 'Event not found');
    if (check.rows[0].status !== 'UPCOMING') throw new HttpError(400, 'Only UPCOMING events can be edited');
    
    const r = await pool.query(
      `UPDATE events SET code=$1, name=$2, venue=$3, category=$4, description=$5, starts_at=$6, price=$7, seats_available=$8
       WHERE id=$9 RETURNING ${EVENT_COLS}`, [...v, id]);
    if (!r.rowCount) throw new HttpError(404, 'Event not found');
    res.json(r.rows[0]);
  } catch (err) { rethrowDuplicate(err); }
}));

eventsRouter.delete('/events/:id', requireAdmin, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const check = await pool.query('SELECT status FROM events WHERE id = $1', [id]);
  if (!check.rowCount) throw new HttpError(404, 'Event not found');
  if (check.rows[0].status !== 'UPCOMING') throw new HttpError(400, 'Only UPCOMING events can be deleted');
  
  const r = await pool.query('DELETE FROM events WHERE id = $1', [id]);
  if (!r.rowCount) throw new HttpError(404, 'Event not found');
  res.json({ message: 'Event deleted' });
}));

/**
 * Cancel an UPCOMING event that has bookings.
 * Sets event status to CANCELLED and processes refunds for all paid bookings.
 * Must run in a transaction to keep event and bookings in sync.
 */
eventsRouter.post('/events/:id/cancel', requireAdmin, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await inTransaction(async (c) => {
    const ev = await c.query('SELECT status FROM events WHERE id = $1', [id]);
    if (!ev.rowCount) throw new HttpError(404, 'Event not found');
    if (ev.rows[0].status !== 'UPCOMING') throw new HttpError(400, 'Only UPCOMING events can be cancelled');
    if (ev.rows[0].status === 'CANCELLED') throw new HttpError(400, 'Event is already cancelled');

    // Count bookings and total refund amount before cancelling
    const bookings = await c.query(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM(total_price), 0)::float8 AS total
       FROM bookings WHERE event_id = $1 AND status = 'confirmed' AND payment_status = 'paid'`,
      [id]
    );
    const { count, total } = bookings.rows[0];

    await c.query(`UPDATE events SET status = 'CANCELLED' WHERE id = $1`, [id]);
    const refunds = await processEventRefunds(c, id);
    return { count, total: total || 0, refunds };
  });
  res.json({ message: 'Event cancelled and refunds processed', ...result });
}));

// Atomic increment: safe even if bookings are happening at the same moment.
eventsRouter.post('/events/:id/add-seats', requireAdmin, wrap(async (req, res) => {
  const id = parseId(req.params.id);
    const check = await pool.query('SELECT status, starts_at FROM events WHERE id = $1', [id]);
    if (!check.rowCount) throw new HttpError(404, 'Event not found');
    if (check.rows[0].status !== 'UPCOMING') throw new HttpError(400, 'Seats can only be added to UPCOMING events');
    if (new Date(check.rows[0].starts_at) <= new Date()) throw new HttpError(400, 'Seats cannot be added to an event that has already started');

  const seats = req.body?.seats;
  if (!Number.isInteger(seats) || seats < 1) throw new HttpError(400, 'Seats must be a whole number of at least 1');
  const r = await pool.query(
    `UPDATE events SET seats_available = seats_available + $2 WHERE id = $1 RETURNING ${EVENT_COLS}`,
    [id, seats]);
  if (!r.rowCount) throw new HttpError(404, 'Event not found');
  res.json(r.rows[0]);
}));

/**
 * Get bookings for an event (admin only).
 * Returns confirmed, paid bookings that would be refunded if event is cancelled.
 */
eventsRouter.get('/events/:id/bookings', requireAdmin, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const check = await pool.query('SELECT status FROM events WHERE id = $1', [id]);
  if (!check.rowCount) throw new HttpError(404, 'Event not found');

  const r = await pool.query(
    `SELECT COUNT(*)::int AS count, COALESCE(SUM(total_price), 0)::float8 AS total
     FROM bookings WHERE event_id = $1 AND status = 'confirmed' AND payment_status = 'paid'`,
    [id]
  );
  res.json(r.rows[0]);
}));
