import { FieldValue, db } from '../firebase.js';
import { HttpError } from '../errors.js';
import { documentData } from './firestoreUtils.js';

const users = () => db.collection('users');

export async function findUser(uid) {
  const snapshot = await users().doc(uid).get();
  return snapshot.exists ? documentData(snapshot) : null;
}

export async function createUser(uid, profile) {
  const ref = users().doc(uid);
  const snapshot = await ref.get();
  if (snapshot.exists) throw new HttpError(409, 'An account profile already exists.');
  await ref.create({ ...profile, createdAt: FieldValue.serverTimestamp() });
  return { id: ref.id, ...profile, createdAt: new Date().toISOString() };
}

export async function listUsers() {
  const snapshot = await users().get();
  return snapshot.docs.map(documentData);
}

export async function updateProviderApproval(uid, approved) {
  const ref = users().doc(uid);
  const snapshot = await ref.get();
  if (!snapshot.exists || snapshot.data().role !== 'provider') {
    throw new HttpError(404, 'Provider not found.');
  }
  await ref.update({ approved });
}
