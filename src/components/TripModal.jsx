import { useState } from 'react';
import { X } from 'lucide-react';
import { COVER_OPTIONS, CURRENCIES, MEMBER_COLORS } from '../data/constants';
import { generateId, todayISO } from '../utils/format';

export function TripModal({ onClose, onCreate }) {
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [budget, setBudget] = useState('');
  const [cover, setCover] = useState(COVER_OPTIONS[2].src);
  const [membersText, setMembersText] = useState('You, Friend 1, Friend 2');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give your trip a name.');
      return;
    }
    const rawNames = membersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const uniqueNames = rawNames.length > 0 ? rawNames : ['You'];

    const members = uniqueNames.map((mName, idx) => ({
      id: generateId('m'),
      name: mName,
      color: MEMBER_COLORS[idx % MEMBER_COLORS.length],
    }));

    const trip = {
      id: generateId('trip'),
      name: name.trim(),
      destination: destination.trim(),
      startDate,
      endDate: endDate || startDate,
      currency,
      budget: Math.max(0, Number(budget) || 0),
      cover,
      status: 'active',
      notes: '',
      isSample: false,
      members,
      expenses: [],
      settlements: [],
    };

    onCreate(trip);
  }

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-trip-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal" onSubmit={handleSubmit}>
        <div className="overlay-head">
          <h2 id="new-trip-title" className="overlay-title">
            Create New Trip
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
          <div className="field">
            <label htmlFor="new-trip-name" className="field-label">Trip Name</label>
            <input
              id="new-trip-name"
              type="text"
              className="input"
              placeholder="e.g., Ladakh Road Trip"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="new-trip-dest" className="field-label">Destination</label>
              <input
                id="new-trip-dest"
                type="text"
                className="input"
                placeholder="e.g., Leh, India"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="new-trip-currency" className="field-label">Currency</label>
              <select
                id="new-trip-currency"
                className="select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="new-trip-start" className="field-label">Start Date</label>
              <input
                id="new-trip-start"
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-trip-end" className="field-label">End Date</label>
              <input
                id="new-trip-end"
                type="date"
                className="input"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-trip-budget" className="field-label">Budget ({currency})</label>
              <input
                id="new-trip-budget"
                type="number"
                step="any"
                min="0"
                className="input tabular"
                placeholder="Optional"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-trip-members" className="field-label">
              Travelers <span className="field-hint">Separate names with commas</span>
            </label>
            <input
              id="new-trip-members"
              type="text"
              className="input"
              placeholder="Aarav, Diya, Kabir"
              value={membersText}
              onChange={(e) => setMembersText(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Cover Artwork</span>
            <div className="cover-picker">
              {COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`cover-option ${cover === opt.src ? 'selected' : ''}`}
                  onClick={() => setCover(opt.src)}
                  aria-label={opt.label}
                >
                  <img src={opt.src} alt={opt.label} />
                </button>
              ))}
            </div>
          </div>

          {error && <p className="error-text" role="alert">{error}</p>}
        </div>

        <div className="overlay-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" id="create-trip-submit" className="btn btn-primary">
            Create Trip
          </button>
        </div>
      </form>
    </div>
  );
}
