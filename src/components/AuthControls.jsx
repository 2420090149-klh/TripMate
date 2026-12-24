import { Cloud, CloudOff, ExternalLink, Loader2, LogOut } from 'lucide-react';
import { getInitials } from '../utils/format';

export function GoogleLogo({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AccountCard({
  user,
  authLoading,
  syncStatus,
  signingIn,
  onSignIn,
  onSignOut,
}) {
  if (authLoading) {
    return (
      <div className="account-card account-loading">
        <Loader2 size={14} className="spin" aria-hidden="true" />
        <span>Checking sign-in…</span>
      </div>
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        id="sidebar-google-signin"
        className="google-btn"
        disabled={signingIn}
        onClick={onSignIn}
      >
        {signingIn ? (
          <Loader2 size={16} className="spin" aria-hidden="true" />
        ) : (
          <GoogleLogo size={16} />
        )}
        <span>{signingIn ? 'Signing in…' : 'Sign in with Google'}</span>
      </button>
    );
  }

  return (
    <div className="account-card">
      <div className="account-top">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt=""
            className="account-avatar"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="account-avatar account-avatar-fallback">
            {getInitials(user.displayName || user.email || 'U')}
          </span>
        )}
        <div className="account-info">
          <div className="account-name">{user.displayName || 'Google Account'}</div>
          <div className="account-email" title={user.email || ''}>
            {user.email || 'Signed in'}
          </div>
        </div>
        <button
          type="button"
          id="sidebar-signout-btn"
          className="icon-btn"
          title="Sign out"
          aria-label="Sign out"
          onClick={onSignOut}
        >
          <LogOut size={15} />
        </button>
      </div>

      <div className={`sync-pill ${syncStatus}`}>
        {syncStatus === 'syncing' ? (
          <>
            <Loader2 size={12} className="spin" aria-hidden="true" />
            <span>Syncing to cloud…</span>
          </>
        ) : syncStatus === 'error' ? (
          <>
            <CloudOff size={12} aria-hidden="true" />
            <span>Cloud sync paused</span>
          </>
        ) : (
          <>
            <Cloud size={12} aria-hidden="true" />
            <span>Synced to Firestore</span>
          </>
        )}
      </div>
    </div>
  );
}

export function AuthNoticeBanner({
  user,
  authError,
  showFallbackLink,
  standaloneUrl,
  onSignIn,
  onDismissError,
  signingIn,
}) {
  if (authError || showFallbackLink) {
    return (
      <div className="auth-banner auth-banner-alert" role="alert">
        <div className="auth-banner-copy">
          <strong>{authError ? 'Google Sign-In needs attention' : 'Open in browser to sign in'}</strong>
          <span>
            {authError ||
              'Embedded preview panes restrict Google popups. Open TripMate in a standalone browser tab to sign in with Google.'}
          </span>
        </div>
        <div className="auth-banner-actions">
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
    );
  }

  if (user) return null;

  return (
    <div className="auth-banner no-print">
      <div className="auth-banner-copy">
        <strong>Previewing sample trips</strong>
        <span>Sign in with Google to save and sync your trips securely across devices.</span>
      </div>
      <div className="auth-banner-actions">
        <button
          type="button"
          id="banner-google-signin"
          className="google-btn google-btn-compact"
          disabled={signingIn}
          onClick={onSignIn}
        >
          {signingIn ? (
            <Loader2 size={15} className="spin" aria-hidden="true" />
          ) : (
            <GoogleLogo size={15} />
          )}
          <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
        </button>
      </div>
    </div>
  );
}
