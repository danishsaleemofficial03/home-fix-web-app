import { AREAS, isValidPhone, SLOTS } from '../../src/data.js';
import { HttpError } from '../errors.js';
import {
  cancelBooking, createBooking, getBooking, getBookingContact, listBookingsForUser, reviewBooking,
} from '../models/bookingModel.js';
import { findService } from '../models/serviceModel.js';
import { findUser } from '../models/userModel.js';

export async function createCustomerBooking(req, res) {
  const { serviceId, name, phone, area, address, date, slot, problem } = req.body;
  if (typeof serviceId !== 'string' || !serviceId.trim() || serviceId.includes('/') || serviceId.length > 150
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

  const service = await findService(serviceId);
  if (!service || !Number.isFinite(Number(service.price))) {
    throw new HttpError(400, 'Choose an available service.');
  }
  const id = await createBooking({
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
  }, {
    uid: req.identity.uid,
    phone: phone.replace(/[\s-]/g, ''),
    address: address.trim(),
  });
  res.status(201).json({ id });
}

export async function getMyBookings(req, res) {
  res.json(await listBookingsForUser(req.identity.uid));
}

export async function cancelCustomerBooking(req, res) {
  await cancelBooking(req.params.id, req.identity.uid);
  res.json({ status: 'Cancelled' });
}

export async function reviewCustomerBooking(req, res) {
  const { rating, review = '' } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5
    || typeof review !== 'string' || review.length > 200) {
    throw new HttpError(400, 'Rating must be 1–5 and the review must be 200 characters or fewer.');
  }
  const normalizedReview = review.trim();
  await reviewBooking(req.params.id, req.identity.uid, rating, normalizedReview);
  res.json({ rating, review: normalizedReview });
}

export async function getBookingContactDetails(req, res) {
  const booking = await getBooking(req.params.id);
  if (!booking) throw new HttpError(404, 'Booking not found.');
  const isOwner = booking.uid === req.identity.uid;
  const isAssignedProvider = booking.providerId === req.identity.uid;
  const profile = isOwner || isAssignedProvider ? null : await findUser(req.identity.uid);
  if (!isOwner && !isAssignedProvider && profile?.role !== 'admin') {
    throw new HttpError(403, 'Contact details are only available to the customer, admin, and assigned provider.');
  }

  const contact = await getBookingContact(req.params.id);
  if (!contact) throw new HttpError(404, 'Booking contact details were not found.');
  const { phone, address } = contact;
  res.json({ phone, address });
}
