import { HttpError } from '../errors.js';
import { listAllBookings } from '../models/bookingModel.js';
import { listUsers, updateProviderApproval } from '../models/userModel.js';

export async function getAdminDashboard(_req, res) {
  const [users, bookings] = await Promise.all([listUsers(), listAllBookings()]);
  res.json({ users, bookings });
}

export async function setProviderApproval(req, res) {
  const { approved } = req.body;
  if (typeof approved !== 'boolean') throw new HttpError(400, 'Approval must be true or false.');
  await updateProviderApproval(req.params.uid, approved);
  res.json({ approved });
}
