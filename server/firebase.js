import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  : null;
const projectId = process.env.FIREBASE_PROJECT_ID
  || serviceAccount?.project_id
  || process.env.GOOGLE_CLOUD_PROJECT;

if (!projectId) {
  throw new Error('Set FIREBASE_PROJECT_ID or provide FIREBASE_SERVICE_ACCOUNT.');
}

const credential = serviceAccount
  ? cert(serviceAccount)
  : process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY
    ? cert({
      projectId,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    })
    : applicationDefault();

const app = getApps()[0] || initializeApp({ credential, projectId });

export const auth = getAuth(app);
export const db = getFirestore(app);
export { FieldValue };
