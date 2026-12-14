import { Pool } from 'pg';

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Schema. CHECK constraints are the last line of defence: even a buggy query
 * can never push seats_available below zero or store a zero-ticket booking.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  venue TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  status TEXT NOT NULL DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING','COMPLETED','CANCELLED'))
);
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT
);
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tickets INTEGER NOT NULL CHECK (tickets >= 1),
  total_price NUMERIC(12,2) NOT NULL,
  booked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'upi' CHECK (payment_method IN ('upi','card','netbanking','wallet')),
  payment_ref TEXT,
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid','refunded')),
  refund_status TEXT NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none','REFUND_PENDING','REFUNDED','REFUND_FAILED')),
  refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);

-- Idempotent migrations for existing databases
ALTER TABLE events ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING','COMPLETED','CANCELLED'));
ALTER TABLE events ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none','REFUND_PENDING','REFUNDED','REFUND_FAILED'));
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS description TEXT;
`;

export const migrate = () => pool.query(SCHEMA);