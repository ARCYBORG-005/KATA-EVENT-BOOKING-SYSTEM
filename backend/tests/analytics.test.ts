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
const addEvent = (t: string, code: string, price: number, seats: number) =>
  request(app).post('/api/events').set(auth(t)).send({
    code, name: code, venue: 'V', category: 'concert', price, seatsAvailable: seats,
    dateTime: new Date(Date.now() + 864e5).toISOString() });

describe('GET /api/admin/analytics', () => {
  it('is admin only', async () => {
    const user = await signup('u@x.com');
    expect((await request(app).get('/api/admin/analytics').set(auth(user))).status).toBe(403);
  });

  it('counts only confirmed bookings and ranks events by tickets sold', async () => {
    const admin = await signup('a@x.com', true), user = await signup('u@x.com');
    const hot = (await addEvent(admin, 'HOT', 100, 10)).body.id;
    await addEvent(admin, 'COLD', 50, 10);
    await request(app).post(`/api/events/${hot}/book`).set(auth(user)).send({ tickets: 4 });
    const cancelled = (await request(app).post(`/api/events/${hot}/book`).set(auth(user)).send({ tickets: 2 })).body.id;
    await request(app).post(`/api/bookings/${cancelled}/cancel`).set(auth(user));

    const { body } = await request(app).get('/api/admin/analytics').set(auth(admin));
    expect(body.kpis).toMatchObject({ ticketsSold: 4, revenue: 400, confirmedBookings: 1, cancelledBookings: 1, cancellationRate: 50 });
    expect(body.events[0]).toMatchObject({ code: 'HOT', ticketsSold: 4, capacity: 10, fillRate: 40 });
    expect(body.events[1]).toMatchObject({ code: 'COLD', ticketsSold: 0 });
    expect(body.daily).toHaveLength(30);
    expect(body.daily[29].tickets).toBe(4);
    expect(body.byCategory).toEqual([{ category: 'concert', ticketsSold: 4, revenue: 400 }]);
  });
});