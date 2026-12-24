import { formatMoney, getCurrencyMeta } from './format';

/**
 * Convert an expense amount into exact integer minor-unit shares per participant.
 * Guarantees the sum of returned minor-unit shares equals totalMinor exactly.
 */
export function computeExpenseSharesMinor(expense, currencyCode = 'INR') {
  const meta = getCurrencyMeta(currencyCode);
  const factor = 10 ** meta.decimals;
  const totalMinor = Math.round((Number(expense.amount) || 0) * factor);
  const splits = Array.isArray(expense.splits) ? expense.splits.filter((s) => s && s.memberId) : [];

  if (splits.length === 0 || totalMinor === 0) {
    return {};
  }

  const shares = {};
  const type = expense.splitType || 'equal';

  if (type === 'exact') {
    let sum = 0;
    splits.forEach((s) => {
      const val = Math.round((Number(s.value) || 0) * factor);
      shares[s.memberId] = val;
      sum += val;
    });
    // Guard against tiny rounding discrepancy from imported/converted items
    if (sum !== totalMinor && splits.length > 0) {
      const diff = totalMinor - sum;
      shares[splits[0].memberId] = (shares[splits[0].memberId] || 0) + diff;
    }
    return shares;
  }

  // Equal, percent, and shares all distribute proportionally by weight
  const weights = splits.map((s) => {
    if (type === 'equal') return 1;
    return Math.max(0, Number(s.value) || 0);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight <= 0) {
    return {};
  }

  let allocated = 0;
  const remainders = [];
  splits.forEach((s, idx) => {
    const exact = (totalMinor * weights[idx]) / totalWeight;
    const floored = Math.floor(exact);
    shares[s.memberId] = floored;
    allocated += floored;
    remainders.push({ memberId: s.memberId, frac: exact - floored });
  });

  // Largest remainder method distributes leftover minor units fairly
  let leftover = totalMinor - allocated;
  remainders.sort((a, b) => b.frac - a.frac);
  let i = 0;
  while (leftover > 0 && remainders.length > 0) {
    shares[remainders[i % remainders.length].memberId] += 1;
    leftover -= 1;
    i += 1;
  }

  return shares;
}

export function computeExpenseShares(expense, currencyCode = 'INR') {
  const factor = 10 ** getCurrencyMeta(currencyCode).decimals;
  const minor = computeExpenseSharesMinor(expense, currencyCode);
  const result = {};
  Object.entries(minor).forEach(([id, val]) => {
    result[id] = val / factor;
  });
  return result;
}

/**
 * Computes full trip financials: member ledgers, totals, category breakdown,
 * and minimum-transaction simplified settlement transfers.
 */
export function computeTripBalances(trip) {
  if (!trip) {
    return {
      totalSpent: 0,
      memberSummaries: [],
      transfers: [],
      byCategory: {},
      byDate: {},
      isSettled: true,
    };
  }

  const meta = getCurrencyMeta(trip.currency);
  const factor = 10 ** meta.decimals;
  const members = trip.members || [];
  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));

  const ledger = {};
  members.forEach((m) => {
    ledger[m.id] = {
      member: m,
      paidMinor: 0,
      shareMinor: 0,
      sentMinor: 0,
      receivedMinor: 0,
    };
  });

  let totalMinor = 0;
  const byCategoryMinor = {};
  const byDateMinor = {};

  (trip.expenses || []).forEach((exp) => {
    const expMinor = Math.round((Number(exp.amount) || 0) * factor);
    totalMinor += expMinor;

    const cat = exp.category || 'other';
    byCategoryMinor[cat] = (byCategoryMinor[cat] || 0) + expMinor;

    if (exp.date) {
      byDateMinor[exp.date] = (byDateMinor[exp.date] || 0) + expMinor;
    }

    if (exp.paidBy && ledger[exp.paidBy]) {
      ledger[exp.paidBy].paidMinor += expMinor;
    }

    const sharesMinor = computeExpenseSharesMinor(exp, trip.currency);
    Object.entries(sharesMinor).forEach(([mid, val]) => {
      if (ledger[mid]) {
        ledger[mid].shareMinor += val;
      }
    });
  });

  (trip.settlements || []).forEach((st) => {
    const amtMinor = Math.round((Number(st.amount) || 0) * factor);
    if (ledger[st.from] && ledger[st.to]) {
      ledger[st.from].sentMinor += amtMinor;
      ledger[st.to].receivedMinor += amtMinor;
    }
  });

  const memberSummaries = members.map((m) => {
    const row = ledger[m.id];
    const netMinor = row.paidMinor - row.shareMinor + row.sentMinor - row.receivedMinor;
    return {
      member: m,
      totalPaid: row.paidMinor / factor,
      totalShare: row.shareMinor / factor,
      totalSent: row.sentMinor / factor,
      totalReceived: row.receivedMinor / factor,
      netMinor,
      netBalance: netMinor / factor,
    };
  });

  // Greedy minimum-transfer debt simplifier
  const creditors = [];
  const debtors = [];
  memberSummaries.forEach((s) => {
    if (s.netMinor > 0) {
      creditors.push({ memberId: s.member.id, name: s.member.name, remaining: s.netMinor });
    } else if (s.netMinor < 0) {
      debtors.push({ memberId: s.member.id, name: s.member.name, remaining: Math.abs(s.netMinor) });
    }
  });

  creditors.sort((a, b) => b.remaining - a.remaining);
  debtors.sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const amountMinor = Math.min(c.remaining, d.remaining);

    if (amountMinor > 0) {
      transfers.push({
        from: d.memberId,
        fromMember: memberMap[d.memberId],
        to: c.memberId,
        toMember: memberMap[c.memberId],
        amount: amountMinor / factor,
      });
    }

    c.remaining -= amountMinor;
    d.remaining -= amountMinor;
    if (c.remaining <= 0) ci += 1;
    if (d.remaining <= 0) di += 1;
  }

  const byCategory = {};
  Object.entries(byCategoryMinor).forEach(([k, v]) => {
    byCategory[k] = v / factor;
  });

  const byDate = {};
  Object.entries(byDateMinor).forEach(([k, v]) => {
    byDate[k] = v / factor;
  });

  return {
    totalSpent: totalMinor / factor,
    memberSummaries: memberSummaries.sort((a, b) => b.netMinor - a.netMinor),
    transfers,
    byCategory,
    byDate,
    isSettled: transfers.length === 0,
  };
}

export function buildSettlementSummaryText(trip, balances) {
  const lines = [
    `TripMate Summary — ${trip.name}`,
    `Total Spent: ${formatMoney(balances.totalSpent, trip.currency)}`,
    trip.budget > 0 ? `Budget: ${formatMoney(trip.budget, trip.currency)}` : null,
    '',
  ].filter((l) => l !== null);

  if (balances.transfers.length === 0) {
    lines.push('All settled up! No pending transfers.');
  } else {
    lines.push('Settlement Plan:');
    balances.transfers.forEach((t) => {
      lines.push(`• ${t.fromMember?.name} → ${t.toMember?.name}: ${formatMoney(t.amount, trip.currency)}`);
    });
  }

  lines.push('');
  lines.push('Per Person:');
  balances.memberSummaries.forEach((s) => {
    const netLabel =
      Math.abs(s.netBalance) < 0.005
        ? 'Settled'
        : s.netBalance > 0
          ? `Gets back ${formatMoney(s.netBalance, trip.currency)}`
          : `Owes ${formatMoney(Math.abs(s.netBalance), trip.currency)}`;
    lines.push(`• ${s.member.name}: paid ${formatMoney(s.totalPaid, trip.currency)} | share ${formatMoney(s.totalShare, trip.currency)} (${netLabel})`);
  });

  return lines.join('\n');
}
