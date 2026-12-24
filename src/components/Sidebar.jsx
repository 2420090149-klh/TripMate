import {
  Compass,
  LayoutGrid,
  Plus,
  Download,
  Receipt,
  Scale,
  PieChart,
  Settings2,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { computeTripBalances } from '../utils/settlements';
import { formatMoney } from '../utils/format';
import { AccountCard, GoogleLogo } from './AuthControls';

export function Sidebar({
  trips,
  activeTripId,
  user,
  authLoading,
  signingIn,
  syncStatus,
  showInstallButton,
  onInstallApp,
  onSignIn,
  onSignOut,
  onSelectOverview,
  onSelectTrip,
  onOpenNewTrip,
  onOpenJoinTrip,
  onOpenDataModal,
}) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <button
        type="button"
        id="nav-brand-home"
        className="brand"
        onClick={onSelectOverview}
      >
        <span className="brand-mark" aria-hidden="true">
          <Compass size={19} strokeWidth={2} />
        </span>
        <span className="brand-text">
          <span className="brand-name">TripMate</span>
          <span className="brand-tag">Travel Ledger</span>
        </span>
      </button>

      <div className="sidebar-section">
        <button
          type="button"
          id="nav-all-trips"
          className={`nav-item ${!activeTripId ? 'active' : ''}`}
          onClick={onSelectOverview}
        >
          <LayoutGrid size={17} strokeWidth={1.9} aria-hidden="true" />
          <span>All Trips</span>
          <span className="tab-count" style={{ marginLeft: 'auto' }}>
            {trips.length}
          </span>
        </button>

        <button
          type="button"
          id="sidebar-new-trip"
          className="btn btn-primary btn-sm"
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
          onClick={onOpenNewTrip}
        >
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
          New Trip
        </button>

        <button
          type="button"
          id="sidebar-join-trip"
          className="btn btn-secondary btn-sm"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={onOpenJoinTrip}
        >
          <UserPlus size={15} aria-hidden="true" />
          Join with Code
        </button>
      </div>

      <div className="sidebar-section sidebar-trips">
        <div className="sidebar-label">
          <span>Your Trips</span>
        </div>

        {trips.length === 0 ? (
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', padding: '6px 8px' }}>
            No trips yet. Create one to start tracking expenses.
          </p>
        ) : (
          trips.map((trip) => {
            const { totalSpent, isSettled } = computeTripBalances(trip);
            const active = trip.id === activeTripId;
            return (
              <button
                key={trip.id}
                type="button"
                id={`sidebar-trip-${trip.id}`}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => onSelectTrip(trip.id)}
              >
                <img
                  src={trip.cover || '/covers/mountains.jpg'}
                  alt=""
                  className="trip-nav-thumb"
                />
                <span className="trip-nav-meta">
                  <span className="trip-nav-title">{trip.name}</span>
                  <span className="trip-nav-sub tabular">
                    {formatMoney(totalSpent, trip.currency, { compact: true })} · {trip.members.length} ppl
                  </span>
                </span>
                {!isSettled && trip.status === 'active' && (
                  <span className="trip-nav-dot" title="Pending settlements" />
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          id="sidebar-export-import"
          className="nav-item"
          onClick={onOpenDataModal}
        >
          <Download size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>Export &amp; Backup</span>
        </button>

        {showInstallButton && (
          <button
            type="button"
            id="sidebar-install-app"
            className="nav-item"
            onClick={onInstallApp}
          >
            <Smartphone size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>Add to Home Screen</span>
          </button>
        )}

        <AccountCard
          user={user}
          authLoading={authLoading}
          syncStatus={syncStatus}
          signingIn={signingIn}
          onSignIn={onSignIn}
          onSignOut={onSignOut}
        />

        <div className="sidebar-hint">
          <span className="kbd">N</span>
          <span>Quick add expense</span>
        </div>
      </div>
    </aside>
  );
}

export function MobileHeader({
  activeTrip,
  user,
  signingIn,
  showInstallButton,
  onInstallApp,
  onSignIn,
  onSignOut,
  onSelectOverview,
  onOpenDataModal,
  onOpenNewTrip,
}) {
  return (
    <header className="mobile-header">
      <button
        type="button"
        className="brand"
        style={{ padding: 0 }}
        onClick={onSelectOverview}
      >
        <span className="brand-mark" style={{ width: 30, height: 30, borderRadius: 9 }}>
          <Compass size={16} strokeWidth={2} />
        </span>
        <span className="brand-name" style={{ fontSize: '1.12rem' }}>
          TripMate
        </span>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {showInstallButton && (
          <button
            type="button"
            id="mobile-install-app"
            className="icon-btn"
            aria-label="Add TripMate to Home Screen"
            title="Add to Home Screen"
            onClick={onInstallApp}
          >
            <Smartphone size={18} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label="Export and backup data"
          onClick={onOpenDataModal}
        >
          <Download size={18} />
        </button>
        {user ? (
          <button
            type="button"
            className="mobile-avatar-btn"
            title={`Signed in as ${user.displayName || user.email} (tap to sign out)`}
            aria-label="Sign out"
            onClick={onSignOut}
          >
            {user.photoURL ? (
              <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span>{(user.displayName || user.email || 'U')[0].toUpperCase()}</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={signingIn}
            onClick={onSignIn}
          >
            <GoogleLogo size={14} />
            <span>Sign in</span>
          </button>
        )}
        {!activeTrip && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenNewTrip}
          >
            <Plus size={15} />
            New
          </button>
        )}
      </div>
    </header>
  );
}

export function MobileBottomNav({ activeTrip, activeTab, onChangeTab, onAddExpense, onSelectOverview }) {
  if (!activeTrip) return null;

  return (
    <nav className="mobile-bottom-nav" aria-label="Trip sections">
      <button
        type="button"
        className={`mobile-tab ${activeTab === 'expenses' ? 'active' : ''}`}
        onClick={() => onChangeTab('expenses')}
      >
        <Receipt size={19} />
        <span>Expenses</span>
      </button>
      <button
        type="button"
        className={`mobile-tab ${activeTab === 'balances' ? 'active' : ''}`}
        onClick={() => onChangeTab('balances')}
      >
        <Scale size={19} />
        <span>Balances</span>
      </button>
      <button
        type="button"
        className="mobile-fab"
        aria-label="Add expense"
        onClick={onAddExpense}
      >
        <Plus size={22} strokeWidth={2.4} />
      </button>
      <button
        type="button"
        className={`mobile-tab ${activeTab === 'insights' ? 'active' : ''}`}
        onClick={() => onChangeTab('insights')}
      >
        <PieChart size={19} />
        <span>Insights</span>
      </button>
      <button
        type="button"
        className={`mobile-tab ${activeTab === 'settings' ? 'active' : ''}`}
        onClick={() => onChangeTab('settings')}
      >
        <Settings2 size={19} />
        <span>Trip</span>
      </button>
      <button
        type="button"
        className="sr-only"
        onClick={onSelectOverview}
      >
        All Trips
      </button>
    </nav>
  );
}
