import request from 'supertest';
import app from '../src/app';
import { migrate, pool } from '../src/db';

beforeAll(async () => { await migrate(); });
beforeEach(() => pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE'));
afterAll(() => pool.end());

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
async function signup(email: string, admin = false) {
  await request(app).post('/api/auth/register').send({ name: 'T', email, password: 'secret1' });
  if (admin) await pool.query(`UPDATE users SET role='admin' WHERE email=$1`, [email]);
  return (await request(app).post('/api/auth/login').send({ email, password: 'secret1' })).body.token as string;
}
async function eventId(admin: string) {
  return (await request(app).post('/api/events').set(auth(admin)).send({
    code: 'P1', name: 'Show', venue: 'V', category: 'concert', price: 100, seatsAvailable: 10,
    dateTime: new Date(Date.now() + 864e5).toISOString() })).body.id as number;
}
const seats = async (id: number) => (await pool.query('SELECT seats_available s FROM events WHERE id=$1', [id])).rows[0].s;

describe('payment method on bookings', () => {
  it('stores the chosen method with a payment reference', async () => {
    const admin = await signup('a@x.com', true), user = await signup('u@x.com');
    const id = await eventId(admin);
    const r = await request(app).post(`/api/events/${id}/book`).set(auth(user)).send({ tickets: 1, paymentMethod: 'card' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ paymentMethod: 'card', paymentStatus: 'paid' });
    expect(r.body.paymentRef).toMatch(/^PAY-[0-9A-F]{10}$/);
  });
  it('defaults to UPI so the original { tickets } body still works', async () => {
    const admin = await signup('a@x.com', true), user = await signup('u@x.com');
    const id = await eventId(admin);
    const r = await request(app).post(`/api/events/${id}/book`).set(auth(user)).send({ tickets: 1 });
    expect(r.body.paymentMethod).toBe('upi');
  });
  it('rejects an unknown method and leaves seats unchanged', async () => {
    const admin = await signup('a@x.com', true), user = await signup('u@x.com');
    const id = await eventId(admin);
    const r = await request(app).post(`/api/events/${id}/book`).set(auth(user)).send({ tickets: 2, paymentMethod: 'bitcoin' });
    expect(r.status).toBe(400);
    expect(await seats(id)).toBe(10);
  });
  it('marks the payment refunded when a booking is cancelled', async () => {
    const admin = await signup('a@x.com', true), user = await signup('u@x.com');
    const id = await eventId(admin);
    const b = (await request(app).post(`/api/events/${id}/book`).set(auth(user)).send({ tickets: 1 })).body;
    await request(app).post(`/api/bookings/${b.id}/cancel`).set(auth(user));
    const mine = await request(app).get('/api/bookings/me').set(auth(user));
    expect(mine.body[0]).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
  });
});