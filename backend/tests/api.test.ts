import request from 'supertest';
import app from '../src/app';
import { migrate, pool } from '../src/db';

beforeAll(async () => { await migrate(); });
beforeEach(() => pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const future = (days = 7) => new Date(Date.now() + days * 864e5).toISOString();

/** Registers + logs in; optionally promotes to admin BEFORE login so the token carries the role. */
async function signup(email: string, admin = false) {
  await request(app).post('/api/auth/register').send({ name: 'Tester', email, password: 'secret1' });
  if (admin) await pool.query(`UPDATE users SET role='admin' WHERE email=$1`, [email]);
  return (await request(app).post('/api/auth/login').send({ email, password: 'secret1' })).body.token as string;
}
const makeEvent = (token: string, over = {}) =>
  request(app).post('/api/events').set(auth(token)).send({
    code: 'C1', name: 'Show', venue: 'Hall', category: 'concert', dateTime: future(), price: 100, seatsAvailable: 10, ...over });
const seatsOf = async (id: number) => (await pool.query('SELECT seats_available AS s FROM events WHERE id=$1', [id])).rows[0].s;
const book = (token: string, id: number, tickets: unknown) =>
  request(app).post(`/api/events/${id}/book`).set(auth(token)).send({ tickets });

describe('authentication', () => {
  it('registers, rejects duplicate emails and logs in', async () => {
    const body = { name: 'A', email: 'a@x.com', password: 'secret1' };
    expect((await request(app).post('/api/auth/register').send(body)).status).toBe(201);
    expect((await request(app).post('/api/auth/register').send(body)).status).toBe(409);
    const ok = await request(app).post('/api/auth/login').send(body);
    expect(ok.body.token).toBeDefined();
    expect(ok.body.user.role).toBe('user');
  });
  it('rejects bad credentials and unauthenticated requests', async () => {
    await signup('a@x.com');
    expect((await request(app).post('/api/auth/login').send({ email: 'a@x.com', password: 'nope' })).status).toBe(401);
    expect((await request(app).get('/api/events')).status).toBe(401);
  });
});

describe('events', () => {
  it('only admins can create events; codes are unique', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    expect((await makeEvent(user)).status).toBe(403);
    expect((await makeEvent(admin)).status).toBe(201);
    const dup = await makeEvent(admin, { name: 'Other' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toMatch(/already exists/);
  });
  it('rejects updating to an existing code', async () => {
    const admin = await signup('adm@x.com', true);
    await makeEvent(admin, { code: 'A' });
    const b = await makeEvent(admin, { code: 'B' });
    const r = await request(app).put(`/api/events/${b.body.id}`).set(auth(admin))
      .send({ code: 'A', name: 'x', venue: 'v', category: 'sports', dateTime: future(), price: 1, seatsAvailable: 1 });
    expect(r.status).toBe(409);
  });
  it('lists only upcoming events and supports search filters', async () => {
    const admin = await signup('adm@x.com', true);
    await makeEvent(admin, { code: 'A', category: 'sports', price: 50 });
    await makeEvent(admin, { code: 'B', category: 'concert', price: 500, name: 'Rock Fest' });
    await pool.query(`INSERT INTO events (code,name,venue,category,starts_at,price,seats_available)
                      VALUES ('OLD','Old','V','concert', now() - interval '1 day', 1, 5)`);
    expect((await request(app).get('/api/events').set(auth(admin))).body).toHaveLength(2);
    const byCat = await request(app).get('/api/events/search?category=sports').set(auth(admin));
    expect(byCat.body.map((e: any) => e.code)).toEqual(['A']);
    const byPrice = await request(app).get('/api/events/search?minPrice=100&name=rock').set(auth(admin));
    expect(byPrice.body.map((e: any) => e.code)).toEqual(['B']);
  });
  it('lets admins add seats, but not users', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    expect((await request(app).post(`/api/events/${id}/add-seats`).set(auth(user)).send({ seats: 5 })).status).toBe(403);
    const r = await request(app).post(`/api/events/${id}/add-seats`).set(auth(admin)).send({ seats: 5 });
    expect(r.body.seatsAvailable).toBe(15);
  });
});

describe('booking', () => {
  it('stores the booking with total price and reduces seats', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin, { price: 250 })).body.id;
    const r = await book(user, id, 2);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ tickets: 2, totalPrice: 500, status: 'confirmed' });
    expect(await seatsOf(id)).toBe(8);
    const mine = await request(app).get('/api/bookings/me').set(auth(user));
    expect(mine.body[0].event.name).toBe('Show');
  });
  it.each([0, -1, 1.5, '2', null])('rejects invalid ticket count %p and leaves seats unchanged', async (bad) => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    expect((await book(user, id, bad)).status).toBe(400);
    expect(await seatsOf(id)).toBe(10);
  });
  it('rejects more tickets than seats available', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin, { seatsAvailable: 3 })).body.id;
    expect((await book(user, id, 4)).status).toBe(409);
    expect(await seatsOf(id)).toBe(3);
  });
  it('rejects booking an event that has already started', async () => {
    const user = await signup('u@x.com');
    const e = await pool.query(`INSERT INTO events (code,name,venue,category,starts_at,price,seats_available)
      VALUES ('P','Past','V','sports', now() - interval '1 hour', 10, 5) RETURNING id`);
    expect((await book(user, e.rows[0].id, 1)).status).toBe(400);
  });
  it('never oversells: 8 users racing for 1 seat -> exactly one wins', async () => {
    const admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin, { seatsAvailable: 1 })).body.id;
    const tokens = await Promise.all(Array.from({ length: 8 }, (_, i) => signup(`u${i}@x.com`)));
    const results = await Promise.all(tokens.map((t) => book(t, id, 1)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await seatsOf(id)).toBe(0);
  });
  it('concurrent multi-ticket bookings never exceed capacity', async () => {
    const admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin, { seatsAvailable: 7 })).body.id;
    const tokens = await Promise.all(Array.from({ length: 5 }, (_, i) => signup(`u${i}@x.com`)));
    const results = await Promise.all(tokens.map((t) => book(t, id, 2)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(3); // 3 x 2 = 6 of 7
    expect(await seatsOf(id)).toBe(1);
  });
});

describe('cancellation', () => {
  async function booked() {
    const owner = await signup('o@x.com'), admin = await signup('adm@x.com', true);
    const id = (await makeEvent(admin)).body.id;
    const b = (await book(owner, id, 3)).body;
    return { owner, id, bookingId: b.id };
  }
  const cancel = (t: string, id: number) => request(app).post(`/api/bookings/${id}/cancel`).set(auth(t));

  it('returns tickets to the seats and cannot be done twice', async () => {
    const { owner, id, bookingId } = await booked();
    expect(await seatsOf(id)).toBe(7);
    expect((await cancel(owner, bookingId)).status).toBe(200);
    expect(await seatsOf(id)).toBe(10);
    expect((await cancel(owner, bookingId)).status).toBe(409);
    expect(await seatsOf(id)).toBe(10);
  });
  it('only the booking owner may cancel', async () => {
    const { bookingId, id } = await booked();
    const other = await signup('other@x.com');
    expect((await cancel(other, bookingId)).status).toBe(403);
    expect(await seatsOf(id)).toBe(7);
  });
  it('cannot cancel once the event has started', async () => {
    const { owner, id, bookingId } = await booked();
    await pool.query(`UPDATE events SET starts_at = now() - interval '1 minute' WHERE id=$1`, [id]);
    expect((await cancel(owner, bookingId)).status).toBe(400);
  });
});
