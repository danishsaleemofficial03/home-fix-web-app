import { acceptBooking, listProviderBookings, updateProviderBooking } from '../models/bookingModel.js';

export async function getProviderJobs(req, res) {
  res.json(await listProviderBookings(req.identity.uid));
}

export async function acceptProviderJob(req, res) {
  await acceptBooking(req.params.id, req.identity.uid, req.profile.name);
  res.json({ status: 'Confirmed' });
}

export async function completeProviderJob(req, res) {
  await updateProviderBooking(req.params.id, req.identity.uid, 'Completed');
  res.json({ status: 'Completed' });
}

export async function releaseProviderJob(req, res) {
  await updateProviderBooking(req.params.id, req.identity.uid, 'Pending');
  res.json({ status: 'Pending' });
}
