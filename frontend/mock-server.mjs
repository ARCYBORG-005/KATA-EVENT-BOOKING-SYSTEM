// Throwaway in-memory API so you can try the frontend without your real backend.
// Run: node mock-server.mjs   (listens on http://localhost:8000/api)
// Register with email admin@test.com to get the admin role.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const users = [], sessions = {}, bookings = [];
const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString();
let events = [
  { id: '1', code: 'CON-001', name: 'Indie Night Live', venue: 'Phoenix Arena, Chennai', category: 'concert', dateTime: inDays(5), price: 1200, seatsAvailable: 40 },
  { id: '2', code: 'CNF-010', name: 'React India Summit', venue: 'Trade Centre, Chennai', category: 'conference', dateTime: inDays(12), price: 3500, seatsAvailable: 5 },
  { id: '3', code: 'SPT-007', name: 'City Derby', venue: 'Chepauk Stadium', category: 'sports', dateTime: inDays(-1), price: 800, seatsAvailable: 100 },
  { id: '4', code: 'THR-002', name: 'Hamlet Reimagined', venue: 'Museum Theatre', category: 'theatre', dateTime: inDays(20), price: 600, seatsAvailable: 0 },
];

const send = (res, code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); res.end(JSON.stringify(data)); };

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(/^\/api/, '');
  let raw = ''; for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : {};
  const user = sessions[(req.headers.authorization || '').replace('Bearer ', '')];
  const err = (c, message) => send(res, c, { message });
  let m;

  if (path === '/auth/register' && req.method === 'POST') {
    if (users.some((u) => u.email === body.email)) return err(409, 'Email already registered');
    users.push({ id: randomUUID(), ...body, role: body.email === 'admin@test.com' ? 'admin' : 'user' });
    return send(res, 201, { message: 'registered' });
  }
  if (path === '/auth/login' && req.method === 'POST') {
    const u = users.find((x) => x.email === body.email && x.password === body.password);
    if (!u) return err(401, 'Invalid email or password');
    const token = randomUUID(); sessions[token] = u;
    return send(res, 200, { token, user: { id: u.id, name: u.name, email: u.email, role: u.role } });
  }
  if (!user) return err(401, 'Please log in');
  const admin = () => user.role === 'admin' || (err(403, 'Admin only'), false);

  if (path === '/events' && req.method === 'GET') return send(res, 200, events);
  if (path === '/events/search') {
    const q = Object.fromEntries(url.searchParams);
    const has = (a, b) => a.toLowerCase().includes(b.toLowerCase());
    return send(res, 200, events.filter((e) =>
      (!q.name || has(e.name, q.name)) && (!q.venue || has(e.venue, q.venue)) && (!q.category || e.category === q.category) &&
      (!q.dateFrom || new Date(e.dateTime) >= new Date(q.dateFrom)) && (!q.dateTo || new Date(e.dateTime) <= new Date(q.dateTo + 'T23:59:59')) &&
      (!q.minPrice || e.price >= +q.minPrice) && (!q.maxPrice || e.price <= +q.maxPrice)));
  }
  if (path === '/events' && req.method === 'POST') {
    if (!admin()) return;
    if (events.some((e) => e.code === body.code)) return err(409, 'Event code already exists');
    const e = { ...body, id: randomUUID() }; events.push(e); return send(res, 201, e);
  }
  if ((m = path.match(/^\/events\/([^/]+)$/))) {
    if (!admin()) return;
    const e = events.find((x) => x.id === m[1]); if (!e) return err(404, 'Event not found');
    if (req.method === 'DELETE') { events = events.filter((x) => x !== e); return send(res, 200, {}); }
    if (events.some((x) => x !== e && x.code === body.code)) return err(409, 'Event code already exists');
    Object.assign(e, body, { id: e.id }); return send(res, 200, e);
  }
  if ((m = path.match(/^\/events\/([^/]+)\/add-seats$/))) {
    if (!admin()) return;
    const e = events.find((x) => x.id === m[1]); if (!e) return err(404, 'Event not found');
    if (!Number.isInteger(body.seats) || body.seats < 1) return err(400, 'Seats must be a whole number of at least 1');
    e.seatsAvailable += body.seats; return send(res, 200, e);
  }
  if ((m = path.match(/^\/events\/([^/]+)\/book$/))) {
    const e = events.find((x) => x.id === m[1]); if (!e) return err(404, 'Event not found');
    const n = body.tickets;
    if (!Number.isInteger(n) || n < 1) return err(400, 'Tickets must be a whole number of at least 1');
    if (new Date(e.dateTime) <= new Date()) return err(400, 'This event has already started');
    if (n > e.seatsAvailable) return err(400, `Only ${e.seatsAvailable} seats available`);
    e.seatsAvailable -= n;
    const b = { id: randomUUID(), userId: user.id, event: { ...e }, eventId: e.id, tickets: n, totalPrice: e.price * n, bookedAt: new Date().toISOString(), status: 'confirmed' };
    bookings.push(b); return send(res, 201, b);
  }
  if (path === '/bookings/me') return send(res, 200, bookings.filter((b) => b.userId === user.id));
  if ((m = path.match(/^\/bookings\/([^/]+)\/cancel$/))) {
    const b = bookings.find((x) => x.id === m[1] && x.userId === user.id); if (!b) return err(404, 'Booking not found');
    if (b.status === 'cancelled') return err(400, 'Booking already cancelled');
    const e = events.find((x) => x.id === b.eventId);
    if (new Date(e.dateTime) <= new Date()) return err(400, 'Event has already started');
    b.status = 'cancelled'; e.seatsAvailable += b.tickets; return send(res, 200, b);
  }
  err(404, 'Not found');
}).listen(8000, () => console.log('Mock API on http://localhost:8000/api'));
