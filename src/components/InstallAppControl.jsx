import { MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';

export function InstallAppModal({ isIOS, onClose }) {
  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 460 }}>
        <div className="overlay-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/icons/icon-192.png"
              alt="TripMate app icon"
              style={{ width: 32, height: 32, borderRadius: 8 }}
            />
            <h2 id="install-modal-title" className="overlay-title" style={{ fontSize: '1.18rem' }}>
              Add TripMate to Home Screen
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
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            Install TripMate as a shortcut on your phone or desktop for instant full-screen access — no app store needed.
          </p>

          {isIOS ? (
            <div className="install-steps">
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <strong>Tap Share in Safari</strong>
                  <p>
                    Look for the <Share size={13} style={{ verticalAlign: '-2px' }} /> Share button in your browser toolbar.
                  </p>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <strong>Select “Add to Home Screen”</strong>
                  <p>
                    Scroll down the menu and tap <PlusSquare size={13} style={{ verticalAlign: '-2px' }} /> Add to Home Screen.
                  </p>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">3</span>
                <div>
                  <strong>Tap Add</strong>
                  <p>TripMate will appear on your home screen with its compass icon.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="install-steps">
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <strong>Open your browser menu</strong>
                  <p>
                    Tap the <MoreVertical size={13} style={{ verticalAlign: '-2px' }} /> menu button in Chrome, Edge, or Brave.
                  </p>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <strong>Tap “Add to Home screen” or “Install app”</strong>
                  <p>
                    Confirm the prompt to create a TripMate shortcut on your home screen or dock.
                  </p>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">3</span>
                <div>
                  <strong>Launch anytime</strong>
                  <p>Opens cleanly in its own app window with your latest trips synced.</p>
                </div>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              fontSize: '0.8rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <Smartphone size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>Tip: On iPhone/iPad, use Safari for the “Add to Home Screen” option.</span>
          </div>
        </div>

        <div className="overlay-foot">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
