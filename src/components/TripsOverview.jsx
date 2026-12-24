import { CalendarDays, MapPin, Plus, ArrowRight, Download, CheckCircle2, UserPlus, Users } from 'lucide-react';
import { computeTripBalances } from '../utils/settlements';
import { formatDateRange, formatMoney } from '../utils/format';
import { Avatar } from './shared';

export function TripsOverview({ trips, onSelectTrip, onOpenNewTrip, onOpenJoinTrip, onOpenDataModal }) {
  const activeCount = trips.filter((t) => t.status === 'active').length;
  const totalExpenses = trips.reduce((acc, t) => acc + (t.expenses?.length || 0), 0);
  const settledCount = trips.filter((t) => computeTripBalances(t).isSettled).length;

  return (
    <section aria-labelledby="overview-heading">
      <div className="overview-header">
        <div>
          <h1 id="overview-heading" className="overview-title">
            Your Trips
          </h1>
          <p className="overview-subtitle">
            Keep budgets clear, split costs fairly, and share a trip code to collaborate.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            id="overview-join-trip"
            className="btn btn-secondary"
            onClick={onOpenJoinTrip}
          >
            <UserPlus size={16} aria-hidden="true" />
            Join with Code
          </button>
          <button
            type="button"
            id="overview-import-export"
            className="btn btn-secondary"
            onClick={onOpenDataModal}
          >
            <Download size={16} aria-hidden="true" />
            Export / Import
          </button>
          <button
            type="button"
            id="overview-new-trip"
            className="btn btn-primary"
            onClick={onOpenNewTrip}
          >
            <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
            New Trip
          </button>
        </div>
      </div>

      {trips.length > 0 && (
        <div className="overview-summary">
          <div className="summary-tile">
            <div className="summary-tile-label">Active Trips</div>
            <div className="summary-tile-value tabular">{activeCount}</div>
            <div className="summary-tile-note">
              {trips.length} total in workspace
            </div>
          </div>
          <div className="summary-tile">
            <div className="summary-tile-label">Logged Expenses</div>
            <div className="summary-tile-value tabular">{totalExpenses}</div>
            <div className="summary-tile-note">Across all travel ledgers</div>
          </div>
          <div className="summary-tile">
            <div className="summary-tile-label">Settled Trips</div>
            <div className="summary-tile-value tabular">
              {settledCount} / {trips.length}
            </div>
            <div className="summary-tile-note">Zero pending balances</div>
          </div>
        </div>
      )}

      {trips.length === 0 ? (
        <div className="panel">
          <div className="empty-state" style={{ padding: '56px 24px' }}>
            <span className="empty-icon" aria-hidden="true">
              <MapPin size={24} />
            </span>
            <h2 className="empty-title">No trips yet</h2>
            <p className="empty-desc">
              Create your first trip to track expenses and budgets, or enter a trip code from a friend to join theirs.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 }}>
              <button
                type="button"
                id="empty-create-trip-btn"
                className="btn btn-primary"
                onClick={onOpenNewTrip}
              >
                <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                Create Your First Trip
              </button>
              <button
                type="button"
                id="empty-join-trip-btn"
                className="btn btn-secondary"
                onClick={onOpenJoinTrip}
              >
                <UserPlus size={16} aria-hidden="true" />
                Join with Code
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="trips-grid">
        {trips.map((trip) => {
          const { totalSpent, isSettled, transfers } = computeTripBalances(trip);
          const pct = trip.budget > 0 ? Math.min(100, (totalSpent / trip.budget) * 100) : 0;
          const overBudget = trip.budget > 0 && totalSpent > trip.budget;
          const warnBudget = trip.budget > 0 && !overBudget && pct >= 80;
          const isShared = Array.isArray(trip.memberIds) && trip.memberIds.length > 1;

          return (
            <button
              key={trip.id}
              type="button"
              id={`trip-card-${trip.id}`}
              className="trip-card"
              onClick={() => onSelectTrip(trip.id)}
            >
              <div className="trip-card-cover">
                <img src={trip.cover || '/covers/mountains.jpg'} alt={trip.destination || trip.name} />
                <div className="trip-card-cover-overlay">
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="trip-card-status">
                      {trip.status === 'completed' ? 'Completed' : 'Active'}
                    </span>
                    {isShared && (
                      <span className="trip-card-status" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Users size={11} aria-hidden="true" />
                        Shared
                      </span>
                    )}
                  </div>
                  <div className="avatar-stack">
                    {trip.members.slice(0, 4).map((m) => (
                      <Avatar key={m.id} member={m} size={28} />
                    ))}
                    {trip.members.length > 4 && (
                      <span
                        className="avatar"
                        style={{
                          width: 28,
                          height: 28,
                          backgroundColor: '#17211d',
                          fontSize: 10,
                        }}
                      >
                        +{trip.members.length - 4}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="trip-card-body">
                <div>
                  <h2 className="trip-card-title">{trip.name}</h2>
                  <div className="trip-card-meta">
                    {trip.destination && (
                      <span className="trip-card-meta-item">
                        <MapPin size={13} aria-hidden="true" />
                        {trip.destination}
                      </span>
                    )}
                    <span className="trip-card-meta-item">
                      <CalendarDays size={13} aria-hidden="true" />
                      {formatDateRange(trip.startDate, trip.endDate)}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="trip-card-stats">
                    <span className="trip-card-spend tabular">
                      {formatMoney(totalSpent, trip.currency)}
                    </span>
                    <span className="trip-card-budget tabular">
                      {trip.budget > 0
                        ? `of ${formatMoney(trip.budget, trip.currency, { compact: true })}`
                        : `${trip.currency} · No budget set`}
                    </span>
                  </div>
                  {trip.budget > 0 && (
                    <div className="progress-track" style={{ marginTop: 8 }}>
                      <div
                        className={`progress-fill ${overBudget ? 'over' : warnBudget ? 'warn' : ''}`}
                        style={{ width: `${Math.max(2, pct)}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="trip-card-foot">
                  {isSettled ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--positive)', fontWeight: 600 }}>
                      <CheckCircle2 size={14} />
                      All settled
                    </span>
                  ) : (
                    <span style={{ fontWeight: 500 }}>
                      {transfers.length} transfer{transfers.length === 1 ? '' : 's'} to settle
                    </span>
                  )}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: 'var(--ink)' }}>
                    Open ledger
                    <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        <button
          type="button"
          id="trip-card-create"
          className="trip-card trip-card-add"
          onClick={onOpenNewTrip}
        >
          <span className="trip-card-add-icon" aria-hidden="true">
            <Plus size={24} strokeWidth={2} />
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 600, color: 'var(--ink)' }}>
            Plan a new trip
          </span>
          <span style={{ fontSize: '0.84rem', maxWidth: 230 }}>
            Add your destination, travelers, currency, and optional budget.
          </span>
        </button>
        </div>
      )}
    </section>
  );
}
