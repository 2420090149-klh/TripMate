import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, CURRENCIES, PAYMENT_METHODS } from '../data/constants';
import {
  formatMoney,
  generateId,
  roundAmount,
  todayISO,
} from '../utils/format';
import { computeExpenseShares } from '../utils/settlements';
import { Avatar, CategoryIcon } from './shared';

export function ExpenseDrawer({ trip, expense, onClose, onSave }) {
  const isEditing = Boolean(expense);

  const initialIncluded = useMemo(() => {
    if (expense?.splits?.length) {
      return Object.fromEntries(expense.splits.map((s) => [s.memberId, true]));
    }
    return Object.fromEntries(trip.members.map((m) => [m.id, true]));
  }, [expense, trip.members]);

  const initialValues = useMemo(() => {
    const map = {};
    trip.members.forEach((m) => {
      const existing = expense?.splits?.find((s) => s.memberId === m.id);
      if (existing) {
        map[m.id] = String(existing.value);
      } else if (expense?.splitType === 'shares') {
        map[m.id] = '1';
      } else if (expense?.splitType === 'percent') {
        map[m.id] = '0';
      } else {
        map[m.id] = '';
      }
    });
    return map;
  }, [expense, trip.members]);

  const [title, setTitle] = useState(expense?.title || '');
  const [originalAmount, setOriginalAmount] = useState(
    expense ? String(expense.originalAmount ?? expense.amount) : ''
  );
  const [originalCurrency, setOriginalCurrency] = useState(
    expense?.originalCurrency || trip.currency
  );
  const [exchangeRate, setExchangeRate] = useState(
    expense?.exchangeRate ? String(expense.exchangeRate) : '1'
  );
  const [date, setDate] = useState(expense?.date || todayISO());
  const [category, setCategory] = useState(expense?.category || 'food');
  const [paidBy, setPaidBy] = useState(expense?.paidBy || trip.members[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod || PAYMENT_METHODS[0]);
  const [note, setNote] = useState(expense?.note || '');
  const [splitType, setSplitType] = useState(expense?.splitType || 'equal');
  const [included, setIncluded] = useState(initialIncluded);
  const [splitValues, setSplitValues] = useState(initialValues);
  const [error, setError] = useState('');

  const isForeign = originalCurrency !== trip.currency;
  const numericOrig = Number(originalAmount) || 0;
  const numericRate = isForeign ? Number(exchangeRate) || 0 : 1;
  const convertedAmount = roundAmount(numericOrig * numericRate, trip.currency);

  const selectedMembers = trip.members.filter((m) => included[m.id]);

  const activeSplits = useMemo(() => {
    return selectedMembers.map((m) => {
      let val = 1;
      if (splitType === 'equal') {
        val = 1;
      } else if (splitType === 'shares') {
        val = Math.max(0, Number(splitValues[m.id] ?? 1) || 0);
      } else {
        val = Math.max(0, Number(splitValues[m.id] ?? 0) || 0);
      }
      return { memberId: m.id, value: val };
    });
  }, [selectedMembers, splitType, splitValues]);

  const previewShares = useMemo(() => {
    return computeExpenseShares(
      { amount: convertedAmount, splitType, splits: activeSplits },
      trip.currency
    );
  }, [convertedAmount, splitType, activeSplits, trip.currency]);

  const exactSum = activeSplits.reduce((acc, s) => acc + s.value, 0);
  const exactDiff = roundAmount(convertedAmount - exactSum, trip.currency);
  const percentSum = Math.round(exactSum * 100) / 100;
  const shareTotal = activeSplits.reduce((acc, s) => acc + s.value, 0);

  let splitValid = selectedMembers.length > 0;
  if (splitType === 'exact') {
    splitValid = splitValid && Math.abs(exactDiff) < 0.02;
  } else if (splitType === 'percent') {
    splitValid = splitValid && Math.abs(100 - percentSum) < 0.05;
  } else if (splitType === 'shares') {
    splitValid = splitValid && shareTotal > 0;
  }

  function handleSwitchSplitType(nextType) {
    setSplitType(nextType);
    const count = Math.max(1, selectedMembers.length);
    if (nextType === 'exact') {
      const equalShares = computeExpenseShares(
        {
          amount: convertedAmount,
          splitType: 'equal',
          splits: selectedMembers.map((m) => ({ memberId: m.id, value: 1 })),
        },
        trip.currency
      );
      setSplitValues((prev) => {
        const next = { ...prev };
        trip.members.forEach((m) => {
          next[m.id] = included[m.id] ? String(equalShares[m.id] ?? 0) : '';
        });
        return next;
      });
    } else if (nextType === 'percent') {
      const base = Math.floor((10000 / count)) / 100;
      let rem = Math.round((100 - base * count) * 100) / 100;
      setSplitValues((prev) => {
        const next = { ...prev };
        let first = true;
        trip.members.forEach((m) => {
          if (included[m.id]) {
            next[m.id] = String(first ? roundAmount(base + rem, 'USD') : base);
            first = false;
          } else {
            next[m.id] = '0';
          }
        });
        return next;
      });
    } else if (nextType === 'shares') {
      setSplitValues((prev) => {
        const next = { ...prev };
        trip.members.forEach((m) => {
          next[m.id] = included[m.id] ? (prev[m.id] && Number(prev[m.id]) > 0 ? prev[m.id] : '1') : '0';
        });
        return next;
      });
    }
  }

  function toggleMember(memberId) {
    setIncluded((prev) => ({ ...prev, [memberId]: !prev[memberId] }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a short title for this expense.');
      return;
    }
    if (numericOrig <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (isForeign && numericRate <= 0) {
      setError(`Enter a valid conversion rate from ${originalCurrency} to ${trip.currency}.`);
      return;
    }
    if (!splitValid) {
      setError('Adjust the split so every traveler share adds up correctly.');
      return;
    }

    onSave({
      id: expense?.id || generateId('e'),
      title: title.trim(),
      amount: convertedAmount,
      originalAmount: numericOrig,
      originalCurrency,
      exchangeRate: isForeign ? numericRate : 1,
      date: date || todayISO(),
      category,
      paidBy,
      paymentMethod,
      splitType,
      splits: activeSplits,
      note: note.trim(),
    });
  }

  return (
    <div
      className="backdrop backdrop-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="drawer" onSubmit={handleSubmit}>
        <div className="overlay-head">
          <h2 id="expense-drawer-title" className="overlay-title">
            {isEditing ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close expense drawer"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="overlay-body">
          <div className="field">
            <label htmlFor="exp-title" className="field-label">Description</label>
            <input
              id="exp-title"
              type="text"
              className="input"
              placeholder="e.g., Sunset dinner, Train tickets"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="exp-amount" className="field-label">Amount</label>
              <input
                id="exp-amount"
                type="number"
                step="any"
                min="0"
                className="input tabular"
                placeholder="0.00"
                value={originalAmount}
                onChange={(e) => {
                  setOriginalAmount(e.target.value);
                  setError('');
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="exp-currency" className="field-label">Currency</label>
              <select
                id="exp-currency"
                className="select"
                value={originalCurrency}
                onChange={(e) => {
                  const next = e.target.value;
                  setOriginalCurrency(next);
                  if (next === trip.currency) setExchangeRate('1');
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isForeign && (
            <div className="fx-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span>
                  1 {originalCurrency} = ? {trip.currency}
                </span>
                <input
                  id="exp-fx-rate"
                  type="number"
                  step="any"
                  min="0"
                  className="input tabular"
                  style={{ width: 110, height: 32, textAlign: 'right' }}
                  aria-label="Exchange rate"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                />
              </div>
              <div style={{ color: 'var(--ink-secondary)' }} className="tabular">
                Converted total: <strong>{formatMoney(convertedAmount, trip.currency)}</strong>
              </div>
            </div>
          )}

          <div className="field">
            <span className="field-label">Category</span>
            <div className="cat-pill-grid">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cat-pill ${category === c.id ? 'active' : ''}`}
                  onClick={() => setCategory(c.id)}
                >
                  <CategoryIcon categoryId={c.id} size={15} />
                  <span>{c.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="exp-paid-by" className="field-label">Paid By</label>
              <select
                id="exp-paid-by"
                className="select"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
              >
                {trip.members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="exp-date" className="field-label">Date</label>
              <input
                id="exp-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="exp-method" className="field-label">Method</label>
              <select
                id="exp-method"
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <div className="field-label">
              <span>Split Between ({selectedMembers.length})</span>
              <span className="field-hint">
                <button
                  type="button"
                  style={{ border: 'none', background: 'transparent', color: 'var(--accent)', fontWeight: 600, padding: 0 }}
                  onClick={() => {
                    const allOn = selectedMembers.length === trip.members.length;
                    setIncluded(Object.fromEntries(trip.members.map((m) => [m.id, !allOn])));
                  }}
                >
                  {selectedMembers.length === trip.members.length ? 'Clear all' : 'Select all'}
                </button>
              </span>
            </div>

            <div className="segmented" role="group" aria-label="Split method">
              {[
                { id: 'equal', label: 'Equal' },
                { id: 'exact', label: 'Exact' },
                { id: 'percent', label: 'Percent %' },
                { id: 'shares', label: 'Shares' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`seg-btn ${splitType === opt.id ? 'active' : ''}`}
                  onClick={() => handleSwitchSplitType(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="split-list">
              {trip.members.map((m) => {
                const isOn = Boolean(included[m.id]);
                const preview = isOn ? previewShares[m.id] || 0 : 0;
                return (
                  <div key={m.id} className={`split-row ${isOn ? '' : 'inactive'}`}>
                    <label className="split-row-check">
                      <input
                        type="checkbox"
                        checked={isOn}
                        onChange={() => toggleMember(m.id)}
                      />
                      <Avatar member={m} size={26} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {m.name}
                      </span>
                    </label>

                    {splitType !== 'equal' && isOn && (
                      <div className="split-input-wrap">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="input tabular"
                          aria-label={`${m.name} split value`}
                          value={splitValues[m.id] ?? ''}
                          onChange={(e) =>
                            setSplitValues((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                        />
                        <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', width: 16 }}>
                          {splitType === 'percent' ? '%' : splitType === 'shares' ? '×' : ''}
                        </span>
                      </div>
                    )}

                    <span className="split-preview-amt tabular">
                      {formatMoney(preview, trip.currency)}
                    </span>
                  </div>
                );
              })}
            </div>

            {selectedMembers.length === 0 ? (
              <div className="split-status err">Select at least one person to split with.</div>
            ) : splitType === 'exact' ? (
              <div className={`split-status ${Math.abs(exactDiff) < 0.02 ? 'ok' : 'err'} tabular`}>
                <span>Assigned: {formatMoney(exactSum, trip.currency)}</span>
                <span>
                  {Math.abs(exactDiff) < 0.02
                    ? 'Matches total'
                    : exactDiff > 0
                      ? `${formatMoney(exactDiff, trip.currency)} left`
                      : `${formatMoney(Math.abs(exactDiff), trip.currency)} over`}
                </span>
              </div>
            ) : splitType === 'percent' ? (
              <div className={`split-status ${Math.abs(100 - percentSum) < 0.05 ? 'ok' : 'err'} tabular`}>
                <span>Total: {percentSum}%</span>
                <span>
                  {Math.abs(100 - percentSum) < 0.05
                    ? 'Equals 100%'
                    : `${roundAmount(100 - percentSum, 'USD')}% remaining`}
                </span>
              </div>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="exp-note" className="field-label">
              Note <span className="field-hint">Optional</span>
            </label>
            <textarea
              id="exp-note"
              className="textarea"
              style={{ minHeight: 62 }}
              placeholder="Receipt details, restaurant name, or reminder..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && <p className="error-text" role="alert">{error}</p>}
        </div>

        <div className="overlay-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" id="save-expense-btn" className="btn btn-primary">
            {isEditing ? 'Save Expense' : 'Add Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
