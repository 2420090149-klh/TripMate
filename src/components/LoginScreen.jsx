import {
  Compass,
  ExternalLink,
  FileText,
  Loader2,
  Share2,
  Smartphone,
  Users,
} from 'lucide-react';
import { GoogleLogo } from './AuthControls';
import { formatJoinCode } from '../utils/cloudTrips';

export function LoginScreen({
  signingIn,
  authError,
  showFallbackLink,
  standaloneUrl,
  pendingJoinCode,
  showInstallButton,
  onSignIn,
  onDismissError,
  onInstallApp,
}) {
  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-media">
          <img src="/covers/goa.jpg" alt="Sunlit coastal travel destination" />
          <div className="login-media-scrim">
            <div className="login-brand-pill">
              <span className="brand-mark" style={{ width: 28, height: 28, borderRadius: 8 }}>
                <Compass size={16} strokeWidth={2} />
              </span>
              <span className="login-brand-name">TripMate</span>
            </div>

            <div className="login-media-copy">
              <h2>Every shared trip, balanced cleanly.</h2>
              <p>
                Track expenses together in real time, split costs fairly across currencies, and settle up in the fewest transfers.
              </p>
            </div>
          </div>
        </div>

        <div className="login-content">
          <div>
            <p className="login-eyebrow">Trip Expense Manager</p>
            <h1 className="login-title">
              {pendingJoinCode ? 'Join your shared trip' : 'Sign in to TripMate'}
            </h1>
            <p className="login-subtitle">
              {pendingJoinCode
                ? `You’ve been invited to join trip ${formatJoinCode(pendingJoinCode)}. Sign in with Google to view expenses and collaborate.`
                : 'Sign in with your Google account to create trips, join friends with a trip code, and sync everything across devices.'}
            </p>
          </div>

          <ul className="login-features" aria-label="TripMate highlights">
            <li>
              <Users size={16} aria-hidden="true" />
              <span>Private workspace tied to your Google account</span>
            </li>
            <li>
              <Share2 size={16} aria-hidden="true" />
              <span>Share a trip code so friends can join and view live data</span>
            </li>
            <li>
              <FileText size={16} aria-hidden="true" />
              <span>Export PDF, CSV, and JSON trip reports anytime</span>
            </li>
          </ul>

          <div className="login-actions">
            <button
              type="button"
              id="login-google-btn"
              className="google-btn google-btn-lg"
              disabled={signingIn}
              onClick={onSignIn}
            >
              {signingIn ? (
                <Loader2 size={18} className="spin" aria-hidden="true" />
              ) : (
                <GoogleLogo size={18} />
              )}
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            {showInstallButton && (
              <button
                type="button"
                id="login-install-app"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={onInstallApp}
              >
                <Smartphone size={16} aria-hidden="true" />
                Add TripMate to Home Screen
              </button>
            )}
          </div>

          {(authError || showFallbackLink) && (
            <div className="login-alert" role="alert">
              <p>
                {authError ||
                  'Embedded preview panes restrict Google sign-in popups. Open TripMate in a browser tab to sign in.'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <ExternalLink size={14} />
                  Open in Browser to Sign In
                </a>
                {authError && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={onDismissError}
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          )}

          <p className="login-footnote">
            Secured by Firebase Authentication &amp; Cloud Firestore.
          </p>
        </div>
      </div>
    </div>
  );
}
