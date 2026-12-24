import { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  FileJson,
  FileText,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  exportAllJSON,
  exportTripCSV,
  exportTripJSON,
  parseImportJSON,
} from '../utils/storage';
import { exportTripPDF } from '../utils/pdfExport';

export function DataModal({
  trips,
  activeTrip,
  onClose,
  onImportTrips,
  onResetDemo,
  showToast,
}) {
  const fileInputRef = useRef(null);
  const [importMode, setImportMode] = useState('merge');
  const [importError, setImportError] = useState('');
  const [pendingTrips, setPendingTrips] = useState(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  async function handleExportPdf() {
    if (!activeTrip || exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportTripPDF(activeTrip);
      showToast('PDF report downloaded');
    } catch {
      showToast('Could not generate PDF report');
    } finally {
      setExportingPdf(false);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseImportJSON(String(reader.result || ''));
      if (!result.ok) {
        setImportError(result.error);
        setPendingTrips(null);
      } else {
        setPendingTrips(result.trips);
      }
    };
    reader.onerror = () => {
      setImportError('Could not read that file.');
    };
    reader.readAsText(file);
  }

  function handleConfirmImport() {
    if (!pendingTrips) return;
    onImportTrips(pendingTrips, importMode);
    setPendingTrips(null);
    onClose();
  }

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="overlay-head">
          <h2 id="data-modal-title" className="overlay-title">
            Export &amp; Backup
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="kpi-label">Export</div>

            {activeTrip && (
              <>
                <div className="export-option">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <FileText size={20} color="var(--accent)" />
                    <div>
                      <div className="export-option-title">{activeTrip.name} — PDF Report</div>
                      <div className="export-option-desc">
                        Formatted summary with KPIs, settlement plan, balances &amp; full ledger
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    id="export-pdf-btn"
                    className="btn btn-primary btn-sm"
                    disabled={exportingPdf}
                    onClick={handleExportPdf}
                  >
                    {exportingPdf ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                    PDF
                  </button>
                </div>

                <div className="export-option">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <FileSpreadsheet size={20} color="var(--positive)" />
                    <div>
                      <div className="export-option-title">{activeTrip.name} — CSV Ledger</div>
                      <div className="export-option-desc">
                        Spreadsheet-ready table of all {activeTrip.expenses.length} expenses &amp; shares
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    id="export-csv-btn"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      exportTripCSV(activeTrip);
                      showToast('CSV ledger downloaded');
                    }}
                  >
                    <Download size={14} />
                    CSV
                  </button>
                </div>

                <div className="export-option">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <FileJson size={20} color="var(--accent)" />
                    <div>
                      <div className="export-option-title">{activeTrip.name} — JSON Backup</div>
                      <div className="export-option-desc">
                        Includes travelers, expenses, and recorded settlements
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    id="export-trip-json-btn"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      exportTripJSON(activeTrip);
                      showToast('Trip JSON backup downloaded');
                    }}
                  >
                    <Download size={14} />
                    JSON
                  </button>
                </div>
              </>
            )}

            <div className="export-option">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <FileJson size={20} color="var(--ink-secondary)" />
                <div>
                  <div className="export-option-title">All Trips — Full Backup</div>
                  <div className="export-option-desc">
                    Export all {trips.length} trip{trips.length === 1 ? '' : 's'} to a single JSON file
                  </div>
                </div>
              </div>
              <button
                type="button"
                id="export-all-json-btn"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  exportAllJSON(trips);
                  showToast('Full backup downloaded');
                }}
              >
                <Download size={14} />
                Backup
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <div className="kpi-label">Import JSON Backup</div>

            <div
              className="import-drop"
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
            >
              <Upload size={22} color="var(--ink-muted)" style={{ marginBottom: 6 }} />
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                Click to choose a TripMate JSON file
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                Data is validated before importing into your browser storage
              </div>
              <input
                ref={fileInputRef}
                id="import-json-input"
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
            </div>

            {importError && <p className="error-text" role="alert">{importError}</p>}

            {pendingTrips && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                  Found {pendingTrips.length} valid trip{pendingTrips.length === 1 ? '' : 's'}:{' '}
                  {pendingTrips.map((t) => t.name).join(', ')}
                </div>

                <div style={{ display: 'flex', gap: 14, fontSize: '0.84rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                    />
                    Merge with existing
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    Replace all trips
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPendingTrips(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id="confirm-import-btn"
                    className="btn btn-primary btn-sm"
                    onClick={handleConfirmImport}
                  >
                    Import Now
                  </button>
                </div>
              </div>
            )}
          </div>

          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <span>Sign in with Google to sync trips securely to Firestore.</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onResetDemo();
                onClose();
              }}
            >
              <RotateCcw size={13} />
              Add sample trips
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
