import { create } from 'zustand';
import { auth } from './firebase';
import { api } from './api';
import {
  onAuthStateChanged, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, EmailAuthProvider, linkWithCredential, sendPasswordResetEmail,
} from 'firebase/auth';
import { DEFAULT_SERVICES } from './data';

const byNewest = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);

export const friendlyError = (e) => ({
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
  'auth/admin-restricted-operation': 'Firebase is restricting account creation. Enable Anonymous sign-in and allow user sign-ups in the project settings.',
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
    get().loadServices().catch((error) => get().notify(friendlyError(error), 'err'));
    return onAuthStateChanged(auth, async (user) => {
      let profile = null;
      if (user && !user.isAnonymous) {
        try {
          profile = await api('/users/me');
        } catch (error) {
          if (error.status !== 404) get().notify(friendlyError(error), 'err');
        }
      }
      set({ user, profile, ready: true });
    });
  },

  // ---- auth ----
  signup: async ({ name, email, phone, password, role }) => {
    const currentUser = auth.currentUser;
    if (currentUser && !currentUser.isAnonymous) {
      try {
        const profile = await api('/users/me');
        set({ user: currentUser, profile });
        return;
      } catch (error) {
        if (error.status !== 404) throw error;
      }
    }

    const user = currentUser?.isAnonymous
      ? (await linkWithCredential(currentUser, EmailAuthProvider.credential(email, password))).user
      : (await createUserWithEmailAndPassword(auth, email, password)).user;
    const profile = await api('/users/me', {
      method: 'POST',
      body: { name, email, phone, role },
    });
    set({ user, profile });
  },
  login: async (email, password) => {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const profile = await api('/users/me');
    set({ user: credential.user, profile });
    return credential;
  },
  reset: (email) => sendPasswordResetEmail(auth, email),
  logout: async () => { await signOut(auth); set({ bookings: [], profile: null }); },

  // ---- services ----
  loadServices: async () => {
    const services = await api('/services');
    set({ services });
  },

  // ---- bookings (works for guests via anonymous auth) ----
  createBooking: async (fields) => {
    if (!auth.currentUser) await signInAnonymously(auth);
    const { name, phone, area, address, date, slot, problem, service } = fields;
    const result = await api('/bookings', {
      method: 'POST',
      body: {
        name, phone, area, address, date, slot, problem, serviceId: service?.id,
      },
    });
    return result.id;
  },
  loadMyBookings: async () => {
    if (!auth.currentUser) return set({ bookings: [] });
    const bookings = await api('/bookings/mine');
    set({ bookings: bookings.sort(byNewest) });
  },
  cancelBooking: async (id) => {
    await api(`/bookings/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' });
    await get().loadMyBookings();
  },
  reviewBooking: async (id, rating, review) => {
    await api(`/bookings/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: { rating, review },
    });
    await get().loadMyBookings();
  },

  // ---- provider ----
  loadJobs: async () => {
    const jobs = await api('/provider/jobs');
    set({ jobs });
  },
  acceptJob: async (id) => {
    await api(`/provider/jobs/${encodeURIComponent(id)}/accept`, { method: 'PATCH' });
    await get().loadJobs();
  },
  completeJob: async (id) => {
    await api(`/provider/jobs/${encodeURIComponent(id)}/complete`, { method: 'PATCH' });
    await get().loadJobs();
  },
  releaseJob: async (id) => {
    await api(`/provider/jobs/${encodeURIComponent(id)}/release`, { method: 'PATCH' });
    await get().loadJobs();
  },
  getContact: (id) => api(`/bookings/${encodeURIComponent(id)}/contact`),

  // ---- admin ----
  loadAdmin: async () => {
    const admin = await api('/admin/dashboard');
    set({ admin });
  },
  setApproved: async (uid, approved) => {
    await api(`/admin/users/${encodeURIComponent(uid)}/approval`, {
      method: 'PATCH',
      body: { approved },
    });
    await get().loadAdmin();
  },
  addService: async (service) => {
    await api('/admin/services', { method: 'POST', body: service });
    await get().loadServices();
  },
  seedServices: async () => {
    await api('/admin/services/seed', { method: 'POST' });
    await get().loadServices();
  },
}));
