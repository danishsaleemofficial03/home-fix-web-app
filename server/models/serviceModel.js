import { DEFAULT_SERVICES } from '../../src/data.js';
import { db } from '../firebase.js';
import { documentData } from './firestoreUtils.js';

const services = () => db.collection('services');

export async function listServices() {
  const snapshot = await services().get();
  return snapshot.empty ? DEFAULT_SERVICES : snapshot.docs.map(documentData);
}

export async function findService(id) {
  const snapshot = await services().doc(id).get();
  return snapshot.exists
    ? documentData(snapshot)
    : DEFAULT_SERVICES.find((service) => service.id === id) || null;
}

export async function createService(service) {
  const ref = services().doc();
  await ref.create(service);
  return { id: ref.id, ...service };
}

export async function seedDefaultServices() {
  const batch = db.batch();
  DEFAULT_SERVICES.forEach(({ id, ...service }) => {
    batch.set(services().doc(id), service);
  });
  await batch.commit();
  return DEFAULT_SERVICES.length;
}
