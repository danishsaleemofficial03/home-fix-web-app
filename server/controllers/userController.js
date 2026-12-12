import { HttpError } from '../errors.js';
import { createUser, findUser } from '../models/userModel.js';
import { isValidPhone } from '../../src/data.js';

export async function getMyProfile(req, res) {
  const profile = await findUser(req.identity.uid);
  if (!profile) throw new HttpError(404, 'Your account profile was not found.');
  req.profile = profile;
  res.json(profile);
}

export async function createMyProfile(req, res) {
  const { name, email, phone, role } = req.body;
  if (typeof name !== 'string' || name.trim().length < 2
    || typeof email !== 'string' || !email.trim()
    || email.trim().toLowerCase() !== req.identity.email?.toLowerCase()
    || typeof phone !== 'string' || !isValidPhone(phone)
    || !['customer', 'provider'].includes(role)) {
    throw new HttpError(400, 'Enter a valid name, account email, phone number, and account role.');
  }

  const profile = await createUser(req.identity.uid, {
    name: name.trim(),
    email: email.trim(),
    phone: phone.replace(/[\s-]/g, ''),
    role,
    approved: false,
  });
  res.status(201).json(profile);
}
