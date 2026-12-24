import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

function tripsCollectionRef(uid) {
  return collection(db, 'users', uid, 'trips');
}

function tripDocRef(uid, tripId) {
  return doc(db, 'users', uid, 'trips', tripId);
}

export function sanitizeTripId(rawId) {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  if (cleaned) return cleaned;
  return `trip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeCover(cover) {
  if (typeof cover !== 'string') return '/covers/mountains.jpg';
  if (
    /^\/covers\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(cover) ||
    /^https:\/\/[^\s]+$/.test(cover)
  ) {
    return cover.slice(0, 500);
  }
  return '/covers/mountains.jpg';
}

function sanitizeDate(value) {
  if (typeof value !== 'string') return '';
  return /^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value) ? value : '';
}

function sanitizeCurrency(code) {
  if (typeof code === 'string' && /^[A-Z]{3,10}$/.test(code.trim().toUpperCase())) {
    return code.trim().toUpperCase();
  }
  return 'INR';
}

function normalizeDates(startDate, endDate) {
  const s = sanitizeDate(startDate);
  const e = sanitizeDate(endDate);
  if (s && e && e < s) return { startDate: s, endDate: s };
  return { startDate: s, endDate: e };
}

function buildMutableFields(trip) {
  const members =
    Array.isArray(trip.members) && trip.members.length > 0
      ? trip.members.slice(0, 30)
      : [{ id: 'm-you', name: 'You', color: '#C4552D' }];
  const { startDate, endDate } = normalizeDates(trip.startDate, trip.endDate);

  return {
    name: String(trip.name || 'Untitled Trip').trim().slice(0, 120) || 'Untitled Trip',
    destination: String(trip.destination || '').slice(0, 160),
    startDate,
    endDate,
    currency: sanitizeCurrency(trip.currency),
    budget: Math.min(100000000000, Math.max(0, Number(trip.budget) || 0)),
    cover: sanitizeCover(trip.cover),
    status: trip.status === 'completed' ? 'completed' : 'active',
    notes: String(trip.notes || '').slice(0, 2000),
    isSample: Boolean(trip.isSample),
    members,
    expenses: Array.isArray(trip.expenses) ? trip.expenses.slice(0, 250) : [],
    settlements: Array.isArray(trip.settlements) ? trip.settlements.slice(0, 250) : [],
    updatedAt: serverTimestamp(),
  };
}

export function subscribeUserTrips(uid, onData, onError) {
  const path = `users/${uid}/trips`;
  return onSnapshot(
    tripsCollectionRef(uid),
    (snapshot) => {
      const trips = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          ...data,
          id: data.id || d.id,
        };
      });
      trips.sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
        const tb = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
      onData(trips);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function createTripInCloud(uid, trip) {
  const id = sanitizeTripId(trip.id);
  const path = `users/${uid}/trips/${id}`;
  const payload = {
    id,
    ownerId: uid,
    ...buildMutableFields(trip),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(tripDocRef(uid, id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTripInCloud(uid, trip) {
  const id = sanitizeTripId(trip.id);
  const path = `users/${uid}/trips/${id}`;
  try {
    await updateDoc(tripDocRef(uid, id), buildMutableFields(trip));
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTripFromCloud(uid, tripId) {
  const id = sanitizeTripId(tripId);
  const path = `users/${uid}/trips/${id}`;
  try {
    await deleteDoc(tripDocRef(uid, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function batchCreateTripsInCloud(uid, trips) {
  const path = `users/${uid}/trips`;
  try {
    const batch = writeBatch(db);
    const createdIds = [];
    trips.forEach((trip) => {
      const id = sanitizeTripId(trip.id);
      createdIds.push(id);
      batch.set(tripDocRef(uid, id), {
        id,
        ownerId: uid,
        ...buildMutableFields(trip),
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return createdIds;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
