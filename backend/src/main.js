/**
 * Main server entry point
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { getLogger } from './config/index.js';
import supabase from './utils/db.js';
import authRouter from './routes/auth.js';
import ridesRouter from './routes/rides.js';
import paymentRouter from './routes/payments.js';
import driverRouter from './routes/drivers.js';
import analyticsRouter from './routes/analytics.js';
import catalogRouter from './routes/catalog.js';
import stateRouter from './routes/state.js';
import geoRouter from './routes/geo.js';
import eventsRouter from './routes/events.js';
import { razorpayConfig, LIVE_DISABLED } from './services/razorpay.js';

const logger = getLogger();
if (razorpayConfig().error === LIVE_DISABLED) {
  logger.warn('Razorpay live keys detected but RAZORPAY_ALLOW_LIVE is not true: online payments are disabled.');
}
const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
// Render/Vercel put a proxy in front of us: trust it so rate limits see the real client IP.
app.set('trust proxy', 1);

// CORS_ORIGIN = comma-separated list of allowed frontend origins (e.g. https://rideezz.vercel.app).
// Unset (local dev) allows any origin.
// Browsers send the origin without a trailing slash, so strip any pasted one ("https://x.app/" → "https://x.app").
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
// The event stream carries the JWT in its query string, so it is never written to the access log.
const isEventStream = (req) => req.originalUrl.startsWith('/api/events');
app.use(morgan('combined', { skip: isEventStream }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting. The app polls rides every ~4s (≈225 req / 15 min per open tab), so the
// general cap leaves room for that; login/register get a tight cap against password guessing.
const isProd = process.env.NODE_ENV === 'production';
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: isProd ? 1500 : 10000, standardHeaders: true, legacyHeaders: false, skip: isEventStream }));
app.use(['/api/auth/login', '/api/auth/register'], rateLimit({ windowMs: 15 * 60 * 1000, max: isProd ? 20 : 500 }));
// Stream reconnects (EventSource retries every 5 s) get their own looser budget.
app.use('/api/events', rateLimit({ windowMs: 15 * 60 * 1000, max: isProd ? 300 : 3000, standardHeaders: true, legacyHeaders: false }));
// Geo endpoints hit OpenStreetMap's free servers, so cap them per client.
app.use(['/api/geo', '/api/rides/quote'], rateLimit({ windowMs: 15 * 60 * 1000, max: isProd ? 300 : 3000, standardHeaders: true, legacyHeaders: false }));

// Routes
app.use('/api/events', eventsRouter);
app.use('/api/geo', geoRouter);
app.use('/api/auth', authRouter);
app.use('/api/rides', ridesRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/drivers', driverRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api', catalogRouter);
app.use('/api/state', stateRouter);

// Health check: also proves the database is reachable (503 when it is not).
const health = async (_req, res) => {
  const started = Date.now();
  const { error } = await supabase.from('categories').select('id', { head: true, count: 'exact' });
  const body = { status: error ? 'degraded' : 'ok', service: 'RideEzz Backend', database: error ? 'unreachable' : 'connected', dbLatencyMs: Date.now() - started };
  res.status(error ? 503 : 200).json(body);
};
app.get('/health', health);
app.get('/api/health', health);

// Error handler
app.use((err, _req, res, _next) => {
  logger.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  logger.info(`RidePlatform backend running on http://localhost:${PORT}`);
});