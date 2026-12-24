import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

const TRIPS_COL = 'trips';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous chars
const VALID_CATEGORIES = new Set(['food', 'stay', 'transport', 'activities', 'shopping', 'other']);
const VALID_SPLITS = new Set(['equal', 'exact', 'percent', 'shares']);

function tripDocRef(tripId) {
  return doc(db, TRIPS_COL, tripId);
}

function subColRef(tripId, name) {
  return collection(db, TRIPS_COL, tripId, name);
}

function subDocRef(tripId, name, docId) {
  return doc(db, TRIPS_COL, tripId, name, docId);
}

export function generateJoinCode() {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    throw new Error('Secure random generator is unavailable in this browser.');
  }
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `TM${suffix}`;
}

export function normalizeJoinCode(raw = '') {
  return String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidJoinCode(raw = '') {
  return /^TM[A-HJ-NP-Z2-9]{10,14}$/.test(normalizeJoinCode(raw));
}

export function formatJoinCode(code = '') {
  const norm = normalizeJoinCode(code);
  if (norm.length === 12 && norm.startsWith('TM')) {
    return `${norm.slice(0, 2)}-${norm.slice(2, 7)}-${norm.slice(7, 12)}`;
  }
  if (norm.length === 10 && norm.startsWith('TM')) {
    return `${norm.slice(0, 2)}-${norm.slice(2, 6)}-${norm.slice(6, 10)}`;
  }
  return norm;
}

function sanitizeCover(cover) {
  if (typeof cover === 'string' && /^\/covers\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(cover)) {
    return cover;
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

function buildTripMeta(trip) {
  const { startDate, endDate } = normalizeDates(trip.startDate, trip.endDate);
  const safeName =
    String(trip.name || 'Untitled Trip').replace(/[\r\n]+/g, ' ').trim().slice(0, 120) ||
    'Untitled Trip';

  return {
    name: safeName,
    destination: String(trip.destination || '').slice(0, 160),
    startDate,
    endDate,
    currency: sanitizeCurrency(trip.currency),
    budget: Math.min(100000000000, Math.max(0, Number(trip.budget) || 0)),
    cover: sanitizeCover(trip.cover),
    status: trip.status === 'completed' ? 'completed' : 'active',
    notes: String(trip.notes || '').slice(0, 2000),
    updatedAt: serverTimestamp(),
  };
}

function buildMemberDoc(member, uid, includeCreateMeta = true) {
  const color = typeof member.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(member.color) ? member.color : '#606B66';
  const base = {
    id: String(member.id).slice(0, 80),
    name: String(member.name || 'Traveler').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Traveler',
    color,
  };
  if (includeCreateMeta) {
    base.addedByUid = uid;
    base.createdAt = serverTimestamp();
  }
  return base;
}

function buildExpenseDoc(expense, uid, includeCreateMeta = true) {
  const splits = Array.isArray(expense.splits)
    ? expense.splits
        .filter((s) => s && typeof s === 'object' && s.memberId)
        .slice(0, 30)
        .map((s) => ({
          memberId: String(s.memberId).slice(0, 80),
          value: Math.min(100000000000, Math.max(0, Number.isFinite(Number(s.value)) ? Number(s.value) : 0)),
        }))
    : [];

  const paidBy = String(expense.paidBy || 'm-you').trim().slice(0, 80) || 'm-you';
  const base = {
    id: String(expense.id).slice(0, 80),
    title: String(expense.title || 'Expense').replace(/[\r\n]+/g, ' ').trim().slice(0, 120) || 'Expense',
    amount: Math.min(100000000000, Math.max(0, Number.isFinite(Number(expense.amount)) ? Number(expense.amount) : 0)),
    originalAmount: Math.min(100000000000, Math.max(0, Number.isFinite(Number(expense.originalAmount ?? expense.amount)) ? Number(expense.originalAmount ?? expense.amount) : 0)),
    originalCurrency: sanitizeCurrency(expense.originalCurrency),
    exchangeRate: Math.min(1000000, Math.max(0.000001, Number.isFinite(Number(expense.exchangeRate)) ? Number(expense.exchangeRate) : 1)),
    date: sanitizeDate(expense.date),
    category: VALID_CATEGORIES.has(expense.category) ? expense.category : 'other',
    paidBy,
    paymentMethod: String(expense.paymentMethod || '').slice(0, 40),
    splitType: VALID_SPLITS.has(expense.splitType) ? expense.splitType : 'equal',
    splits: splits.length > 0 ? splits : [{ memberId: paidBy, value: 1 }],
    note: String(expense.note || '').slice(0, 500),
    updatedAt: serverTimestamp(),
  };
  if (includeCreateMeta) {
    base.addedByUid = uid;
    base.createdAt = serverTimestamp();
  }
  return base;
}

function buildSettlementDoc(st, uid, includeCreateMeta = true) {
  const base = {
    id: String(st.id).slice(0, 80),
    from: String(st.from || '').slice(0, 80),
    to: String(st.to || '').slice(0, 80),
    amount: Math.min(100000000000, Math.max(0.01, Number(st.amount) || 0)),
    date: sanitizeDate(st.date),
    note: String(st.note || '').slice(0, 300),
  };
  if (includeCreateMeta) {
    base.addedByUid = uid;
    base.createdAt = serverTimestamp();
  }
  return base;
}

/**
 * Subscribes to all trips the user belongs to, plus their live subcollections
 * (members, expenses, settlements), merging them into complete trip objects.
 */
export function subscribeUserTrips(uid, onData, onError) {
  const q = query(collection(db, TRIPS_COL), where('memberIds', 'array-contains', uid));
  const tripMetaMap = new Map();
  const membersMap = new Map();
  const expensesMap = new Map();
  const settlementsMap = new Map();
  const subUnsubs = new Map();

  const emit = () => {
    const merged = Array.from(tripMetaMap.values()).map((meta) => ({
      ...meta,
      members: membersMap.get(meta.id) || [],
      expenses: expensesMap.get(meta.id) || [],
      settlements: settlementsMap.get(meta.id) || [],
    }));
    merged.sort((a, b) => {
      const ta = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const tb = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    });
    onData(merged);
  };

  const cleanupSub = (tripId) => {
    const list = subUnsubs.get(tripId);
    if (list) {
      list.forEach((fn) => fn());
      subUnsubs.delete(tripId);
    }
    membersMap.delete(tripId);
    expensesMap.delete(tripId);
    settlementsMap.delete(tripId);
  };

  const attachSub = (tripId) => {
    if (subUnsubs.has(tripId)) return;
    const u1 = onSnapshot(
      subColRef(tripId, 'members'),
      (snap) => {
        membersMap.set(tripId, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `${TRIPS_COL}/${tripId}/members`);
        } catch (wrapped) {
          onError?.(wrapped);
        }
      }
    );
    const u2 = onSnapshot(
      subColRef(tripId, 'expenses'),
      (snap) => {
        expensesMap.set(tripId, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `${TRIPS_COL}/${tripId}/expenses`);
        } catch (wrapped) {
          onError?.(wrapped);
        }
      }
    );
    const u3 = onSnapshot(
      subColRef(tripId, 'settlements'),
      (snap) => {
        settlementsMap.set(tripId, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        emit();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `${TRIPS_COL}/${tripId}/settlements`);
        } catch (wrapped) {
          onError?.(wrapped);
        }
      }
    );
    subUnsubs.set(tripId, [u1, u2, u3]);
  };

  const unsubMain = onSnapshot(
    q,
    (snapshot) => {
      const present = new Set();
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const id = data.id || d.id;
        present.add(id);
        tripMetaMap.set(id, { ...data, id, joinCode: data.joinCode || id });
        attachSub(id);
      });
      Array.from(tripMetaMap.keys()).forEach((id) => {
        if (!present.has(id)) {
          tripMetaMap.delete(id);
          cleanupSub(id);
        }
      });
      emit();
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, TRIPS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );

  return () => {
    unsubMain();
    Array.from(subUnsubs.keys()).forEach(cleanupSub);
  };
}

export async function createTripInCloud(uid, trip) {
  const code = generateJoinCode();
  const path = `${TRIPS_COL}/${code}`;
  try {
    await setDoc(tripDocRef(code), {
      id: code,
      joinCode: code,
      ownerId: uid,
      memberIds: [uid],
      revokedIds: [],
      sharingEnabled: !trip.isSample,
      isSample: Boolean(trip.isSample),
      ...buildTripMeta(trip),
      createdAt: serverTimestamp(),
    });

    const ops = [];
    (trip.members || []).forEach((m) =>
      ops.push({ ref: subDocRef(code, 'members', String(m.id).slice(0, 80)), data: buildMemberDoc(m, uid, true) })
    );
    (trip.expenses || []).forEach((e) =>
      ops.push({ ref: subDocRef(code, 'expenses', String(e.id).slice(0, 80)), data: buildExpenseDoc(e, uid, true) })
    );
    (trip.settlements || []).forEach((s) =>
      ops.push({ ref: subDocRef(code, 'settlements', String(s.id).slice(0, 80)), data: buildSettlementDoc(s, uid, true) })
    );

    const chunkSize = 400;
    for (let i = 0; i < ops.length; i += chunkSize) {
      const batch = writeBatch(db);
      ops.slice(i, i + chunkSize).forEach((op) => batch.set(op.ref, op.data));
      await batch.commit();
    }
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function batchCreateTripsInCloud(uid, trips) {
  const ids = [];
  for (const trip of trips) {
    ids.push(await createTripInCloud(uid, trip));
  }
  return ids;
}

export async function updateTripMetaInCloud(trip, { isOwner = false } = {}) {
  const code = normalizeJoinCode(trip.id);
  const path = `${TRIPS_COL}/${code}`;
  const payload = isOwner
    ? {
        ...buildTripMeta(trip),
        ...(typeof trip.sharingEnabled === 'boolean' ? { sharingEnabled: trip.sharingEnabled } : {}),
      }
    : {
        notes: String(trip.notes || '').slice(0, 2000),
        updatedAt: serverTimestamp(),
      };
  try {
    await updateDoc(tripDocRef(code), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMemberInCloud(tripId, uid, member, isEdit = false) {
  const code = normalizeJoinCode(tripId);
  const id = String(member.id).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/members/${id}`;
  try {
    if (isEdit) {
      await updateDoc(subDocRef(code, 'members', id), buildMemberDoc(member, uid, false));
    } else {
      await setDoc(subDocRef(code, 'members', id), buildMemberDoc(member, uid, true));
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMemberInCloud(tripId, memberId) {
  const code = normalizeJoinCode(tripId);
  const id = String(memberId).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/members/${id}`;
  try {
    await deleteDoc(subDocRef(code, 'members', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveExpenseInCloud(tripId, uid, expense, isEdit = false) {
  const code = normalizeJoinCode(tripId);
  const id = String(expense.id).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/expenses/${id}`;
  try {
    if (isEdit) {
      await updateDoc(subDocRef(code, 'expenses', id), buildExpenseDoc(expense, uid, false));
    } else {
      await setDoc(subDocRef(code, 'expenses', id), buildExpenseDoc(expense, uid, true));
    }
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteExpenseInCloud(tripId, expenseId) {
  const code = normalizeJoinCode(tripId);
  const id = String(expenseId).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/expenses/${id}`;
  try {
    await deleteDoc(subDocRef(code, 'expenses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSettlementInCloud(tripId, uid, settlement) {
  const code = normalizeJoinCode(tripId);
  const id = String(settlement.id).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/settlements/${id}`;
  try {
    await setDoc(subDocRef(code, 'settlements', id), buildSettlementDoc(settlement, uid, true));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSettlementInCloud(tripId, settlementId) {
  const code = normalizeJoinCode(tripId);
  const id = String(settlementId).slice(0, 80);
  const path = `${TRIPS_COL}/${code}/settlements/${id}`;
  try {
    await deleteDoc(subDocRef(code, 'settlements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleTripSharingInCloud(tripId, enabled) {
  const code = normalizeJoinCode(tripId);
  const path = `${TRIPS_COL}/${code}`;
  try {
    await updateDoc(tripDocRef(code), {
      sharingEnabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Blind self-join update — never reads trip data before joining, uniform error message.
 */
export async function joinTripByCode(uid, rawCode, existingTripIds = []) {
  const code = normalizeJoinCode(rawCode);
  if (!isValidJoinCode(code)) {
    return { ok: false, error: 'Enter a valid trip code (for example: TM-A7K9M-4X2P8).' };
  }
  if (existingTripIds.includes(code)) {
    return { ok: true, tripId: code, alreadyMember: true };
  }
  try {
    await updateDoc(tripDocRef(code), {
      memberIds: arrayUnion(uid),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, tripId: code, alreadyMember: false };
  } catch {
    return {
      ok: false,
      error: 'Could not join with that code. Double-check the code or ask the owner to enable sharing.',
    };
  }
}

export async function leaveTripInCloud(uid, tripId) {
  const code = normalizeJoinCode(tripId);
  const path = `${TRIPS_COL}/${code}`;
  try {
    await updateDoc(tripDocRef(code), {
      memberIds: arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTripFromCloud(tripId, uid) {
  const code = normalizeJoinCode(tripId);
  const path = `${TRIPS_COL}/${code}`;
  try {
    const tripSnap = await getDocFromServer(tripDocRef(code));
    if (!tripSnap.exists()) return;
    if (tripSnap.data().ownerId !== uid) {
      throw new Error('Only the trip owner can delete this trip.');
    }

    const [membersSnap, expensesSnap, settlementsSnap] = await Promise.all([
      getDocsFromServer(subColRef(code, 'members')),
      getDocsFromServer(subColRef(code, 'expenses')),
      getDocsFromServer(subColRef(code, 'settlements')),
    ]);

    const refs = [
      ...membersSnap.docs.map((d) => d.ref),
      ...expensesSnap.docs.map((d) => d.ref),
      ...settlementsSnap.docs.map((d) => d.ref),
    ];
    const chunkSize = 400;
    for (let i = 0; i < refs.length; i += chunkSize) {
      const batch = writeBatch(db);
      refs.slice(i, i + chunkSize).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    await deleteDoc(tripDocRef(code));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
