import { Router } from 'express';
import { requireAdmin } from './auth';
import { pool } from './db';
import { wrap } from './errors';

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

export const analyticsRouter = Router();

/**
 * GET /api/admin/analytics (admin only)
 * One round-trip of read-only aggregates for the dashboard. Only CONFIRMED bookings
 * count towards sales, so cancelled tickets never inflate revenue or tickets sold.
 */
analyticsRouter.get('/admin/analytics', requireAdmin, wrap(async (_req, res) => {
  const [totals, counts, events, daily] = await Promise.all([
    pool.query(`
      SELECT COALESCE(SUM(tickets)     FILTER (WHERE status = 'confirmed'), 0)::int    AS "ticketsSold",
             COALESCE(SUM(total_price) FILTER (WHERE status = 'confirmed'), 0)::float8 AS revenue,
             COUNT(*) FILTER (WHERE status = 'confirmed')::int                         AS "confirmedBookings",
             COUNT(*) FILTER (WHERE status = 'cancelled')::int                         AS "cancelledBookings"
      FROM bookings`),
    pool.query(`
      SELECT (SELECT COUNT(*) FROM events)::int                           AS "totalEvents",
             (SELECT COUNT(*) FROM events WHERE starts_at > now())::int   AS "upcomingEvents",
             (SELECT COUNT(*) FROM users WHERE role = 'user')::int        AS "totalUsers"`),
    pool.query(`
      SELECT e.id, e.code, e.name, e.category, e.starts_at AS "dateTime",
             e.seats_available AS "seatsAvailable", (e.starts_at > now()) AS upcoming,
             COALESCE(SUM(b.tickets)     FILTER (WHERE b.status = 'confirmed'), 0)::int    AS "ticketsSold",
             COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'confirmed'), 0)::float8 AS revenue
      FROM events e LEFT JOIN bookings b ON b.event_id = e.id
      GROUP BY e.id ORDER BY "ticketsSold" DESC, e.starts_at`),
    // generate_series zero-fills days with no sales so the chart line is continuous.
    pool.query(`
      SELECT to_char(d::date, 'YYYY-MM-DD') AS date,
             COALESCE(SUM(b.tickets), 0)::int AS tickets,
             COALESCE(SUM(b.total_price), 0)::float8 AS revenue
      FROM generate_series(current_date - 29, current_date, interval '1 day') AS d
      LEFT JOIN bookings b ON b.booked_at::date = d::date AND b.status = 'confirmed'
      GROUP BY d ORDER BY d`),
  ]);

  const t = totals.rows[0];
  const eventRows = events.rows.map((e) => {
    const capacity = e.ticketsSold + e.seatsAvailable; // seats ever offered = sold + still open
    return { ...e, capacity, fillRate: pct(e.ticketsSold, capacity) };
  });

  const upcoming = eventRows.filter((e) => e.upcoming);
  const byCategory = Object.values(
    eventRows.reduce<Record<string, { category: string; ticketsSold: number; revenue: number }>>((acc, e) => {
      const c = (acc[e.category] ??= { category: e.category, ticketsSold: 0, revenue: 0 });
      c.ticketsSold += e.ticketsSold;
      c.revenue += e.revenue;
      return acc;
    }, {}));

  res.json({
    kpis: {
      ...t, ...counts.rows[0],
      averageOrderValue: t.confirmedBookings ? Math.round((t.revenue / t.confirmedBookings) * 100) / 100 : 0,
      cancellationRate: pct(t.cancelledBookings, t.confirmedBookings + t.cancelledBookings),
      occupancyRate: pct(
        upcoming.reduce((s, e) => s + e.ticketsSold, 0),
        upcoming.reduce((s, e) => s + e.capacity, 0)),
    },
    events: eventRows,
    byCategory,
    daily: daily.rows,
  });
}));