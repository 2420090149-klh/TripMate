import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  Trash2,
  Plus,
} from 'lucide-react';
import { buildSettlementSummaryText } from '../utils/settlements';
import { formatDate, formatMoney, todayISO } from '../utils/format';
import { Avatar } from './shared';

export function BalancesTab({ trip, balances, onRecordSettlement, onDeleteSettlement }) {
  const [copied, setCopied] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [fromId, setFromId] = useState(trip.members[0]?.id || '');
  const [toId, setToId] = useState(trip.members[1]?.id || '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const memberMap = Object.fromEntries((trip.members || []).map((m) => [m.id, m]));

  async function handleCopySummary() {
    const text = buildSettlementSummaryText(trip, balances);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleCustomSubmit(e) {
    e.preventDefault();
    const num = Number(amount);
    if (!fromId || !toId || fromId === toId) {
      setFormError('Choose two different travelers.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Enter an amount greater than 0.');
      return;
    }
    onRecordSettlement({
      from: fromId,
      to: toId,
      amount: num,
      date: todayISO(),
      note: note.trim(),
    });
    setAmount('');
    setNote('');
    setFormError('');
    setShowCustomForm(false);
  }

  return (
    <section className="balances-layout" aria-label="Balances and settlements">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Settlement Plan</h2>
            <p className="panel-subtitle">
              Fewest transfers needed to bring everyone to zero.
            </p>
          </div>
          <button
            type="button"
            id="copy-summary-btn"
            className="btn btn-secondary btn-sm no-print"
            onClick={handleCopySummary}
          >
            {copied ? <Check size={14} color="var(--positive)" /> : <Copy size={14} />}
            {copied ? 'Copied!' : 'Copy summary'}
          </button>
        </div>

        <div className="panel-body">
          {balances.transfers.length === 0 ? (
            <div className="settled-banner">
              <CheckCircle2 size={20} aria-hidden="true" />
              <span>Everyone is all settled up. Zero transfers remaining!</span>
            </div>
          ) : (
            balances.transfers.map((t, idx) => (
              <div key={`${t.from}-${t.to}-${idx}`} className="transfer-card">
                <div className="transfer-flow">
                  <Avatar member={t.fromMember} size={28} />
                  <ArrowRight size={14} color="var(--ink-muted)" aria-hidden="true" />
                  <Avatar member={t.toMember} size={28} />
                  <span className="transfer-text">
                    <strong>{t.fromMember?.name}</strong> pays{' '}
                    <strong>{t.toMember?.name}</strong>
                  </span>
                </div>

                <div className="transfer-right">
                  <span className="transfer-amount tabular">
                    {formatMoney(t.amount, trip.currency)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-positive btn-sm no-print"
                    onClick={() =>
                      onRecordSettlement({
                        from: t.from,
                        to: t.to,
                        amount: t.amount,
                        date: todayISO(),
                        note: 'Settled from plan',
                      })
                    }
                  >
                    Settle
                  </button>
                </div>
              </div>
            ))
          )}

          {trip.members.length >= 2 && (
            <div style={{ marginTop: 16 }} className="no-print">
              {!showCustomForm ? (
                <button
                  type="button"
                  id="toggle-custom-settlement"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowCustomForm(true)}
                >
                  <Plus size={15} />
                  Record custom payment
                </button>
              ) : (
                <form
                  onSubmit={handleCustomSubmit}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-canvas)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="st-from" className="field-label">From</label>
                      <select
                        id="st-from"
                        className="select"
                        value={fromId}
                        onChange={(e) => setFromId(e.target.value)}
                      >
                        {trip.members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="st-to" className="field-label">To</label>
                      <select
                        id="st-to"
                        className="select"
                        value={toId}
                        onChange={(e) => setToId(e.target.value)}
                      >
                        {trip.members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="form-grid-2">
                    <div className="field">
                      <label htmlFor="st-amount" className="field-label">Amount ({trip.currency})</label>
                      <input
                        id="st-amount"
                        type="number"
                        step="any"
                        min="0"
                        className="input tabular"
                        placeholder="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="st-note" className="field-label">Note (optional)</label>
                      <input
                        id="st-note"
                        type="text"
                        className="input"
                        placeholder="e.g., UPI transfer"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </div>
                  </div>
                  {formError && <p className="error-text">{formError}</p>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setShowCustomForm(false);
                        setFormError('');
                      }}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Save Payment
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {(trip.settlements || []).length > 0 && (
            <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <div className="kpi-label" style={{ marginBottom: 8 }}>
                Recorded Settlements ({trip.settlements.length})
              </div>
              {trip.settlements
                .slice()
                .reverse()
                .map((st) => (
                  <div key={st.id} className="settlement-history-row">
                    <div>
                      <span style={{ fontWeight: 600 }}>{memberMap[st.from]?.name || 'Member'}</span>
                      {' → '}
                      <span style={{ fontWeight: 600 }}>{memberMap[st.to]?.name || 'Member'}</span>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        {formatDate(st.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                        {st.note ? ` · ${st.note}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tabular" style={{ fontWeight: 700, color: 'var(--positive)' }}>
                        {formatMoney(st.amount, trip.currency)}
                      </span>
                      <button
                        type="button"
                        className="icon-btn danger no-print"
                        aria-label="Remove settlement"
                        onClick={() => onDeleteSettlement(st.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Member Balances</h2>
            <p className="panel-subtitle">Net credit or amount owed per traveler.</p>
          </div>
        </div>
        <div className="panel-body">
          {balances.memberSummaries.map((row) => {
            const isZero = Math.abs(row.netBalance) < 0.005;
            const cls = isZero ? 'neutral' : row.netBalance > 0 ? 'positive' : 'danger';
            return (
              <div key={row.member.id} className="member-balance-row">
                <Avatar member={row.member} size={36} />
                <div className="member-balance-info">
                  <div className="member-balance-name">{row.member.name}</div>
                  <div className="member-balance-detail tabular">
                    Paid {formatMoney(row.totalPaid, trip.currency)} · Share{' '}
                    {formatMoney(row.totalShare, trip.currency)}
                    {row.totalSent > 0 && ` · Sent ${formatMoney(row.totalSent, trip.currency)}`}
                    {row.totalReceived > 0 && ` · Got ${formatMoney(row.totalReceived, trip.currency)}`}
                  </div>
                </div>
                <div className={`member-balance-net tabular ${cls}`}>
                  {isZero ? (
                    'Settled'
                  ) : (
                    <>
                      <div>{formatMoney(row.netBalance, trip.currency, { showSign: true })}</div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 500, opacity: 0.85 }}>
                        {row.netBalance > 0 ? 'gets back' : 'owes'}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
