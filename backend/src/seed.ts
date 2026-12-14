import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { migrate, pool } from './db';

/** Ensures an admin account exists (credentials come from env). */
export async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@stubly.dev').toLowerCase();
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Admin', $1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin'`, [email, hash]);
}

async function seedDemoEvents() {
  const rows: [string, string, string, string, string, number, number, number][] = [
    ['CON-001', 'Neon Nights Live', 'YMCA Grounds, Chennai', 'concert', 'A spectacular night of electronic music and light shows', 5, 1500, 120],
    ['CNF-014', 'DevSummit India', 'Chennai Trade Centre', 'conference', 'Annual developer conference with talks on modern web technologies', 12, 3500, 300],
    ['SPT-022', 'Super Kings vs Titans', 'Chepauk Stadium', 'sports', 'IPL cricket match - Chennai Super Kings vs Gujarat Titans', 8, 2200, 40],
    ['THR-007', 'The Last Monsoon', 'Museum Theatre', 'theatre', 'A dramatic play about love and loss during monsoon season', 3, 600, 25],
  ];
  for (const [code, name, venue, cat, desc, days, price, seats] of rows) {
    await pool.query(
      `INSERT INTO events (code, name, venue, category, description, starts_at, price, seats_available)
       VALUES ($1,$2,$3,$4,$5, now() + ($6 || ' days')::interval, $7, $8) ON CONFLICT (code) DO NOTHING`,
      [code, name, venue, cat, desc, String(days), price, seats]);
  }
}

if (require.main === module) {
  migrate().then(seedAdmin).then(seedDemoEvents).then(() => { console.log('Seeded.'); return pool.end(); });
}
