import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { AREAS, DEFAULT_SERVICES, isValidPhone, SLOTS } from '../src/data.js';
import { auth, db, FieldValue } from './firebase.js';

const app = express();
const port = Number(process.env.PORT) || 3001;
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const requireAuth = asyncRoute(async (req, _res, next) => {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'Sign in to continue.');
  try {
    req.identity = await auth.verifyIdToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  next();
});

const requireRole = (role, approved = false) => asyncRoute(async (req, _res, next) => {
  if (!req.profile) {
    const snapshot = await db.collection('users').doc(req.identity.uid).get();
    req.profile = snapshot.exists ? snapshot.data() : null;
  }
  if (req.profile?.role !== role || (approved && req.profile.approved !== true)) {
    throw new HttpError(403, 'You do not have permission to do that.');
  }
  next();
});

const normalize = (value) => {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  }
  return value;
};

const documentData = (snapshot) => ({ id: snapshot.id, ...normalize(snapshot.data()) });
const byNewest = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);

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

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new HttpError(403, 'This origin is not allowed.'));
  },
  allowedHeaders: ['Authorization', 'Content-Type'],
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/services', asyncRoute(async (_req, res) => {
  const snapshot = await db.collection('services').get();
  const services = snapshot.empty
    ? DEFAULT_SERVICES
    : snapshot.docs.map(documentData);
  res.json(services);
}));

app.get('/api/users/me', requireAuth, asyncRoute(async (req, res) => {
  const snapshot = await db.collection('users').doc(req.identity.uid).get();
  if (!snapshot.exists) throw new HttpError(404, 'Your account profile was not found.');
  req.profile = snapshot.data();
  res.json({ id: snapshot.id, ...normalize(req.profile) });
}));

app.post('/api/users/me', requireAuth, asyncRoute(async (req, res) => {
  const { name, email, phone, role } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2
    || typeof email !== 'string' || !email.trim()
    || email.trim().toLowerCase() !== req.identity.email?.toLowerCase()
    || typeof phone !== 'string' || !isValidPhone(phone)
    || !['customer', 'provider'].includes(role)) {
    throw new HttpError(400, 'Enter a valid name, account email, phone number, and account role.');
  }

  const ref = db.collection('users').doc(req.identity.uid);
  const snapshot = await ref.get();
  if (snapshot.exists) throw new HttpError(409, 'An account profile already exists.');
  const profile = {
    name: name.trim(),
    email: email.trim(),
    phone: phone.replace(/[\s-]/g, ''),
    role,
    approved: false,
    createdAt: FieldValue.serverTimestamp(),
  };
  await ref.create(profile);
  res.status(201).json({ id: ref.id, ...profile, createdAt: new Date().toISOString() });
}));

app.post('/api/bookings', requireAuth, asyncRoute(async (req, res) => {
  const { serviceId, name, phone, area, address, date, slot, problem } = req.body;
  if (typeof serviceId !== 'string'
    || typeof name !== 'string' || name.trim().length < 2
    || typeof phone !== 'string' || !isValidPhone(phone)
    || typeof area !== 'string' || !AREAS.includes(area)
    || typeof address !== 'string' || address.trim().length < 10
    || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || !Number.isFinite(Date.parse(`${date}T00:00:00.000Z`))
    || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date
    || date < new Date().toISOString().slice(0, 10)
    || typeof slot !== 'string' || !SLOTS.includes(slot)
    || typeof problem !== 'string' || problem.trim().length < 10) {
    throw new HttpError(400, 'Some booking details are missing or invalid.');
  }

  const serviceSnapshot = await db.collection('services').doc(serviceId).get();
  const service = serviceSnapshot.exists
    ? documentData(serviceSnapshot)
    : DEFAULT_SERVICES.find((item) => item.id === serviceId);
  if (!service || !Number.isFinite(Number(service.price))) {
    throw new HttpError(400, 'Choose an available service.');
  }

  const ref = db.collection('bookings').doc();
  const booking = {
    uid: req.identity.uid,
    guest: req.identity.firebase?.sign_in_provider === 'anonymous',
    customerName: name.trim(),
    serviceId: service.id,
    serviceName: service.name,
    startingPrice: Number(service.price),
    area: area.trim(),
    date,
    slot: slot.trim(),
    problem: problem.trim(),
    status: 'Pending',
    providerId: null,
    providerName: null,
    createdAt: FieldValue.serverTimestamp(),
  };
  const batch = db.batch();
  batch.create(ref, booking);
  batch.create(ref.collection('private').doc('contact'), {
    uid: req.identity.uid,
    phone: phone.replace(/[\s-]/g, ''),
    address: address.trim(),
  });
  await batch.commit();
  res.status(201).json({ id: ref.id });
}));

app.get('/api/bookings/mine', requireAuth, asyncRoute(async (req, res) => {
  const snapshot = await db.collection('bookings').where('uid', '==', req.identity.uid).get();
  res.json(snapshot.docs.map(documentData).sort(byNewest));
}));

app.patch('/api/bookings/:id/cancel', requireAuth, asyncRoute(async (req, res) => {
  const ref = db.collection('bookings').doc(req.params.id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().uid !== req.identity.uid) {
      throw new HttpError(404, 'Booking not found.');
    }
    if (snapshot.data().status !== 'Pending') {
      throw new HttpError(409, 'Only pending bookings can be cancelled.');
    }
    transaction.update(ref, { status: 'Cancelled' });
  });
  res.json({ status: 'Cancelled' });
}));

app.patch('/api/bookings/:id/review', requireAuth, asyncRoute(async (req, res) => {
  const { rating, review = '' } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5
    || typeof review !== 'string' || review.length > 200) {
    throw new HttpError(400, 'Rating must be 1–5 and the review must be 200 characters or fewer.');
  }
  const ref = db.collection('bookings').doc(req.params.id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().uid !== req.identity.uid) {
      throw new HttpError(404, 'Booking not found.');
    }
    if (snapshot.data().status !== 'Completed') {
      throw new HttpError(409, 'Only completed bookings can be reviewed.');
    }
    transaction.update(ref, { rating, review: review.trim() });
  });
  res.json({ rating, review: review.trim() });
}));

app.get('/api/provider/jobs', requireAuth, requireRole('provider', true), asyncRoute(async (_req, res) => {
  const [open, mine] = await Promise.all([
    db.collection('bookings').where('status', '==', 'Pending').get(),
    db.collection('bookings').where('providerId', '==', _req.identity.uid).get(),
  ]);
  res.json({
    open: open.docs.map(documentData).sort(byNewest),
    mine: mine.docs.map(documentData).sort(byNewest),
  });
}));

app.patch('/api/provider/jobs/:id/accept', requireAuth, requireRole('provider', true), asyncRoute(async (req, res) => {
  const ref = db.collection('bookings').doc(req.params.id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) throw new HttpError(404, 'Booking not found.');
    if (snapshot.data().status !== 'Pending') {
      throw new HttpError(409, 'This booking has already been accepted or is no longer available.');
    }
    transaction.update(ref, {
      status: 'Confirmed',
      providerId: req.identity.uid,
      providerName: req.profile.name,
    });
  });
  res.json({ status: 'Confirmed' });
}));

const updateProviderJob = (status) => asyncRoute(async (req, res) => {
  const ref = db.collection('bookings').doc(req.params.id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().providerId !== req.identity.uid) {
      throw new HttpError(404, 'Assigned booking not found.');
    }
    if (snapshot.data().status !== 'Confirmed') {
      throw new HttpError(409, 'Only active bookings can be updated.');
    }
    transaction.update(ref, status === 'Completed'
      ? { status }
      : { status, providerId: null, providerName: null });
  });
  res.json({ status });
});

app.patch('/api/provider/jobs/:id/complete', requireAuth, requireRole('provider', true), updateProviderJob('Completed'));
app.patch('/api/provider/jobs/:id/release', requireAuth, requireRole('provider', true), updateProviderJob('Pending'));

app.get('/api/bookings/:id/contact', requireAuth, asyncRoute(async (req, res) => {
  const bookingSnapshot = await db.collection('bookings').doc(req.params.id).get();
  if (!bookingSnapshot.exists) throw new HttpError(404, 'Booking not found.');
  const booking = bookingSnapshot.data();
  const isOwner = booking.uid === req.identity.uid;
  const isAdmin = (await db.collection('users').doc(req.identity.uid).get()).data()?.role === 'admin';
  const isAssignedProvider = booking.providerId === req.identity.uid;
  if (!isOwner && !isAdmin && !isAssignedProvider) {
    throw new HttpError(403, 'Contact details are only available to the customer, admin, and assigned provider.');
  }
  const contact = await db.collection('bookings').doc(req.params.id)
    .collection('private').doc('contact').get();
  if (!contact.exists) throw new HttpError(404, 'Booking contact details were not found.');
  const { phone, address } = contact.data();
  res.json({ phone, address });
}));

app.get('/api/admin/dashboard', requireAuth, requireRole('admin'), asyncRoute(async (_req, res) => {
  const [users, bookings] = await Promise.all([
    db.collection('users').get(),
    db.collection('bookings').get(),
  ]);
  res.json({
    users: users.docs.map(documentData),
    bookings: bookings.docs.map(documentData).sort(byNewest),
  });
}));

app.patch('/api/admin/users/:uid/approval', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const { approved } = req.body;
  if (typeof approved !== 'boolean') throw new HttpError(400, 'Approval must be true or false.');
  const ref = db.collection('users').doc(req.params.uid);
  const snapshot = await ref.get();
  if (!snapshot.exists || snapshot.data().role !== 'provider') {
    throw new HttpError(404, 'Provider not found.');
  }
  await ref.update({ approved });
  res.json({ approved });
}));

app.post('/api/admin/services', requireAuth, requireRole('admin'), asyncRoute(async (req, res) => {
  const { name, category, description, icon, price } = req.body;
  if (typeof name !== 'string' || !name.trim()
    || typeof category !== 'string' || !category.trim()
    || typeof description !== 'string' || !description.trim()
    || typeof icon !== 'string' || !icon.trim()
    || !Number.isFinite(price) || price < 0) {
    throw new HttpError(400, 'Enter a valid name, category, description, icon, and non-negative price.');
  }
  const ref = db.collection('services').doc();
  const service = {
    name: name.trim(),
    category: category.trim(),
    description: description.trim(),
    icon: icon.trim(),
    price,
  };
  await ref.create(service);
  res.status(201).json({ id: ref.id, ...service });
}));

app.post('/api/admin/services/seed', requireAuth, requireRole('admin'), asyncRoute(async (_req, res) => {
  const batch = db.batch();
  DEFAULT_SERVICES.forEach(({ id, ...service }) => {
    batch.set(db.collection('services').doc(id), service);
  });
  await batch.commit();
  res.json({ count: DEFAULT_SERVICES.length });
}));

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
