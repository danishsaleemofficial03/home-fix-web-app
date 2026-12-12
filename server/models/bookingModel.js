import { FieldValue, db } from '../firebase.js';
import { HttpError } from '../errors.js';
import { byNewest, documentData } from './firestoreUtils.js';

const bookings = () => db.collection('bookings');

export async function createBooking(booking, contact) {
  const ref = bookings().doc();
  const batch = db.batch();
  batch.create(ref, { ...booking, createdAt: FieldValue.serverTimestamp() });
  batch.create(ref.collection('private').doc('contact'), contact);
  await batch.commit();
  return ref.id;
}

export async function listBookingsForUser(uid) {
  const snapshot = await bookings().where('uid', '==', uid).get();
  return snapshot.docs.map(documentData).sort(byNewest);
}

export async function listProviderBookings(uid) {
  const [open, mine] = await Promise.all([
    bookings().where('status', '==', 'Pending').get(),
    bookings().where('providerId', '==', uid).get(),
  ]);
  return {
    open: open.docs.map(documentData).sort(byNewest),
    mine: mine.docs.map(documentData).sort(byNewest),
  };
}

export async function listAllBookings() {
  const snapshot = await bookings().get();
  return snapshot.docs.map(documentData).sort(byNewest);
}

export async function cancelBooking(id, uid) {
  const ref = bookings().doc(id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().uid !== uid) {
      throw new HttpError(404, 'Booking not found.');
    }
    if (snapshot.data().status !== 'Pending') {
      throw new HttpError(409, 'Only pending bookings can be cancelled.');
    }
    transaction.update(ref, { status: 'Cancelled' });
  });
}

export async function reviewBooking(id, uid, rating, review) {
  const ref = bookings().doc(id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().uid !== uid) {
      throw new HttpError(404, 'Booking not found.');
    }
    if (snapshot.data().status !== 'Completed') {
      throw new HttpError(409, 'Only completed bookings can be reviewed.');
    }
    transaction.update(ref, { rating, review });
  });
}

export async function acceptBooking(id, uid, providerName) {
  const ref = bookings().doc(id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) throw new HttpError(404, 'Booking not found.');
    if (snapshot.data().status !== 'Pending') {
      throw new HttpError(409, 'This booking has already been accepted or is no longer available.');
    }
    transaction.update(ref, {
      status: 'Confirmed',
      providerId: uid,
      providerName,
    });
  });
}

export async function updateProviderBooking(id, uid, status) {
  const ref = bookings().doc(id);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().providerId !== uid) {
      throw new HttpError(404, 'Assigned booking not found.');
    }
    if (snapshot.data().status !== 'Confirmed') {
      throw new HttpError(409, 'Only active bookings can be updated.');
    }
    transaction.update(ref, status === 'Completed'
      ? { status }
      : { status, providerId: null, providerName: null });
  });
}

export async function getBooking(id) {
  const snapshot = await bookings().doc(id).get();
  return snapshot.exists ? documentData(snapshot) : null;
}

export async function getBookingContact(id) {
  const snapshot = await bookings().doc(id).collection('private').doc('contact').get();
  return snapshot.exists ? snapshot.data() : null;
}
