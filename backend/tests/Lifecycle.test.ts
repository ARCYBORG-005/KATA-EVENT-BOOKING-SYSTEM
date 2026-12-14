import request from 'supertest';
import app from '../src/app';
import { migrate, pool } from '../src/db';

beforeAll(async () => { await migrate(); });
beforeEach(() => pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

// ---------- helpers ----------
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const future = (days = 7) => new Date(Date.now() + days * 864e5).toISOString();

/** Registers + logs in; promotes to admin BEFORE login so the token carries the role. */
async function signup(email: string, admin = false) {
  await request(app).post('/api/auth/register').send({ name: 'Tester', email, password: 'secret1' });
  if (admin) await pool.query(`UPDATE users SET role='admin' WHERE email=$1`, [email]);
  return (await request(app).post('/api/auth/login').send({ email, password: 'secret1' })).body.token as string;
}
const makeEvent = (token: string, over = {}) =>
  request(app).post('/api/events').set(auth(token)).send({
    code: 'E1', name: 'Show', venue: 'Hall', category: 'concert', dateTime: future(), price: 100, seatsAvailable: 10, ...over });
const book = (token: string, id: number, tickets: number) =>
  request(app).post(`/api/events/${id}/book`).set(auth(token)).send({ tickets });
const cancelEvent = (token: string, id: number) =>
  request(app).post(`/api/events/${id}/cancel`).set(auth(token));
const seatsOf = async (id: number) => (await pool.query('SELECT seats_available AS s FROM events WHERE id=$1', [id])).rows[0].s;
/** An event whose start time is already in the past. */
const startedEvent = async () =>
  (await pool.query(`INSERT INTO events (code,name,venue,category,starts_at,price,seats_available)
    VALUES ('OLD','Old','V','sports', now() - interval '1 hour', 10, 5) RETURNING id`)).rows[0].id as number;

// ---------- tests ----------
describe('event description', () => {
  it('is saved and returned', async () => {
    const admin = await signup('adm@x.com', true);
    const r = await makeEvent(admin, { description: 'A great night of music' });
    expect(r.status).toBe(201);
    expect(r.body.description).toBe('A great night of music');
  });
});

describe('adding seats', () => {
  it('is not allowed once the event has started', async () => {
    const admin = await signup('adm@x.com', true);
    const id = await startedEvent();
    const r = await request(app).post(`/api/events/${id}/add-seats`).set(auth(admin)).send({ seats: 5 });
    expect(r.status).toBe(400);
    expect(await seatsOf(id)).toBe(5);
  });
  it('is not allowed on a cancelled event', async () => {
    const admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    await cancelEvent(admin, id);
    const r = await request(app).post(`/api/events/${id}/add-seats`).set(auth(admin)).send({ seats: 5 });
    expect(r.status).toBe(400);
  });
  it.each([0, -3, 2.5, '5'])('rejects an invalid seat count %p', async (bad) => {
    const admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    const r = await request(app).post(`/api/events/${id}/add-seats`).set(auth(admin)).send({ seats: bad });
    expect(r.status).toBe(400);
    expect(await seatsOf(id)).toBe(10);
  });
});

describe('bookings summary for an event (admin)', () => {
  it('is admin only', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    expect((await request(app).get(`/api/events/${id}/bookings`).set(auth(user))).status).toBe(403);
  });
  it('counts only confirmed, paid bookings', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    await book(user, id, 2);                                   // stays confirmed: 2 x 100 = 200
    const second = (await book(user, id, 1)).body;             // will be cancelled by the user
    await request(app).post(`/api/bookings/${second.id}/cancel`).set(auth(user));
    const r = await request(app).get(`/api/events/${id}/bookings`).set(auth(admin));
    expect(r.body).toEqual({ count: 1, total: 200 });
  });
});

describe('cancelling an event', () => {
  it('is admin only', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    expect((await cancelEvent(user, id)).status).toBe(403);
  });
  it('returns 404 for an unknown event', async () => {
    const admin = await signup('adm@x.com', true);
    expect((await cancelEvent(admin, 9999)).status).toBe(404);
  });
  it('marks the event CANCELLED and starts refunds for every paid booking', async () => {
    const u1 = await signup('u1@x.com'), u2 = await signup('u2@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    await book(u1, id, 2);   // 200
    await book(u2, id, 1);   // 100

    const r = await cancelEvent(admin, id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ count: 2, total: 300 });

    const ev = await pool.query('SELECT status FROM events WHERE id=$1', [id]);
    expect(ev.rows[0].status).toBe('CANCELLED');
    // Every booking must have left the "none" refund state (pending / refunded / failed).
    const refunds = await pool.query('SELECT refund_status FROM bookings WHERE event_id=$1', [id]);
    expect(refunds.rows).toHaveLength(2);
    refunds.rows.forEach((row) => expect(row.refund_status).not.toBe('none'));
  });
  it('hides the event, blocks booking, editing, deleting and a second cancel', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    await cancelEvent(admin, id);

    const list = await request(app).get('/api/events').set(auth(user));
    expect(list.body).toHaveLength(0);
    expect((await book(user, id, 1)).status).toBe(400);
    const edit = await request(app).put(`/api/events/${id}`).set(auth(admin))
      .send({ code: 'E1', name: 'x', venue: 'v', category: 'sports', dateTime: future(), price: 1, seatsAvailable: 1 });
    expect(edit.status).toBe(400);
    expect((await request(app).delete(`/api/events/${id}`).set(auth(admin))).status).toBe(400);
    expect((await cancelEvent(admin, id)).status).toBe(400);
  });
});

describe('deleting an event', () => {
  it('removes an upcoming event, then returns 404', async () => {
    const admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    expect((await request(app).delete(`/api/events/${id}`).set(auth(admin))).status).toBe(200);
    expect((await request(app).delete(`/api/events/${id}`).set(auth(admin))).status).toBe(404);
  });
});