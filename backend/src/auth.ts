import { NextFunction, Request, Response, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db';
import { HttpError, wrap } from './errors';

export interface AuthUser { id: number; role: 'user' | 'admin'; }
declare global { namespace Express { interface Request { user?: AuthUser } } }

const secret = () => process.env.JWT_SECRET || 'dev-secret-change-me';
const sign = (u: AuthUser) => jwt.sign({ id: u.id, role: u.role }, secret(), { expiresIn: '8h' });

/** Requires a valid Bearer token and attaches the caller to req.user. */
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  try {
    const p = jwt.verify(header.startsWith('Bearer ') ? header.slice(7) : '', secret()) as AuthUser;
    req.user = { id: p.id, role: p.role };
    next();
  } catch { next(new HttpError(401, 'Authentication required')); }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  req.user?.role === 'admin' ? next() : next(new HttpError(403, 'Admin access required'));
}

export const authRouter = Router();

// Public sign-up always creates a normal user; admins are seeded (see seed.ts).
authRouter.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) throw new HttpError(400, 'Name is required');
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'A valid email is required');
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  const hash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS) || 10);
  try {
    const r = await pool.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role`,
      [name.trim(), email.toLowerCase(), hash]);
    res.status(201).json({ user: r.rows[0] });
  } catch (err: any) {
    if (err.code === '23505') throw new HttpError(409, 'Email is already registered');
    throw err;
  }
}));

authRouter.post('/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body ?? {};
  const r = await pool.query('SELECT * FROM users WHERE email = $1', [String(email ?? '').toLowerCase()]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(String(password ?? ''), u.password_hash))) throw new HttpError(401, 'Invalid email or password');
  res.json({ token: sign(u), user: { id: u.id, name: u.name, email: u.email, role: u.role } });
}));
