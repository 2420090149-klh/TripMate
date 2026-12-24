import { useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  LogOut,
  Share2,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { formatJoinCode, normalizeJoinCode } from '../utils/cloudTrips';

export function JoinTripModal({ initialCode = '', onClose, onJoin }) {
  const [code, setCode] = useState(initialCode);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = normalizeJoinCode(code);
    if (!cleaned) {
      setError('Enter the trip code shared with you.');
      return;
    }
    setError('');
    setJoining(true);
    try {
      const result = await onJoin(cleaned);
      if (!result?.ok) {
        setError(result?.error || 'Could not join with that code.');
      } else {
        onClose();
      }
    } finally {
      setJoining(false);
    }
  }

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-trip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal" style={{ maxWidth: 460 }} onSubmit={handleSubmit}>
        <div className="overlay-head">
          <h2 id="join-trip-title" className="overlay-title">
            Join a Shared Trip
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="overlay-body">
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            Enter the Trip Code a friend shared with you to view all expenses, balances, insights, and collaborate in real time.
          </p>

          <div className="field">
            <label htmlFor="join-code-input" className="field-label">
              Trip Code
            </label>
            <input
              id="join-code-input"
              type="text"
              className="input mono"
              placeholder="TM-A7K9M-4X2P8"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              style={{
                height: 48,
                fontSize: '1.08rem',
                letterSpacing: '0.08em',
                textAlign: 'center',
                textTransform: 'uppercase',
              }}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError('');
              }}
            />
            <span className="field-hint">
              Dashes and lowercase letters are handled automatically. Requires Google Sign-In.
            </span>
          </div>

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="overlay-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            id="join-trip-submit"
            className="btn btn-primary"
            disabled={joining}
          >
            {joining && <Loader2 size={15} className="spin" aria-hidden="true" />}
            {joining ? 'Joining…' : 'Join Trip'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ShareTripModal({
  trip,
  user,
  onClose,
  onToggleSharing,
  onLeaveTrip,
  onSignIn,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);

  const isCloudTrip = Boolean(user && trip.joinCode && /^TM[A-HJ-NP-Z2-9]{10,14}$/.test(trip.joinCode));
  const isOwner = Boolean(user && trip.ownerId === user.uid);
  const displayCode = isCloudTrip ? formatJoinCode(trip.joinCode) : 'Sign in first';
  const collabCount = Array.isArray(trip.memberIds) ? trip.memberIds.length : 1;
  const inviteUrl = isCloudTrip
    ? `${window.location.origin}/?join=${encodeURIComponent(trip.joinCode)}`
    : '';

  async function copyText(text, setter) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setter(true);
    setTimeout(() => setter(false), 2000);
  }

  async function handleToggle() {
    if (!isOwner || busy) return;
    setBusy(true);
    try {
      await onToggleSharing(trip.id, !trip.sharingEnabled);
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (isOwner || busy) return;
    setBusy(true);
    try {
      await onLeaveTrip(trip.id);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-trip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="overlay-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Share2 size={18} color="var(--accent)" aria-hidden="true" />
            <h2 id="share-trip-title" className="overlay-title">
              Share Trip
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="overlay-body">
          {!isCloudTrip ? (
            <div className="share-gate-box">
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                Sign in with Google to generate a live shareable trip code that friends can use to join and view <strong>{trip.name}</strong> in real time.
              </p>
              <button
                type="button"
                id="share-modal-signin-btn"
                className="btn btn-primary"
                onClick={onSignIn}
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Share this code or invite link with friends. After signing in with Google, they can join <strong>{trip.name}</strong> and view or log expenses together.
              </p>

              <div className="share-code-box">
                <div className="kpi-label">Trip Code</div>
                <div className="share-code-value mono" id="share-trip-code-value">
                  {displayCode}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    id="copy-trip-code-btn"
                    className="btn btn-primary btn-sm"
                    onClick={() => copyText(displayCode, setCopiedCode)}
                  >
                    {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                    {copiedCode ? 'Code copied!' : 'Copy code'}
                  </button>
                  <button
                    type="button"
                    id="copy-invite-link-btn"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyText(inviteUrl, setCopiedLink)}
                  >
                    {copiedLink ? <Check size={14} color="var(--positive)" /> : <Link2 size={14} />}
                    {copiedLink ? 'Link copied!' : 'Copy invite link'}
                  </button>
                </div>
              </div>

              <div className="share-meta-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={16} color="var(--ink-secondary)" aria-hidden="true" />
                  <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                    {collabCount} Google {collabCount === 1 ? 'account' : 'accounts'} with access
                  </span>
                </div>
                <span className={`badge ${isOwner ? 'badge-accent' : ''}`}>
                  {isOwner ? 'Owner' : 'Collaborator'}
                </span>
              </div>

              {isOwner ? (
                <label className="share-toggle-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Shield size={14} color="var(--positive)" aria-hidden="true" />
                      Allow joining with code
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {trip.sharingEnabled
                        ? 'Anyone signed in with this code can join and collaborate.'
                        : 'Paused — only people who already joined can access this trip.'}
                    </div>
                  </div>
                  <input
                    id="toggle-trip-sharing"
                    type="checkbox"
                    checked={Boolean(trip.sharingEnabled)}
                    disabled={busy}
                    onChange={handleToggle}
                    style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                  />
                </label>
              ) : (
                <button
                  type="button"
                  id="leave-trip-btn"
                  className="btn btn-danger-ghost btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={busy}
                  onClick={handleLeave}
                >
                  <LogOut size={14} />
                  Leave this shared trip
                </button>
              )}
            </>
          )}
        </div>

        <div className="overlay-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
