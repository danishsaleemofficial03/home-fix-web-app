import { auth } from '../firebase.js';
import { HttpError } from '../errors.js';
import { asyncRoute } from './asyncRoute.js';
import { findUser } from '../models/userModel.js';

export const requireAuth = asyncRoute(async (req, _res, next) => {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'Sign in to continue.');
  try {
    req.identity = await auth.verifyIdToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  next();
});

export const requireRole = (role, approved = false) => asyncRoute(async (req, _res, next) => {
  if (!req.profile) req.profile = await findUser(req.identity.uid);
  if (req.profile?.role !== role || (approved && req.profile.approved !== true)) {
    throw new HttpError(403, 'You do not have permission to do that.');
  }
  next();
});
