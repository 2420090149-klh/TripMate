import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedState } from './data/seedData';
import { generateId, todayISO } from './utils/format';
import { computeTripBalances } from './utils/settlements';
import { loadState, saveState } from './utils/storage';
import { MobileBottomNav, MobileHeader, Sidebar } from './components/Sidebar';
import { TripsOverview } from './components/TripsOverview';
import { TripHeader } from './components/TripHeader';
import { ExpensesTab } from './components/ExpensesTab';
import { BalancesTab } from './components/BalancesTab';
import { InsightsTab } from './components/InsightsTab';
import { SettingsTab } from './components/SettingsTab';
import { ExpenseDrawer } from './components/ExpenseDrawer';
import { TripModal } from './components/TripModal';
import { DataModal } from './components/DataModal';
import { Toast } from './components/Toast';

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [activeTab, setActiveTab] = useState('expenses');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [expenseDrawer, setExpenseDrawer] = useState(null); // null | { mode: 'new' | 'edit', expense? }
  const [showNewTripModal, setShowNewTripModal] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const showToast = useCallback((message, onUndo = null) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, onUndo });
    toastTimer.current = setTimeout(() => {
      setToast(null);
    }, onUndo ? 5500 : 3000);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const activeTrip = useMemo(
    () => state.trips.find((t) => t.id === state.activeTripId) || null,
    [state.trips, state.activeTripId]
  );

  const balances = useMemo(() => computeTripBalances(activeTrip), [activeTrip]);

  // Keyboard shortcuts: N to quick-add expense, Escape to close overlays
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (expenseDrawer) setExpenseDrawer(null);
        else if (showNewTripModal) setShowNewTripModal(false);
        else if (showDataModal) setShowDataModal(false);
        return;
      }

      const tag = e.target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key.toLowerCase() === 'n' && activeTrip && !expenseDrawer && !showNewTripModal && !showDataModal) {
        e.preventDefault();
        setExpenseDrawer({ mode: 'new' });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTrip, expenseDrawer, showNewTripModal, showDataModal]);

  function handleSelectOverview() {
    setState((prev) => ({ ...prev, activeTripId: null }));
    setCategoryFilter('all');
  }

  function handleSelectTrip(tripId) {
    setState((prev) => ({ ...prev, activeTripId: tripId }));
    setActiveTab('expenses');
    setCategoryFilter('all');
  }

  function handleCreateTrip(newTrip) {
    setState((prev) => ({
      ...prev,
      activeTripId: newTrip.id,
      trips: [newTrip, ...prev.trips],
    }));
    setActiveTab('expenses');
    setCategoryFilter('all');
    setShowNewTripModal(false);
    showToast(`Created “${newTrip.name}”`);
  }

  function handleUpdateTrip(updatedTrip) {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) => (t.id === updatedTrip.id ? updatedTrip : t)),
    }));
  }

  function handleDuplicateTrip(tripId) {
    const src = state.trips.find((t) => t.id === tripId);
    if (!src) return;
    const memberIdMap = {};
    const newMembers = src.members.map((m) => {
      const nextId = generateId('m');
      memberIdMap[m.id] = nextId;
      return { ...m, id: nextId };
    });
    const copy = {
      ...src,
      id: generateId('trip'),
      name: `${src.name} (Copy)`,
      status: 'active',
      isSample: false,
      members: newMembers,
      expenses: [],
      settlements: [],
      startDate: todayISO(),
      endDate: '',
    };
    setState((prev) => ({
      ...prev,
      activeTripId: copy.id,
      trips: [copy, ...prev.trips],
    }));
    setActiveTab('settings');
    showToast(`Duplicated “${src.name}”`);
  }

  function handleDeleteTrip(tripId) {
    const deleted = state.trips.find((t) => t.id === tripId);
    setState((prev) => {
      const remaining = prev.trips.filter((t) => t.id !== tripId);
      return {
        ...prev,
        activeTripId: null,
        trips: remaining,
      };
    });
    showToast(`Deleted “${deleted?.name || 'trip'}”`);
  }

  function handleSaveExpense(expense) {
    if (!activeTrip) return;
    const isEdit = expenseDrawer?.mode === 'edit';
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) => {
        if (t.id !== activeTrip.id) return t;
        const expenses = isEdit
          ? t.expenses.map((e) => (e.id === expense.id ? expense : e))
          : [...t.expenses, expense];
        return { ...t, expenses };
      }),
    }));
    setExpenseDrawer(null);
    showToast(isEdit ? 'Expense updated' : 'Expense added');
  }

  function handleDeleteExpense(expenseId) {
    if (!activeTrip) return;
    const targetTripId = activeTrip.id;
    const removed = activeTrip.expenses.find((e) => e.id === expenseId);
    if (!removed) return;

    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === targetTripId
          ? { ...t, expenses: t.expenses.filter((e) => e.id !== expenseId) }
          : t
      ),
    }));

    showToast(`Removed “${removed.title}”`, () => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === targetTripId ? { ...t, expenses: [...t.expenses, removed] } : t
        ),
      }));
    });
  }

  function handleRecordSettlement(settlementInput) {
    if (!activeTrip) return;
    const entry = {
      id: generateId('st'),
      ...settlementInput,
    };
    const targetTripId = activeTrip.id;
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === targetTripId
          ? { ...t, settlements: [...(t.settlements || []), entry] }
          : t
      ),
    }));
    showToast('Settlement recorded', () => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === targetTripId
            ? { ...t, settlements: (t.settlements || []).filter((s) => s.id !== entry.id) }
            : t
        ),
      }));
    });
  }

  function handleDeleteSettlement(settlementId) {
    if (!activeTrip) return;
    const targetTripId = activeTrip.id;
    const removed = (activeTrip.settlements || []).find((s) => s.id === settlementId);
    if (!removed) return;

    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === targetTripId
          ? { ...t, settlements: (t.settlements || []).filter((s) => s.id !== settlementId) }
          : t
      ),
    }));
    showToast('Settlement removed', () => {
      setState((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === targetTripId
            ? { ...t, settlements: [...(t.settlements || []), removed] }
            : t
        ),
      }));
    });
  }

  function handleImportTrips(incomingTrips, mode) {
    setState((prev) => {
      if (mode === 'replace') {
        return {
          version: 1,
          activeTripId: incomingTrips[0]?.id || null,
          trips: incomingTrips,
        };
      }
      const existingIds = new Set(prev.trips.map((t) => t.id));
      const deduped = incomingTrips.map((t) =>
        existingIds.has(t.id) ? { ...t, id: generateId('trip'), name: `${t.name} (Imported)` } : t
      );
      return {
        ...prev,
        activeTripId: deduped[0]?.id || prev.activeTripId,
        trips: [...deduped, ...prev.trips],
      };
    });
    showToast(`Imported ${incomingTrips.length} trip${incomingTrips.length === 1 ? '' : 's'}`);
  }

  function handleResetDemo() {
    const seed = createSeedState();
    setState(seed);
    setActiveTab('expenses');
    setCategoryFilter('all');
    showToast('Sample trips restored');
  }

  function handleFilterFromInsights(categoryId) {
    setCategoryFilter(categoryId);
    setActiveTab('expenses');
  }

  return (
    <div className="app-shell">
      <Sidebar
        trips={state.trips}
        activeTripId={state.activeTripId}
        onSelectOverview={handleSelectOverview}
        onSelectTrip={handleSelectTrip}
        onOpenNewTrip={() => setShowNewTripModal(true)}
        onOpenDataModal={() => setShowDataModal(true)}
      />

      <div className="main-area">
        <MobileHeader
          activeTrip={activeTrip}
          onSelectOverview={handleSelectOverview}
          onOpenDataModal={() => setShowDataModal(true)}
          onOpenNewTrip={() => setShowNewTripModal(true)}
        />

        <main className="main-container">
          {!activeTrip ? (
            <TripsOverview
              trips={state.trips}
              onSelectTrip={handleSelectTrip}
              onOpenNewTrip={() => setShowNewTripModal(true)}
              onOpenDataModal={() => setShowDataModal(true)}
            />
          ) : (
            <>
              <TripHeader
                trip={activeTrip}
                balances={balances}
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                onBack={handleSelectOverview}
                onAddExpense={() => setExpenseDrawer({ mode: 'new' })}
                onOpenDataModal={() => setShowDataModal(true)}
              />

              {activeTab === 'expenses' && (
                <ExpensesTab
                  trip={activeTrip}
                  categoryFilter={categoryFilter}
                  onChangeCategoryFilter={setCategoryFilter}
                  onAddExpense={() => setExpenseDrawer({ mode: 'new' })}
                  onEditExpense={(exp) => setExpenseDrawer({ mode: 'edit', expense: exp })}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}

              {activeTab === 'balances' && (
                <BalancesTab
                  trip={activeTrip}
                  balances={balances}
                  onRecordSettlement={handleRecordSettlement}
                  onDeleteSettlement={handleDeleteSettlement}
                />
              )}

              {activeTab === 'insights' && (
                <InsightsTab
                  trip={activeTrip}
                  balances={balances}
                  onFilterByCategory={handleFilterFromInsights}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsTab
                  key={activeTrip.id}
                  trip={activeTrip}
                  onUpdateTrip={handleUpdateTrip}
                  onDuplicateTrip={handleDuplicateTrip}
                  onDeleteTrip={handleDeleteTrip}
                  onResetDemo={handleResetDemo}
                  showToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <MobileBottomNav
        activeTrip={activeTrip}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onAddExpense={() => setExpenseDrawer({ mode: 'new' })}
        onSelectOverview={handleSelectOverview}
      />

      {expenseDrawer && activeTrip && (
        <ExpenseDrawer
          trip={activeTrip}
          expense={expenseDrawer.mode === 'edit' ? expenseDrawer.expense : null}
          onClose={() => setExpenseDrawer(null)}
          onSave={handleSaveExpense}
        />
      )}

      {showNewTripModal && (
        <TripModal
          onClose={() => setShowNewTripModal(false)}
          onCreate={handleCreateTrip}
        />
      )}

      {showDataModal && (
        <DataModal
          trips={state.trips}
          activeTrip={activeTrip}
          onClose={() => setShowDataModal(false)}
          onImportTrips={handleImportTrips}
          onResetDemo={handleResetDemo}
          showToast={showToast}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
