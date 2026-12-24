import { useMemo, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { CATEGORIES } from '../data/constants';
import { formatDate, formatMoney, getDateSequence } from '../utils/format';

export function InsightsTab({ trip, balances, onFilterByCategory, onExportPdf }) {
  const [hoveredCat, setHoveredCat] = useState(null);

  const categoryRows = useMemo(() => {
    const total = balances.totalSpent || 0;
    return CATEGORIES.map((c) => {
      const value = balances.byCategory[c.id] || 0;
      return {
        ...c,
        value,
        pct: total > 0 ? (value / total) * 100 : 0,
      };
    })
      .filter((r) => r.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [balances]);

  const dailySeries = useMemo(() => {
    const dates = getDateSequence(trip.startDate, trip.endDate, Object.keys(balances.byDate));
    const maxVal = Math.max(1, ...dates.map((d) => balances.byDate[d] || 0));
    return dates.map((date) => ({
      date,
      label: formatDate(date, { month: 'short', day: 'numeric' }),
      value: balances.byDate[date] || 0,
      pct: ((balances.byDate[date] || 0) / maxVal) * 100,
    }));
  }, [trip.startDate, trip.endDate, balances.byDate]);

  const maxMemberVal = useMemo(() => {
    let max = 1;
    balances.memberSummaries.forEach((s) => {
      max = Math.max(max, s.totalPaid, s.totalShare);
    });
    return max;
  }, [balances.memberSummaries]);

  // SVG donut geometry
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const activeSlice = categoryRows.find((r) => r.id === hoveredCat) || null;

  const donutSlices = useMemo(() => {
    const gap = categoryRows.length > 1 ? 2.5 : 0;
    return categoryRows.reduce((acc, row) => {
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].endOffset : 0;
      const dashLen = (row.pct / 100) * circumference;
      acc.push({
        ...row,
        strokeDasharray: `${Math.max(0, dashLen - gap)} ${circumference}`,
        strokeDashoffset: -prevEnd,
        endOffset: prevEnd + dashLen,
      });
      return acc;
    }, []);
  }, [categoryRows, circumference]);

  if (trip.expenses.length === 0) {
    return (
      <div className="panel">
        <div className="empty-state">
          <h2 className="empty-title">No spending insights yet</h2>
          <p className="empty-desc">
            Once you log a few expenses, category breakdowns, daily spending trends, and paid-vs-share comparisons will appear here.
          </p>
        </div>
      </div>
    );
  }

  const topCategory = categoryRows[0];
  const peakDay = dailySeries.reduce(
    (best, cur) => (cur.value > (best?.value || 0) ? cur : best),
    null
  );

  return (
    <section className="insights-grid" aria-label="Spending insights">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Spending by Category</h2>
            <p className="panel-subtitle">Click a category to filter the ledger.</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }} className="no-print">
            <button
              type="button"
              id="insights-pdf-btn"
              className="btn btn-primary btn-sm"
              onClick={onExportPdf}
            >
              <FileText size={14} />
              PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print
            </button>
          </div>
        </div>

        <div className="panel-body">
          <div className="donut-layout">
            <div className="donut-wrap">
              <svg viewBox="0 0 200 200" width="210" height="210" role="img" aria-label="Category spending donut chart">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="24"
                />
                {donutSlices.map((row) => {
                  const dimmed = hoveredCat && hoveredCat !== row.id;

                  return (
                    <circle
                      key={row.id}
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke={row.color}
                      strokeWidth={hoveredCat === row.id ? 28 : 24}
                      strokeDasharray={row.strokeDasharray}
                      strokeDashoffset={row.strokeDashoffset}
                      transform="rotate(-90 100 100)"
                      style={{
                        cursor: 'pointer',
                        opacity: dimmed ? 0.35 : 1,
                        transition: 'stroke-width 160ms ease, opacity 160ms ease',
                      }}
                      onMouseEnter={() => setHoveredCat(row.id)}
                      onMouseLeave={() => setHoveredCat(null)}
                      onClick={() => onFilterByCategory(row.id)}
                    />
                  );
                })}
              </svg>
              <div className="donut-center">
                <span className="donut-center-label">
                  {activeSlice ? activeSlice.label : 'Total'}
                </span>
                <span className="donut-center-value tabular">
                  {formatMoney(activeSlice ? activeSlice.value : balances.totalSpent, trip.currency, {
                    compact: (activeSlice ? activeSlice.value : balances.totalSpent) >= 100000,
                  })}
                </span>
              </div>
            </div>

            <div className="cat-legend">
              {categoryRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`cat-legend-item ${hoveredCat === row.id ? 'active' : ''}`}
                  onMouseEnter={() => setHoveredCat(row.id)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onClick={() => onFilterByCategory(row.id)}
                >
                  <span className="cat-swatch" style={{ backgroundColor: row.color }} />
                  <span className="cat-legend-name">{row.label}</span>
                  <span className="cat-legend-pct tabular">{row.pct.toFixed(0)}%</span>
                  <span className="cat-legend-val tabular">
                    {formatMoney(row.value, trip.currency)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Paid vs. Fair Share</h2>
            <p className="panel-subtitle">
              Top bar: paid upfront · Bottom bar: own share.
            </p>
          </div>
        </div>

        <div className="panel-body">
          <div className="compare-list">
            {balances.memberSummaries.map((row) => (
              <div key={row.member.id} className="compare-row">
                <div className="compare-top">
                  <span style={{ fontWeight: 600 }}>{row.member.name}</span>
                  <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    Paid <strong>{formatMoney(row.totalPaid, trip.currency)}</strong> / Share{' '}
                    {formatMoney(row.totalShare, trip.currency)}
                  </span>
                </div>
                <div className="compare-bars">
                  <div className="compare-bar-track">
                    <div
                      className="compare-bar-fill"
                      style={{
                        width: `${Math.max(2, (row.totalPaid / maxMemberVal) * 100)}%`,
                        backgroundColor: row.member.color || 'var(--accent)',
                      }}
                    />
                  </div>
                  <div className="compare-bar-track">
                    <div
                      className="compare-bar-fill"
                      style={{
                        width: `${Math.max(2, (row.totalShare / maxMemberVal) * 100)}%`,
                        backgroundColor: 'var(--border-strong)',
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginTop: 22,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
            }}
          >
            <div>
              <div className="kpi-label">Top Category</div>
              <div style={{ fontWeight: 600, marginTop: 2 }}>
                {topCategory ? `${topCategory.label} (${topCategory.pct.toFixed(0)}%)` : '—'}
              </div>
            </div>
            <div>
              <div className="kpi-label">Highest Spend Day</div>
              <div style={{ fontWeight: 600, marginTop: 2 }} className="tabular">
                {peakDay && peakDay.value > 0
                  ? `${peakDay.label} · ${formatMoney(peakDay.value, trip.currency, { compact: true })}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="panel insights-span-2">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Daily Spending</h2>
            <p className="panel-subtitle">
              Expenditure across {dailySeries.length} {dailySeries.length === 1 ? 'day' : 'days'} in {trip.currency}.
            </p>
          </div>
        </div>
        <div className="panel-body">
          <div className="daily-chart-wrap">
            <div className="daily-bars">
              {dailySeries.map((day) => (
                <div key={day.date} className="daily-col" title={`${day.label}: ${formatMoney(day.value, trip.currency)}`}>
                  <div className="daily-bar-area">
                    <span className="daily-bar-val tabular">
                      {day.value > 0 ? formatMoney(day.value, trip.currency, { compact: true }) : ''}
                    </span>
                    <div
                      className={`daily-bar ${day.value === 0 ? 'zero' : ''}`}
                      style={{ height: `${Math.max(4, (day.pct / 100) * 108)}px` }}
                    />
                  </div>
                  <span className="daily-label">{day.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
