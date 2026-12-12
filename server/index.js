import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { HttpError } from './errors.js';
import { asyncRoute } from './middleware/asyncRoute.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import {
  cancelCustomerBooking, createCustomerBooking, getBookingContactDetails,
  getMyBookings, reviewCustomerBooking,
} from './controllers/bookingController.js';
import {
  getAdminDashboard, setProviderApproval,
} from './controllers/adminController.js';
import {
  acceptProviderJob, completeProviderJob, getProviderJobs, releaseProviderJob,
} from './controllers/providerController.js';
import { addService, getServices, seedServices } from './controllers/serviceController.js';
import { createMyProfile, getMyProfile } from './controllers/userController.js';

const app = express();
const port = Number(process.env.PORT) || 3001;
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new HttpError(403, 'This origin is not allowed.'));
  },
  allowedHeaders: ['Authorization', 'Content-Type'],
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
}));
app.use(express.json({ limit: '1mb' }));

app.param('id', (req, _res, next, id) => {
  if (!id || id.includes('/') || id.length > 150) {
    return next(new HttpError(400, 'Invalid document ID.'));
  }
  return next();
});

app.param('uid', (req, _res, next, uid) => {
  if (!uid || uid.includes('/') || uid.length > 150) {
    return next(new HttpError(400, 'Invalid user ID.'));
  }
  return next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/services', asyncRoute(getServices));
app.get('/api/users/me', requireAuth, asyncRoute(getMyProfile));
app.post('/api/users/me', requireAuth, asyncRoute(createMyProfile));

app.post('/api/bookings', requireAuth, asyncRoute(createCustomerBooking));
app.get('/api/bookings/mine', requireAuth, asyncRoute(getMyBookings));
app.patch('/api/bookings/:id/cancel', requireAuth, asyncRoute(cancelCustomerBooking));
app.patch('/api/bookings/:id/review', requireAuth, asyncRoute(reviewCustomerBooking));
app.get('/api/bookings/:id/contact', requireAuth, asyncRoute(getBookingContactDetails));

app.get('/api/provider/jobs', requireAuth, requireRole('provider', true), asyncRoute(getProviderJobs));
app.patch('/api/provider/jobs/:id/accept', requireAuth, requireRole('provider', true), asyncRoute(acceptProviderJob));
app.patch('/api/provider/jobs/:id/complete', requireAuth, requireRole('provider', true), asyncRoute(completeProviderJob));
app.patch('/api/provider/jobs/:id/release', requireAuth, requireRole('provider', true), asyncRoute(releaseProviderJob));

app.get('/api/admin/dashboard', requireAuth, requireRole('admin'), asyncRoute(getAdminDashboard));
app.patch('/api/admin/users/:uid/approval', requireAuth, requireRole('admin'), asyncRoute(setProviderApproval));
app.post('/api/admin/services', requireAuth, requireRole('admin'), asyncRoute(addService));
app.post('/api/admin/services/seed', requireAuth, requireRole('admin'), asyncRoute(seedServices));

app.use((_req, _res, next) => next(new HttpError(404, 'API endpoint not found.')));
app.use((error, _req, res, _next) => {
  const status = error instanceof HttpError
    ? error.status
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500
      ? 'The server could not complete the request.'
      : status === 400 && error.type === 'entity.parse.failed'
        ? 'Invalid JSON request body.'
        : error.message,
  });
});

app.listen(port, () => {
  console.log(`HomeFix API listening on port ${port}`);
});
