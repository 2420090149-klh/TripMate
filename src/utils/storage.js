import { CATEGORY_MAP } from '../data/constants';
import { createSeedState } from '../data/seedData';
import { computeExpenseShares } from './settlements';

export const STORAGE_KEY = 'tripmate:v1:state';

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.trips)) return createSeedState();
    return {
      version: 1,
      activeTripId: parsed.activeTripId ?? null,
      trips: parsed.trips,
    };
  } catch {
    return createSeedState();
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugify(name = 'trip') {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tripmate'
  );
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTripCSV(trip) {
  const memberMap = Object.fromEntries((trip.members || []).map((m) => [m.id, m.name]));
  const headers = [
    'Date',
    'Title',
    'Category',
    `Amount (${trip.currency})`,
    'Original Amount',
    'Original Currency',
    'Exchange Rate',
    'Paid By',
    'Payment Method',
    'Split Type',
    'Participants & Shares',
    'Note',
  ];

  const rows = (trip.expenses || [])
    .slice()
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((exp) => {
      const shares = computeExpenseShares(exp, trip.currency);
      const splitSummary = Object.entries(shares)
        .map(([mid, amt]) => `${memberMap[mid] || mid}: ${amt}`)
        .join('; ');
      return [
        exp.date || '',
        exp.title || '',
        CATEGORY_MAP[exp.category]?.label || exp.category || 'Other',
        exp.amount ?? 0,
        exp.originalAmount ?? exp.amount ?? 0,
        exp.originalCurrency || trip.currency,
        exp.exchangeRate ?? 1,
        memberMap[exp.paidBy] || exp.paidBy || '',
        exp.paymentMethod || '',
        exp.splitType || 'equal',
        splitSummary,
        exp.note || '',
      ];
    });

  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  triggerDownload(`${slugify(trip.name)}-expenses.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportTripJSON(trip) {
  const payload = {
    app: 'TripMate',
    version: 1,
    exportedAt: new Date().toISOString(),
    trips: [trip],
  };
  triggerDownload(`${slugify(trip.name)}-backup.json`, JSON.stringify(payload, null, 2), 'application/json');
}

export function exportAllJSON(trips) {
  const payload = {
    app: 'TripMate',
    version: 1,
    exportedAt: new Date().toISOString(),
    trips,
  };
  triggerDownload(`tripmate-all-trips-backup.json`, JSON.stringify(payload, null, 2), 'application/json');
}

export function parseImportJSON(rawText) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'That file does not contain valid JSON.' };
  }

  let incomingTrips = [];
  if (Array.isArray(data?.trips)) {
    incomingTrips = data.trips;
  } else if (data && typeof data === 'object' && data.name && Array.isArray(data.members)) {
    incomingTrips = [data];
  } else if (Array.isArray(data)) {
    incomingTrips = data;
  }

  const validTrips = incomingTrips.filter(
    (t) =>
      t &&
      typeof t === 'object' &&
      typeof t.name === 'string' &&
      t.name.trim().length > 0 &&
      Array.isArray(t.members)
  );

  if (validTrips.length === 0) {
    return { ok: false, error: 'No valid TripMate trips found in this JSON file.' };
  }

  const sanitized = validTrips.map((t) => ({
    id: t.id || `trip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: t.name.trim(),
    destination: typeof t.destination === 'string' ? t.destination : '',
    startDate: typeof t.startDate === 'string' ? t.startDate : '',
    endDate: typeof t.endDate === 'string' ? t.endDate : '',
    currency: typeof t.currency === 'string' ? t.currency : 'INR',
    budget: Number.isFinite(Number(t.budget)) ? Number(t.budget) : 0,
    cover: typeof t.cover === 'string' ? t.cover : '/covers/mountains.jpg',
    status: t.status === 'completed' ? 'completed' : 'active',
    notes: typeof t.notes === 'string' ? t.notes : '',
    isSample: false,
    members: t.members.filter((m) => m && m.id && m.name),
    expenses: Array.isArray(t.expenses) ? t.expenses.filter((e) => e && e.id && Number.isFinite(Number(e.amount))) : [],
    settlements: Array.isArray(t.settlements)
      ? t.settlements.filter((s) => s && s.id && s.from && s.to && Number.isFinite(Number(s.amount)))
      : [],
  }));

  return { ok: true, trips: sanitized };
}
