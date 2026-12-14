import { Router } from 'express';
import { PoolClient } from 'pg';
import { pool } from './db';
import { HttpError, parseId, wrap } from './errors';
import { newPaymentRef, parsePaymentMethod } from './payments';

/** Runs fn inside a transaction, rolling back on any error. */
export async function inTransaction<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}

const BOOKING_COLS = `id, event_id AS "eventId", tickets, total_price::float8 AS "totalPrice", booked_at AS "bookedAt", status,
  payment_method AS "paymentMethod", payment_ref AS "paymentRef", payment_status AS "paymentStatus",
  refund_status AS "refundStatus", refund_amount::float8 AS "refundAmount"`;

export const bookingsRouter = Router();

/**
 * Booking is ONE conditional UPDATE. Postgres row-locks the event, so concurrent
 * requests are serialised and each re-checks "seats_available >= tickets" against
 * the committed value. Two users can therefore never get the same last seat.
 */
bookingsRouter.post('/events/:id/book', wrap(async (req, res) => {
  const eventId = parseId(req.params.id);
  const tickets = req.body?.tickets;
  if (!Number.isInteger(tickets) || tickets < 1) throw new HttpError(400, 'Tickets must be a whole number of at least 1');
  const method = parsePaymentMethod(req.body?.paymentMethod); // validated before any seat is touched

  const booking = await inTransaction(async (c) => {
    const upd = await c.query(
      `UPDATE events SET seats_available = seats_available - $2
       WHERE id = $1 AND status = 'UPCOMING' AND starts_at > now() AND seats_available >= $2
       RETURNING price::float8 AS price`, [eventId, tickets]);

    if (!upd.rowCount) { // Work out why, so the client gets a precise error.
      const e = (await c.query('SELECT starts_at, seats_available, status FROM events WHERE id = $1', [eventId])).rows[0];
      if (!e) throw new HttpError(404, 'Event not found');
      if (e.status !== 'UPCOMING') throw new HttpError(400, 'This event is not available for booking');
      if (new Date(e.starts_at) <= new Date()) throw new HttpError(400, 'This event has already started');
      throw new HttpError(409, `Only ${e.seats_available} seat(s) available`);
    }
    const ins = await c.query(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price, payment_method, payment_ref)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${BOOKING_COLS}`,
      [req.user!.id, eventId, tickets, upd.rows[0].price * tickets, method, newPaymentRef()]); // price captured at booking time
    return ins.rows[0];
  });
  res.status(201).json(booking);
}));

bookingsRouter.get('/bookings/me', wrap(async (req, res) => {
  const r = await pool.query(
    `SELECT b.id, b.tickets, b.total_price::float8 AS "totalPrice", b.booked_at AS "bookedAt", b.status,
            b.payment_method AS "paymentMethod", b.payment_ref AS "paymentRef", b.payment_status AS "paymentStatus",
            b.refund_status AS "refundStatus", b.refund_amount::float8 AS "refundAmount",
            json_build_object(
              'id', e.id, 'name', e.name, 'venue', e.venue, 'dateTime', e.starts_at,
              'status', e.status
            ) AS event
     FROM bookings b JOIN events e ON e.id = b.event_id
     WHERE b.user_id = $1 ORDER BY b.booked_at DESC`, [req.user!.id]);
  res.json(r.rows);
}));

// The row lock on the booking makes a double-cancel (or double-click) impossible.
bookingsRouter.post('/bookings/:id/cancel', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const out = await inTransaction(async (c) => {
    const r = await c.query(
      `SELECT b.*, e.starts_at, e.status AS event_status FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.id = $1 FOR UPDATE OF b`, [id]);
    const b = r.rows[0];
    if (!b) throw new HttpError(404, 'Booking not found');
    if (b.user_id !== req.user!.id) throw new HttpError(403, 'Only the user who made a booking can cancel it');
    if (b.status === 'cancelled') throw new HttpError(409, 'Booking is already cancelled');
    if (b.event_status !== 'UPCOMING') throw new HttpError(400, 'Cannot cancel booking for a non-UPCOMING event');
    if (new Date((b as any).starts_at) <= new Date()) throw new HttpError(400, 'Cannot cancel booking for an event that has already started');

    await c.query(`UPDATE bookings SET status = 'cancelled', payment_status = 'refunded' WHERE id = $1`, [id]);
    await c.query('UPDATE events SET seats_available = seats_available + $2 WHERE id = $1', [b.event_id, b.tickets]);
    return { id, status: 'cancelled' };
  });
  res.json(out);
}));