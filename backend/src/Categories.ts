import { Router } from 'express';
import { requireAdmin } from './auth';
import { pool } from './db';
import { HttpError, wrap } from './errors';

// 2-30 chars, lowercase letters/numbers/spaces/&/-, must start with a letter or number.
const NAME_RULE = /^[a-z0-9][a-z0-9 &-]{1,29}$/;

export const categoriesRouter = Router();

/** Any logged-in user: the list that fills the filter and the event form dropdowns. */
categoriesRouter.get('/categories', wrap(async (_req, res) => {
  const r = await pool.query('SELECT name, description FROM categories ORDER BY id');
  res.json(r.rows.map((row) => ({ name: row.name, description: row.description })));
}));

/** Admin only: add a new category. Names are stored trimmed + lowercase so "Comedy " == "comedy". */
categoriesRouter.post('/categories', requireAdmin, wrap(async (req, res) => {
  const raw = req.body?.name;
  const name = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/\s+/g, ' ') : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : null;
  if (!NAME_RULE.test(name)) {
    throw new HttpError(400, 'Category name must be 2-30 characters: letters, numbers, spaces, & or -');
  }
  try {
    await pool.query('INSERT INTO categories (name, description) VALUES ($1, $2)', [name, description]);
    res.status(201).json({ name, description });
  } catch (err: any) {
    if (err.code === '23505') throw new HttpError(409, 'Category already exists');
    throw err;
  }
}));