import { useState } from 'react';
import { Copy, Trash2, UserPlus, Check, RotateCcw, Share2, LogOut } from 'lucide-react';
import { COVER_OPTIONS, CURRENCIES, MEMBER_COLORS } from '../data/constants';
import { generateId } from '../utils/format';
import { Avatar } from './shared';

export function SettingsTab({
  trip,
  isCollaboratorOnly = false,
  onOpenShareModal,
  onLeaveTrip,
  onUpdateTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onResetDemo,
  showToast,
}) {
  const [name, setName] = useState(trip.name);
  const [destination, setDestination] = useState(trip.destination || '');
  const [startDate, setStartDate] = useState(trip.startDate || '');
  const [endDate, setEndDate] = useState(trip.endDate || '');
  const [currency, setCurrency] = useState(trip.currency || 'INR');
  const [budget, setBudget] = useState(trip.budget ? String(trip.budget) : '');
  const [cover, setCover] = useState(trip.cover || COVER_OPTIONS[0].src);
  const [status, setStatus] = useState(trip.status || 'active');
  const [notes, setNotes] = useState(trip.notes || '');
  const [newMemberName, setNewMemberName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleSaveDetails(e) {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateTrip({
      ...trip,
      name: name.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      currency,
      budget: Math.max(0, Number(budget) || 0),
      cover,
      status,
      notes: notes.trim(),
      isSample: false,
    });
    showToast('Trip details saved');
  }

  function handleAddMember(e) {
    e.preventDefault();
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    const color = MEMBER_COLORS[trip.members.length % MEMBER_COLORS.length];
    onUpdateTrip({
      ...trip,
      members: [...trip.members, { id: generateId('m'), name: trimmed, color }],
    });
    setNewMemberName('');
    showToast(`${trimmed} added to trip`);
  }

  function handleRenameMember(memberId, newName) {
    onUpdateTrip({
      ...trip,
      members: trip.members.map((m) => (m.id === memberId ? { ...m, name: newName } : m)),
    });
  }

  function isMemberUsed(memberId) {
    const usedInExpenses = trip.expenses.some(
      (e) => e.paidBy === memberId || (e.splits || []).some((s) => s.memberId === memberId)
    );
    const usedInSettlements = (trip.settlements || []).some(
      (s) => s.from === memberId || s.to === memberId
    );
    return usedInExpenses || usedInSettlements;
  }

  function handleRemoveMember(member) {
    if (trip.members.length <= 1) {
      showToast('A trip needs at least one traveler');
      return;
    }
    if (isMemberUsed(member.id)) {
      showToast(`${member.name} has logged expenses — reassign or delete those first`);
      return;
    }
    onUpdateTrip({
      ...trip,
      members: trip.members.filter((m) => m.id !== member.id),
    });
    showToast(`${member.name} removed`);
  }

  return (
    <section className="settings-layout" aria-label="Trip settings and travelers">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Trip Details</h2>
            <p className="panel-subtitle">Update dates, currency, budget, and notes.</p>
          </div>
        </div>
        <form className="panel-body" onSubmit={handleSaveDetails} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label htmlFor="edit-trip-name" className="field-label">Trip Name</label>
            <input
              id="edit-trip-name"
              type="text"
              className="input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="edit-trip-dest" className="field-label">Destination</label>
              <input
                id="edit-trip-dest"
                type="text"
                className="input"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-trip-status" className="field-label">Status</label>
              <select
                id="edit-trip-status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="edit-trip-start" className="field-label">Start Date</label>
              <input
                id="edit-trip-start"
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-trip-end" className="field-label">End Date</label>
              <input
                id="edit-trip-end"
                type="date"
                className="input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="edit-trip-currency" className="field-label">Base Currency</label>
              <select
                id="edit-trip-currency"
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
            <div className="field">
              <label htmlFor="edit-trip-budget" className="field-label">Total Budget ({currency})</label>
              <input
                id="edit-trip-budget"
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
            <span className="field-label">Cover Artwork</span>
            <div className="cover-picker">
              {COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`cover-option ${cover === opt.src ? 'selected' : ''}`}
                  onClick={() => setCover(opt.src)}
                  aria-label={opt.label}
                  title={opt.label}
                >
                  <img src={opt.src} alt={opt.label} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-trip-notes" className="field-label">Trip Notes</label>
            <textarea
              id="edit-trip-notes"
              className="textarea"
              placeholder="Check-in times, booking IDs, deposit reminders..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" id="save-trip-settings-btn" className="btn btn-primary">
              <Check size={16} />
              Save Changes
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Travelers ({trip.members.length})</h2>
              <p className="panel-subtitle">Rename or add people splitting expenses.</p>
            </div>
          </div>
          <div className="panel-body">
            {trip.members.map((m) => {
              const used = isMemberUsed(m.id);
              return (
                <div key={m.id} className="member-edit-row">
                  <Avatar member={m} size={32} />
                  <input
                    type="text"
                    className="input"
                    style={{ height: 34, flex: 1 }}
                    aria-label={`Traveler name ${m.name}`}
                    value={m.name}
                    onChange={(e) => handleRenameMember(m.id, e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    title={used ? 'Cannot remove traveler with expenses' : `Remove ${m.name}`}
                    aria-label={`Remove ${m.name}`}
                    onClick={() => handleRemoveMember(m)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}

            <form className="add-member-row" onSubmit={handleAddMember}>
              <input
                id="add-member-input"
                type="text"
                className="input"
                style={{ height: 38 }}
                placeholder="Add traveler name..."
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
              />
              <button type="submit" id="add-member-btn" className="btn btn-secondary">
                <UserPlus size={15} />
                Add
              </button>
            </form>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Manage Trip</h2>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              id="settings-share-trip-btn"
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start' }}
              onClick={onOpenShareModal}
            >
              <Share2 size={15} />
              Share trip code &amp; invite link
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start' }}
              onClick={() => onDuplicateTrip(trip.id)}
            >
              <Copy size={15} />
              Duplicate trip as template
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start' }}
              onClick={onResetDemo}
            >
              <RotateCcw size={15} />
              Add sample trips
            </button>

            {isCollaboratorOnly ? (
              <button
                type="button"
                id="settings-leave-trip-btn"
                className="btn btn-danger-ghost"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => onLeaveTrip(trip.id)}
              >
                <LogOut size={15} />
                Leave this shared trip
              </button>
            ) : !confirmDelete ? (
              <button
                type="button"
                id="delete-trip-btn"
                className="btn btn-danger-ghost"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} />
                Delete this trip
              </button>
            ) : (
              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--danger-soft)',
                  border: '1px solid rgba(180, 60, 46, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--danger-ink)' }}>
                  Delete “{trip.name}” and all {trip.expenses.length} expenses permanently?
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    id="confirm-delete-trip-btn"
                    className="btn btn-danger btn-sm"
                    onClick={() => onDeleteTrip(trip.id)}
                  >
                    Yes, delete trip
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
