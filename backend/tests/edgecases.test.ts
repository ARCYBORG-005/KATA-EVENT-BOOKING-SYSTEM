import request from 'supertest';
import app from '../src/app';
import { migrate, pool } from '../src/db';

beforeAll(async () => { await migrate(); });
beforeEach(() => pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

// ---------- helpers ----------
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const future = () => new Date(Date.now() + 7 * 864e5).toISOString();
async function signup(email: string, admin = false) {
  await request(app).post('/api/auth/register').send({ name: 'Tester', email, password: 'secret1' });
  if (admin) await pool.query(`UPDATE users SET role='admin' WHERE email=$1`, [email]);
  return (await request(app).post('/api/auth/login').send({ email, password: 'secret1' })).body.token as string;
}
const validEvent = (over = {}) => ({
  code: 'V1', name: 'Show', venue: 'Hall', category: 'concert', dateTime: future(), price: 100, seatsAvailable: 10, ...over });

// ---------- registration and login validation ----------
describe('register / login validation', () => {
  it.each([
    [{ name: '', email: 'a@x.com', password: 'secret1' }, 'name'],
    [{ name: 'A', email: 'not-an-email', password: 'secret1' }, 'email'],
    [{ name: 'A', email: 'a@x.com', password: '123' }, 'short password'],
  ])('rejects %j (%s)', async (body) => {
    expect((await request(app).post('/api/auth/register').send(body)).status).toBe(400);
  });
  it('rejects a login with no body', async () => {
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(401);
  });
});

// ---------- event payload validation ----------
describe('event validation', () => {
  it.each([
    ['missing code', { code: '' }],
    ['missing name', { name: '' }],
    ['missing venue', { venue: '' }],
    ['unknown category', { category: 'not-a-category' }],
    ['invalid date', { dateTime: 'not a date' }],
    ['negative price', { price: -5 }],
    ['non-numeric price', { price: 'free' }],
    ['fractional seats', { seatsAvailable: 2.5 }],
    ['negative seats', { seatsAvailable: -1 }],
  ])('rejects an event with %s', async (_label, over) => {
    const admin = await signup('adm@x.com', true);
    const r = await request(app).post('/api/events').set(auth(admin)).send(validEvent(over));
    expect(r.status).toBe(400);
  });
});

// ---------- search validation ----------
describe('event search validation', () => {
  it('rejects a badly formatted date', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).get('/api/events/search?dateFrom=tomorrow').set(auth(user))).status).toBe(400);
  });
  it('rejects a non-numeric price', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).get('/api/events/search?minPrice=abc').set(auth(user))).status).toBe(400);
  });
  it('filters by date range', async () => {
    const admin = await signup('adm@x.com', true);
    await request(app).post('/api/events').set(auth(admin)).send(validEvent());
    const day = future().slice(0, 10);
    const hit = await request(app).get(`/api/events/search?dateFrom=${day}&dateTo=${day}`).set(auth(admin));
    expect(hit.body).toHaveLength(1);
    const miss = await request(app).get('/api/events/search?dateFrom=2000-01-01&dateTo=2000-01-02').set(auth(admin));
    expect(miss.body).toHaveLength(0);
  });
});

// ---------- things that do not exist ----------
describe('unknown ids and routes', () => {
  it('returns 404 when booking an unknown event', async () => {
    const user = await signup('u@x.com');
    const r = await request(app).post('/api/events/9999/book').set(auth(user)).send({ tickets: 1 });
    expect(r.status).toBe(404);
  });
  it('returns 404 when cancelling an unknown booking', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).post('/api/bookings/9999/cancel').set(auth(user))).status).toBe(404);
  });
  it('returns 404 when updating, adding seats to or reading bookings of an unknown event', async () => {
    const admin = await signup('adm@x.com', true);
    expect((await request(app).put('/api/events/9999').set(auth(admin)).send(validEvent())).status).toBe(404);
    expect((await request(app).post('/api/events/9999/add-seats').set(auth(admin)).send({ seats: 5 })).status).toBe(404);
    expect((await request(app).get('/api/events/9999/bookings').set(auth(admin))).status).toBe(404);
  });
  it('treats a non-numeric id as not found', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).post('/api/events/abc/book').set(auth(user)).send({ tickets: 1 })).status).toBe(404);
  });
  it('returns 404 for an unknown route', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).get('/api/nope').set(auth(user))).status).toBe(404);
  });
});

// ---------- admin can update an event ----------
describe('updating an event', () => {
  it('lets an admin change the details', async () => {
    const admin = await signup('adm@x.com', true);
    const id = (await request(app).post('/api/events').set(auth(admin)).send(validEvent())).body.id;
    const r = await request(app).put(`/api/events/${id}`).set(auth(admin)).send(validEvent({ name: 'Renamed', price: 250 }));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ name: 'Renamed', price: 250 });
  });
  it('does not let a normal user update an event', async () => {
    const user = await signup('u@x.com'), admin = await signup('adm@x.com', true);
    const id = (await request(app).post('/api/events').set(auth(admin)).send(validEvent())).body.id;
    expect((await request(app).put(`/api/events/${id}`).set(auth(user)).send(validEvent())).status).toBe(403);
  });
});