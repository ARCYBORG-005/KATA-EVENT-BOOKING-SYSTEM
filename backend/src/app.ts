import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import {rateLimit} from 'express-rate-limit';
import { authenticate, authRouter } from './auth';
import { categoriesRouter } from './Categories';
import { bookingsRouter } from './bookings';
import { eventsRouter } from './events';
import { analyticsRouter } from './analytics';
import { HttpError } from './errors';

const app = express();

app.use(helmet());
if (process.env.NODE_ENV !== 'test') app.use(morgan('combined'));

const corsOrigin = process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()) ?? 'http://localhost:5173';
const allowedOrigins = [
  'http://localhost:5173',
  'https://kata-event-booking-system-caxy.vercel.app',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : []),
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX ?? 50),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});
app.use('/api/auth', authLimiter);

app.use('/api', authRouter);
app.use('/api', authenticate, categoriesRouter, eventsRouter, bookingsRouter, analyticsRouter);

app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = err instanceof HttpError ? err.status : err.status || 500;
  if (status >= 500) {
    console.error(err);
  }
  const message = status >= 500 ? 'Internal server error' : err.message;
  res.status(status).json({ message });
});

export default app;