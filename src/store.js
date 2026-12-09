import { create } from 'zustand';
import { auth, db } from './firebase';
import {
  onAuthStateChanged, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, EmailAuthProvider, linkWithCredential, sendPasswordResetEmail,
} from 'firebase/auth';
import {
  doc, getDoc, setDoc, addDoc, collection, getDocs, query, where, updateDoc, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SERVICES } from './data';

const byNewest = (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

export const friendlyError = (e) => ({
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
  'auth/credential-already-in-use': 'This email already has an account. Log in instead.',
  'permission-denied': 'You do not have permission to do that.',
}[e?.code] || e?.message || 'Something went wrong. Please try again.');

export const useStore = create((set, get) => ({
  user: null, profile: null, ready: false,
  services: DEFAULT_SERVICES, bookings: [], toast: null,
  jobs: { open: [], mine: [] }, admin: { users: [], bookings: [] },

  notify: (msg, type = 'ok') => {
    set({ toast: { msg, type } });
    setTimeout(() => set({ toast: null }), 3800);
  },

  init: () => {
    get().loadServices();
    onAuthStateChanged(auth, async (u) => {
      let profile = null;
      if (u && !u.isAnonymous) {
        const s = await getDoc(doc(db, 'users', u.uid)).catch(() => null);
        profile = s?.exists() ? s.data() : null;
      }
      set({ user: u, profile, ready: true });
    });
  },

  // ---- auth ----
  signup: async ({ name, email, phone, password, role }) => {
    const cur = auth.currentUser;
    // Guests keep the bookings they already made: we upgrade the anonymous account.
    const cred = cur?.isAnonymous
      ? await linkWithCredential(cur, EmailAuthProvider.credential(email, password))
      : await createUserWithEmailAndPassword(auth, email, password);
    const profile = { name, email, phone, role, approved: false, createdAt: serverTimestamp() };
    await setDoc(doc(db, 'users', cred.user.uid), profile);
    set({ user: cred.user, profile });
  },
  login: (email, password) => signInWithEmailAndPassword(auth, email, password),
  reset: (email) => sendPasswordResetEmail(auth, email),
  logout: async () => { await signOut(auth); set({ bookings: [], profile: null }); },

  // ---- services ----
  loadServices: async () => {
    try {
      const list = rows(await getDocs(collection(db, 'services')));
      if (list.length) set({ services: list });
    } catch { /* fall back to defaults */ }
  },

  // ---- bookings (works for guests via anonymous auth) ----
  createBooking: async (f) => {
    if (!auth.currentUser) await signInAnonymously(auth);
    const uid = auth.currentUser.uid;
    const ref = doc(collection(db, 'bookings'));
    const batch = writeBatch(db);
    batch.set(ref, {
      uid, guest: auth.currentUser.isAnonymous, customerName: f.name,
      serviceId: f.service.id, serviceName: f.service.name, startingPrice: f.service.price,
      area: f.area, date: f.date, slot: f.slot, problem: f.problem,
      status: 'Pending', providerId: null, providerName: null, createdAt: serverTimestamp(),
    });
    // phone + full address live in a private sub-document, revealed to a provider only after accepting
    batch.set(doc(ref, 'private', 'contact'), { uid, phone: f.phone, address: f.address });
    await batch.commit();
    return ref.id;
  },
  loadMyBookings: async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return set({ bookings: [] });
    const snap = await getDocs(query(collection(db, 'bookings'), where('uid', '==', uid)));
    set({ bookings: rows(snap).sort(byNewest) });
  },
  cancelBooking: async (id) => {
    await updateDoc(doc(db, 'bookings', id), { status: 'Cancelled' });
    await get().loadMyBookings();
  },
  reviewBooking: async (id, rating, review) => {
    await updateDoc(doc(db, 'bookings', id), { rating, review });
    await get().loadMyBookings();
  },

  // ---- provider ----
  loadJobs: async () => {
    const uid = auth.currentUser.uid;
    const [o, m] = await Promise.all([
      getDocs(query(collection(db, 'bookings'), where('status', '==', 'Pending'))),
      getDocs(query(collection(db, 'bookings'), where('providerId', '==', uid))),
    ]);
    set({ jobs: { open: rows(o).sort(byNewest), mine: rows(m).sort(byNewest) } });
  },
  acceptJob: async (id) => {
    const { profile } = get();
    await updateDoc(doc(db, 'bookings', id), { status: 'Confirmed', providerId: auth.currentUser.uid, providerName: profile.name });
    await get().loadJobs();
  },
  completeJob: async (id) => { await updateDoc(doc(db, 'bookings', id), { status: 'Completed' }); await get().loadJobs(); },
  releaseJob: async (id) => {
    await updateDoc(doc(db, 'bookings', id), { status: 'Pending', providerId: null, providerName: null });
    await get().loadJobs();
  },
  getContact: async (id) => (await getDoc(doc(db, 'bookings', id, 'private', 'contact'))).data(),

  // ---- admin ----
  loadAdmin: async () => {
    const [u, b] = await Promise.all([getDocs(collection(db, 'users')), getDocs(collection(db, 'bookings'))]);
    set({ admin: { users: rows(u), bookings: rows(b).sort(byNewest) } });
  },
  setApproved: async (uid, approved) => { await updateDoc(doc(db, 'users', uid), { approved }); await get().loadAdmin(); },
  addService: async (s) => { await addDoc(collection(db, 'services'), s); await get().loadServices(); },
  seedServices: async () => {
    await Promise.all(DEFAULT_SERVICES.map(({ id, ...s }) => setDoc(doc(db, 'services', id), s)));
    await get().loadServices();
  },
}));
