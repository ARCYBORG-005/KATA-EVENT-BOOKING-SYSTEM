import { NextFunction, Request, Response } from 'express';

/** An error that maps directly onto an HTTP status code and a client-facing message. */
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Forwards rejected promises from async route handlers to Express's error middleware. */
export const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };

/** Parses a numeric route id; anything else is treated as "not found". */
export const parseId = (v: string): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Not found');
  return n;
};
