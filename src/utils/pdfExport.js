import { CATEGORIES, CATEGORY_MAP } from '../data/constants';
import { formatDate, formatDateRange, getCurrencyMeta, getTripDays } from './format';
import { computeExpenseShares, computeTripBalances } from './settlements';

function formatPdfMoney(amount, currencyCode = 'INR', { showSign = false } = {}) {
  const meta = getCurrencyMeta(currencyCode);
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const isZero = Math.abs(num) < 0.005;
  const absVal = isZero ? 0 : Math.abs(num);
  const numStr = new Intl.NumberFormat(meta.locale === 'en-IN' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: meta.decimals === 0 ? 0 : Number.isInteger(absVal) ? 0 : 2,
    maximumFractionDigits: meta.decimals,
  }).format(absVal);

  const prefix = showSign && !isZero ? (num > 0 ? '+' : '-') : num < 0 && !isZero ? '-' : '';
  return `${prefix}${meta.code} ${numStr}`;
}

function pdfSafeText(str = '') {
  return String(str ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/–|—/g, '-')
    .replace(/→/g, '->')
    .replace(/−/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function slugify(name = 'trip') {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tripmate'
  );
}

/**
 * Generates and downloads a formatted A4 PDF report for a single TripMate trip.
 * Uses dynamic imports so jsPDF only loads when the user clicks PDF Export.
 */
export async function exportTripPDF(trip) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentW = pageW - margin * 2;

  const balances = computeTripBalances(trip);
  const memberMap = Object.fromEntries((trip.members || []).map((m) => [m.id, m.name]));
  const days = getTripDays(trip.startDate, trip.endDate);
  const perPerson = balances.totalSpent / Math.max(1, (trip.members || []).length);
  const dailyAvg = balances.totalSpent / days;

  // Palette matching TripMate warm editorial design
  const INK = [23, 33, 29];
  const MUTED = [100, 112, 106];
  const TERRACOTTA = [196, 85, 45];
  const PINE = [29, 106, 82];
  const DANGER = [180, 60, 46];
  const PAPER = [250, 248, 244];
  const SUBTLE = [243, 239, 232];
  const BORDER = [227, 220, 208];

  // Header Banner
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 112, 'F');
  doc.setFillColor(...TERRACOTTA);
  doc.rect(0, 112, pageW, 4, 'F');

  doc.setTextColor(250, 248, 244);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('TRIPMATE  |  TRIP EXPENSE REPORT', margin, 32);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(pdfSafeText(trip.name), margin, 64);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(218, 222, 219);
  const metaParts = [
    trip.destination ? pdfSafeText(trip.destination) : null,
    pdfSafeText(formatDateRange(trip.startDate, trip.endDate)) + ` (${days} ${days === 1 ? 'day' : 'days'})`,
    trip.status === 'completed' ? 'Completed' : 'Active',
  ].filter(Boolean);
  doc.text(metaParts.join('   •   ').replace(/•/g, '|'), margin, 86);

  doc.setFontSize(8.5);
  doc.setTextColor(188, 196, 192);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
    pageW - margin,
    32,
    { align: 'right' }
  );

  // KPI Strip
  let y = 136;
  const kpiGap = 10;
  const kpiW = (contentW - kpiGap * 3) / 4;
  const hasBudget = trip.budget > 0;
  const remaining = trip.budget - balances.totalSpent;

  const kpis = [
    {
      label: 'TOTAL SPENT',
      value: formatPdfMoney(balances.totalSpent, trip.currency),
      sub: `${(trip.expenses || []).length} expenses`,
      color: INK,
    },
    {
      label: hasBudget ? (remaining < 0 ? 'OVER BUDGET' : 'REMAINING') : 'BUDGET',
      value: hasBudget ? formatPdfMoney(Math.abs(remaining), trip.currency) : 'Not set',
      sub: hasBudget ? `of ${formatPdfMoney(trip.budget, trip.currency)}` : `${trip.currency}`,
      color: hasBudget ? (remaining < 0 ? DANGER : PINE) : INK,
    },
    {
      label: 'AVG / PERSON',
      value: formatPdfMoney(perPerson, trip.currency),
      sub: `${(trip.members || []).length} travelers`,
      color: INK,
    },
    {
      label: 'DAILY AVERAGE',
      value: formatPdfMoney(dailyAvg, trip.currency),
      sub: `Over ${days} ${days === 1 ? 'day' : 'days'}`,
      color: INK,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (kpiW + kpiGap);
    doc.setFillColor(...PAPER);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(x, y, kpiW, 56, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(k.label, x + 10, y + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 10, y + 34, { maxWidth: kpiW - 20 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(k.sub, x + 10, y + 47);
  });

  y += 78;

  const drawSectionHeading = (title) => {
    if (y > pageH - 120) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(title, margin, y);
    y += 10;
  };

  // Settlement Plan
  drawSectionHeading('Settlement Plan');
  if (balances.transfers.length === 0) {
    doc.setFillColor(230, 242, 237);
    doc.setDrawColor(191, 224, 211);
    doc.roundedRect(margin, y, contentW, 28, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PINE);
    doc.text('All settled up. Zero pending transfers remaining.', margin + 12, y + 18);
    y += 44;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['From', 'To', 'Action', 'Amount']],
      body: balances.transfers.map((t) => [
        pdfSafeText(t.fromMember?.name || 'Member'),
        pdfSafeText(t.toMember?.name || 'Member'),
        pdfSafeText(`${t.fromMember?.name || 'Member'} pays ${t.toMember?.name || 'Member'}`),
        formatPdfMoney(t.amount, trip.currency),
      ]),
      theme: 'grid',
      headStyles: { fillColor: TERRACOTTA, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: INK, cellPadding: 6 },
      alternateRowStyles: { fillColor: PAPER },
      columnStyles: { 3: { halign: 'right', fontStyle: 'bold' } },
      styles: { lineColor: BORDER, lineWidth: 0.5 },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  // Member Balances
  drawSectionHeading('Member Balances');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Traveler', 'Paid', 'Fair Share', 'Sent', 'Received', 'Net Balance']],
    body: balances.memberSummaries.map((s) => [
      pdfSafeText(s.member.name),
      formatPdfMoney(s.totalPaid, trip.currency),
      formatPdfMoney(s.totalShare, trip.currency),
      formatPdfMoney(s.totalSent, trip.currency),
      formatPdfMoney(s.totalReceived, trip.currency),
      Math.abs(s.netBalance) < 0.005
        ? 'Settled'
        : `${formatPdfMoney(s.netBalance, trip.currency, { showSign: true })}`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: INK, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: INK, cellPadding: 6 },
    alternateRowStyles: { fillColor: PAPER },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 5) {
        const text = String(data.cell.raw || '');
        if (text.startsWith('+')) data.cell.styles.textColor = PINE;
        else if (text.startsWith('-')) data.cell.styles.textColor = DANGER;
        else data.cell.styles.textColor = MUTED;
      }
    },
    styles: { lineColor: BORDER, lineWidth: 0.5 },
  });
  y = doc.lastAutoTable.finalY + 22;

  // Category Breakdown
  const catRows = CATEGORIES.map((c) => {
    const val = balances.byCategory[c.id] || 0;
    return {
      label: c.label,
      value: val,
      pct: balances.totalSpent > 0 ? (val / balances.totalSpent) * 100 : 0,
    };
  })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);

  if (catRows.length > 0) {
    drawSectionHeading('Spending by Category');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category', 'Share of Total', 'Amount']],
      body: catRows.map((r) => [
        r.label,
        `${r.pct.toFixed(1)}%`,
        formatPdfMoney(r.value, trip.currency),
      ]),
      theme: 'grid',
      headStyles: { fillColor: PINE, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: INK, cellPadding: 6 },
      alternateRowStyles: { fillColor: PAPER },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right', fontStyle: 'bold' },
      },
      styles: { lineColor: BORDER, lineWidth: 0.5 },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  // Expenses Ledger
  drawSectionHeading(`Expenses Ledger (${(trip.expenses || []).length})`);
  const sortedExpenses = (trip.expenses || [])
    .slice()
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  if (sortedExpenses.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text('No expenses recorded for this trip yet.', margin, y + 10);
    y += 28;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Date', 'Expense', 'Category', 'Paid By', 'Split', 'Amount']],
      body: sortedExpenses.map((exp) => {
        const shares = computeExpenseShares(exp, trip.currency);
        const splitNames = Object.keys(shares)
          .map((mid) => memberMap[mid] || mid)
          .join(', ');
        const desc = exp.note ? `${exp.title}\n${exp.note}` : exp.title;
        return [
          exp.date ? formatDate(exp.date, { month: 'short', day: 'numeric', year: 'numeric' }) : '-',
          pdfSafeText(desc),
          CATEGORY_MAP[exp.category]?.label || 'Other',
          pdfSafeText(memberMap[exp.paidBy] || 'Unknown'),
          pdfSafeText(`${exp.splitType || 'equal'} (${splitNames})`),
          formatPdfMoney(exp.amount, trip.currency),
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: INK, textColor: 255, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 7.8, textColor: INK, cellPadding: 5.5, valign: 'top' },
      alternateRowStyles: { fillColor: PAPER },
      columnStyles: {
        0: { cellWidth: 66 },
        1: { cellWidth: 148 },
        2: { cellWidth: 68 },
        3: { cellWidth: 58 },
        4: { cellWidth: 96 },
        5: { halign: 'right', fontStyle: 'bold', cellWidth: 79 },
      },
      styles: { lineColor: BORDER, lineWidth: 0.5, overflow: 'linebreak' },
    });
    y = doc.lastAutoTable.finalY + 22;
  }

  // Recorded Settlements
  if ((trip.settlements || []).length > 0) {
    drawSectionHeading(`Recorded Settlements (${trip.settlements.length})`);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Date', 'From', 'To', 'Note', 'Amount']],
      body: trip.settlements.map((st) => [
        st.date ? formatDate(st.date, { month: 'short', day: 'numeric', year: 'numeric' }) : '-',
        pdfSafeText(memberMap[st.from] || 'Member'),
        pdfSafeText(memberMap[st.to] || 'Member'),
        pdfSafeText(st.note || '-'),
        formatPdfMoney(st.amount, trip.currency),
      ]),
      theme: 'grid',
      headStyles: { fillColor: SUBTLE, textColor: INK, fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: INK, cellPadding: 5.5 },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold', textColor: PINE } },
      styles: { lineColor: BORDER, lineWidth: 0.5 },
    });
    y = doc.lastAutoTable.finalY + 20;
  }

  // Trip Notes
  if (trip.notes?.trim()) {
    drawSectionHeading('Trip Notes');
    const noteLines = doc.splitTextToSize(pdfSafeText(trip.notes.trim()), contentW - 24);
    const boxH = Math.max(36, noteLines.length * 13 + 18);
    if (y + boxH > pageH - 48) {
      doc.addPage();
      y = 48;
    }
    doc.setFillColor(...PAPER);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(margin, y, contentW, boxH, 5, 5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(noteLines, margin + 12, y + 18);
  }

  // Page Footer Numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER);
    doc.line(margin, pageH - 34, pageW - margin, pageH - 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`TripMate  |  ${pdfSafeText(trip.name)}`, margin, pageH - 20);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 20, { align: 'right' });
  }

  doc.save(`${slugify(trip.name)}-report.pdf`);
}
