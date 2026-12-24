import { useMemo, useState } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  Plus,
  X,
  ReceiptText,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../data/constants';
import { formatDate, formatMoney } from '../utils/format';
import { CategoryBadgeBox } from './shared';

export function ExpensesTab({
  trip,
  categoryFilter,
  onChangeCategoryFilter,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}) {
  const [search, setSearch] = useState('');
  const [payerFilter, setPayerFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const memberMap = useMemo(
    () => Object.fromEntries((trip.members || []).map((m) => [m.id, m])),
    [trip.members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (trip.expenses || []).filter((exp) => {
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
      if (payerFilter !== 'all' && exp.paidBy !== payerFilter) return false;
      if (q) {
        const payerName = memberMap[exp.paidBy]?.name || '';
        const catLabel = CATEGORY_MAP[exp.category]?.label || '';
        const hay = `${exp.title} ${exp.note || ''} ${payerName} ${catLabel} ${exp.paymentMethod || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'newest') return (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id);
      if (sortBy === 'oldest') return (a.date || '').localeCompare(b.date || '') || a.id.localeCompare(b.id);
      if (sortBy === 'highest') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      if (sortBy === 'lowest') return (Number(a.amount) || 0) - (Number(b.amount) || 0);
      return 0;
    });

    return list;
  }, [trip.expenses, categoryFilter, payerFilter, search, sortBy, memberMap]);

  const grouped = useMemo(() => {
    if (sortBy === 'highest' || sortBy === 'lowest') {
      return [{ label: sortBy === 'highest' ? 'Highest to lowest' : 'Lowest to highest', key: 'flat', items: filtered }];
    }
    const map = new Map();
    filtered.forEach((exp) => {
      const k = exp.date || 'undated';
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(exp);
    });
    return Array.from(map.entries()).map(([k, items]) => ({
      key: k,
      label: k === 'undated' ? 'No date' : formatDate(k, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
      items,
    }));
  }, [filtered, sortBy]);

  const filteredTotal = filtered.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const hasActiveFilters = search.trim() !== '' || categoryFilter !== 'all' || payerFilter !== 'all';

  if (trip.expenses.length === 0) {
    return (
      <div className="panel">
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">
            <ReceiptText size={24} />
          </span>
          <h2 className="empty-title">No expenses logged yet</h2>
          <p className="empty-desc">
            Add your first hotel, meal, ticket, or cab ride. TripMate will track the budget and calculate who owes whom automatically.
          </p>
          <button
            type="button"
            id="empty-add-expense-btn"
            className="btn btn-primary"
            style={{ marginTop: 8 }}
            onClick={onAddExpense}
          >
            <Plus size={16} />
            Add First Expense
          </button>
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Expense ledger">
      <div className="toolbar no-print">
        <div className="search-wrap">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            id="expense-search"
            type="search"
            className="input search-input"
            placeholder="Search expenses, notes, or payer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search expenses"
          />
        </div>

        <select
          id="expense-category-filter"
          className="select filter-select"
          value={categoryFilter}
          onChange={(e) => onChangeCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          id="expense-payer-filter"
          className="select filter-select"
          value={payerFilter}
          onChange={(e) => setPayerFilter(e.target.value)}
          aria-label="Filter by payer"
        >
          <option value="all">All payers</option>
          {trip.members.map((m) => (
            <option key={m.id} value={m.id}>
              Paid by {m.name}
            </option>
          ))}
        </select>

        <select
          id="expense-sort"
          className="select filter-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort expenses"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="highest">Highest amount</option>
          <option value="lowest">Lowest amount</option>
        </select>
      </div>

      {hasActiveFilters && (
        <div className="active-filter-bar no-print">
          <span>
            Showing <strong className="tabular">{filtered.length}</strong> of {trip.expenses.length} ({formatMoney(filteredTotal, trip.currency)})
          </span>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              className="chip"
              onClick={() => onChangeCategoryFilter('all')}
            >
              {CATEGORY_MAP[categoryFilter]?.label}
              <X size={13} />
            </button>
          )}
          {payerFilter !== 'all' && (
            <button
              type="button"
              className="chip"
              onClick={() => setPayerFilter('all')}
            >
              Paid by {memberMap[payerFilter]?.name}
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSearch('');
              onChangeCategoryFilter('all');
              setPayerFilter('all');
            }}
          >
            Clear all
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            <h2 className="empty-title">No matching expenses</h2>
            <p className="empty-desc">
              Try clearing a filter or searching for a different keyword.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('');
                onChangeCategoryFilter('all');
                setPayerFilter('all');
              }}
            >
              Reset filters
            </button>
          </div>
        </div>
      ) : (
        grouped.map((group) => {
          const daySum = group.items.reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
          return (
            <div key={group.key} className="ledger-group">
              <div className="ledger-date-row">
                <span>{group.label}</span>
                <span className="tabular">{formatMoney(daySum, trip.currency)}</span>
              </div>
              <div className="ledger-list">
                {group.items.map((exp) => {
                  const payer = memberMap[exp.paidBy];
                  const splitCount = exp.splits?.length || 0;
                  const splitLabel =
                    exp.splitType === 'exact'
                      ? `Exact · ${splitCount} ppl`
                      : exp.splitType === 'percent'
                        ? `% split · ${splitCount} ppl`
                        : exp.splitType === 'shares'
                          ? `Shares · ${splitCount} ppl`
                          : splitCount === trip.members.length
                            ? 'Split equally'
                            : `Split · ${splitCount} of ${trip.members.length}`;
                  const isConverted =
                    exp.originalCurrency &&
                    exp.originalCurrency !== trip.currency &&
                    exp.originalAmount;

                  return (
                    <div key={exp.id} className="expense-row">
                      <CategoryBadgeBox categoryId={exp.category} />

                      <div className="expense-main">
                        <div className="expense-title">{exp.title}</div>
                        <div className="expense-meta">
                          <span>
                            Paid by <strong>{payer?.name || 'Unknown'}</strong>
                          </span>
                          <span className="expense-meta-dot" aria-hidden="true" />
                          <span>{splitLabel}</span>
                          {exp.paymentMethod && (
                            <>
                              <span className="expense-meta-dot" aria-hidden="true" />
                              <span>{exp.paymentMethod}</span>
                            </>
                          )}
                          {exp.note && (
                            <>
                              <span className="expense-meta-dot" aria-hidden="true" />
                              <span className="expense-note-preview" title={exp.note}>
                                {exp.note}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="expense-amount-col">
                        <div className="expense-amount tabular">
                          {formatMoney(exp.amount, trip.currency)}
                        </div>
                        {isConverted && (
                          <div className="expense-orig tabular">
                            {formatMoney(exp.originalAmount, exp.originalCurrency)}
                          </div>
                        )}
                      </div>

                      <div className="expense-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Edit ${exp.title}`}
                          title="Edit expense"
                          onClick={() => onEditExpense(exp)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Delete ${exp.title}`}
                          title="Delete expense"
                          onClick={() => onDeleteExpense(exp.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}
