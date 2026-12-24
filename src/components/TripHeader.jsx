import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Plus,
  Download,
  FileText,
  Share2,
  Receipt,
  Scale,
  PieChart,
  Settings2,
} from 'lucide-react';
import { formatDateRange, formatMoney, getTripDays } from '../utils/format';

export function TripHeader({
  trip,
  balances,
  activeTab,
  onChangeTab,
  onBack,
  onAddExpense,
  onOpenDataModal,
  onExportPdf,
  onOpenShareModal,
}) {
  const days = getTripDays(trip.startDate, trip.endDate);
  const memberCount = Math.max(1, trip.members.length);
  const perPersonAvg = balances.totalSpent / memberCount;
  const dailyBurn = balances.totalSpent / days;
  const hasBudget = trip.budget > 0;
  const remaining = trip.budget - balances.totalSpent;
  const pct = hasBudget ? Math.round((balances.totalSpent / trip.budget) * 100) : 0;
  const overBudget = hasBudget && remaining < 0;
  const warnBudget = hasBudget && !overBudget && pct >= 80;

  return (
    <>
      <section className="trip-hero" aria-label="Trip summary">
        <div className="trip-hero-media">
          <img src={trip.cover || '/covers/mountains.jpg'} alt={trip.destination || trip.name} />
          <div className="trip-hero-scrim">
            <div className="trip-hero-top">
              <button
                type="button"
                id="trip-back-btn"
                className="hero-back-btn"
                onClick={onBack}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                All trips
              </button>

              <span className="trip-card-status">
                {trip.status === 'completed' ? 'Completed' : 'Active'} · {trip.currency}
              </span>
            </div>

            <div className="trip-hero-bottom">
              <div>
                <h1 className="trip-hero-title">{trip.name}</h1>
                <div className="trip-hero-meta">
                  {trip.destination && (
                    <span>
                      <MapPin size={14} aria-hidden="true" />
                      {trip.destination}
                    </span>
                  )}
                  <span>
                    <CalendarDays size={14} aria-hidden="true" />
                    {formatDateRange(trip.startDate, trip.endDate)} ({days} {days === 1 ? 'day' : 'days'})
                  </span>
                </div>
              </div>

              <div className="trip-hero-actions">
                <button
                  type="button"
                  id="hero-share-btn"
                  className="btn btn-secondary btn-sm"
                  title="Share trip code"
                  onClick={onOpenShareModal}
                >
                  <Share2 size={15} aria-hidden="true" />
                  <span className="btn-text-desktop">Share</span>
                </button>
                <button
                  type="button"
                  id="hero-pdf-btn"
                  className="btn btn-secondary btn-sm"
                  title="Download PDF report"
                  onClick={onExportPdf}
                >
                  <FileText size={15} aria-hidden="true" />
                  <span className="btn-text-desktop">PDF</span>
                </button>
                <button
                  type="button"
                  id="hero-export-btn"
                  className="btn btn-secondary btn-sm"
                  title="Export CSV, JSON, or Backup"
                  onClick={onOpenDataModal}
                >
                  <Download size={15} aria-hidden="true" />
                  <span className="btn-text-desktop">Export</span>
                </button>
                <button
                  type="button"
                  id="hero-add-expense-btn"
                  className="btn btn-primary btn-sm"
                  onClick={onAddExpense}
                >
                  <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>Add Expense</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-strip">
          <div className="kpi-cell">
            <span className="kpi-label">Total Spent</span>
            <span className="kpi-value tabular">
              {formatMoney(balances.totalSpent, trip.currency)}
            </span>
            <span className="kpi-sub">
              {trip.expenses.length} {trip.expenses.length === 1 ? 'expense' : 'expenses'} logged
            </span>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">
              {hasBudget ? (overBudget ? 'Over Budget' : 'Remaining') : 'Budget'}
            </span>
            <span
              className={`kpi-value tabular ${
                hasBudget ? (overBudget ? 'danger' : 'positive') : ''
              }`}
            >
              {hasBudget
                ? formatMoney(Math.abs(remaining), trip.currency)
                : 'Not set'}
            </span>
            {hasBudget ? (
              <div className="kpi-progress">
                <div className="progress-track">
                  <div
                    className={`progress-fill ${overBudget ? 'over' : warnBudget ? 'warn' : ''}`}
                    style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                  />
                </div>
                <span className="kpi-sub tabular" style={{ display: 'block', marginTop: 4 }}>
                  {pct}% of {formatMoney(trip.budget, trip.currency, { compact: true })}
                </span>
              </div>
            ) : (
              <button
                type="button"
                className="kpi-sub"
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  textAlign: 'left',
                  color: 'var(--accent)',
                  fontWeight: 600,
                }}
                onClick={() => onChangeTab('settings')}
              >
                Set a budget →
              </button>
            )}
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Avg per Person</span>
            <span className="kpi-value tabular">
              {formatMoney(perPersonAvg, trip.currency)}
            </span>
            <span className="kpi-sub">
              Split across {memberCount} {memberCount === 1 ? 'traveler' : 'travelers'}
            </span>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Daily Average</span>
            <span className="kpi-value tabular">
              {formatMoney(dailyBurn, trip.currency)}
            </span>
            <span className="kpi-sub">
              Over {days} {days === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>
      </section>

      <div className="tabs-bar no-print" role="tablist" aria-label="Trip views">
        <div className="tabs-list">
          <button
            type="button"
            role="tab"
            id="tab-expenses"
            aria-selected={activeTab === 'expenses'}
            className={`tab-btn ${activeTab === 'expenses' ? 'active' : ''}`}
            onClick={() => onChangeTab('expenses')}
          >
            <Receipt size={16} aria-hidden="true" />
            <span>Expenses</span>
            <span className="tab-count">{trip.expenses.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-balances"
            aria-selected={activeTab === 'balances'}
            className={`tab-btn ${activeTab === 'balances' ? 'active' : ''}`}
            onClick={() => onChangeTab('balances')}
          >
            <Scale size={16} aria-hidden="true" />
            <span>Balances</span>
            {balances.transfers.length > 0 && (
              <span className="tab-count">{balances.transfers.length}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            id="tab-insights"
            aria-selected={activeTab === 'insights'}
            className={`tab-btn ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => onChangeTab('insights')}
          >
            <PieChart size={16} aria-hidden="true" />
            <span>Insights</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-settings"
            aria-selected={activeTab === 'settings'}
            className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => onChangeTab('settings')}
          >
            <Settings2 size={16} aria-hidden="true" />
            <span>Trip &amp; People</span>
          </button>
        </div>
      </div>
    </>
  );
}
