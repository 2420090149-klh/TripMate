import { CURRENCY_MAP } from '../data/constants';

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getCurrencyMeta(code) {
  return CURRENCY_MAP[code] || CURRENCY_MAP.USD;
}

export function formatMoney(amount, currencyCode = 'INR', { showSign = false, compact = false } = {}) {
  const meta = getCurrencyMeta(currencyCode);
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const isZero = Math.abs(num) < 0.005;
  const absVal = isZero ? 0 : Math.abs(num);

  let formatted;
  try {
    if (compact) {
      const compactLocale = meta.code === 'INR' ? 'en-IN' : 'en-US';
      formatted = new Intl.NumberFormat(compactLocale, {
        style: 'currency',
        currency: meta.code,
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(absVal);
    } else {
      formatted = new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: meta.code,
        minimumFractionDigits: meta.decimals === 0 ? 0 : Number.isInteger(absVal) ? 0 : 2,
        maximumFractionDigits: meta.decimals,
      }).format(absVal);
    }
  } catch {
    formatted = `${meta.symbol}${absVal.toFixed(meta.decimals)}`;
  }

  if (showSign && !isZero) {
    return num > 0 ? `+${formatted}` : `−${formatted}`;
  }
  if (num < 0 && !isZero) {
    return `−${formatted}`;
  }
  return formatted;
}

export function formatDate(dateStr, options = { month: 'short', day: 'numeric' }) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', options).format(dt);
}

export function formatDateRange(startDate, endDate) {
  if (!startDate && !endDate) return 'Dates flexible';
  if (startDate && !endDate) return `From ${formatDate(startDate, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  if (!startDate && endDate) return `Until ${formatDate(endDate, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  if (sy === ey && sm === em) {
    const startLabel = formatDate(startDate, { month: 'short', day: 'numeric' });
    const endDay = Number(endDate.split('-')[2]);
    return `${startLabel}–${endDay}, ${ey}`;
  }
  if (sy === ey) {
    return `${formatDate(startDate, { month: 'short', day: 'numeric' })} – ${formatDate(endDate, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }
  return `${formatDate(startDate, { month: 'short', day: 'numeric', year: 'numeric' })} – ${formatDate(endDate, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export function getTripDays(startDate, endDate) {
  if (!startDate || !endDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  const diff = Math.round((e - s) / 86400000) + 1;
  return Number.isFinite(diff) && diff > 0 ? diff : 1;
}

export function getDateSequence(startDate, endDate, fallbackDates = []) {
  const days = [];
  if (startDate && endDate) {
    const s = new Date(`${startDate}T00:00:00`);
    const e = new Date(`${endDate}T00:00:00`);
    const count = Math.round((e - s) / 86400000) + 1;
    if (count >= 1 && count <= 31) {
      for (let i = 0; i < count; i++) {
        const cur = new Date(s.getTime() + i * 86400000);
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        days.push(`${y}-${m}-${d}`);
      }
    }
  }
  const set = new Set([...days, ...fallbackDates.filter(Boolean)]);
  return Array.from(set).sort();
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function roundAmount(value, currencyCode = 'INR') {
  const meta = getCurrencyMeta(currencyCode);
  const factor = 10 ** meta.decimals;
  return Math.round((Number(value) || 0) * factor) / factor;
}
