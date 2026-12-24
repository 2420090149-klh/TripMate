import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  formatAuthErrorMessage,
  getStandaloneSignInUrl,
  isEmbeddedPreview,
  isPopupFallbackError,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { createSeedState } from './data/seedData';
import { generateId, todayISO } from './utils/format';
import { computeTripBalances } from './utils/settlements';
import {
  batchCreateTripsInCloud,
  createTripInCloud,
  deleteTripFromCloud,
  subscribeUserTrips,
  updateTripInCloud,
} from './utils/cloudTrips';
import { exportTripPDF } from './utils/pdfExport';
import { AuthNoticeBanner } from './components/AuthControls';
import { InstallAppModal } from './components/InstallAppControl';
import { useInstallPrompt } from './hooks/useInstallPrompt';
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
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showFallbackLink, setShowFallbackLink] = useState(() => isEmbeddedPreview());
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced' | 'syncing' | 'error'

  const [sampleTrips] = useState(() => createSeedState().trips);
  const [cloudTrips, setCloudTrips] = useState([]);
  const [activeTripId, setActiveTripId] = useState(() => createSeedState().activeTripId);
  const [activeTab, setActiveTab] = useState('expenses');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [expenseDrawer, setExpenseDrawer] = useState(null);
  const [showNewTripModal, setShowNewTripModal] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const seededUidRef = useRef(null);

  const trips = user ? cloudTrips : sampleTrips;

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

  // Auth lifecycle & user-scoped Firestore listener
  useEffect(() => {
    let unsubTrips = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubTrips) {
        unsubTrips();
        unsubTrips = null;
      }

      setUser(currentUser);
      setAuthLoading(false);

      if (!currentUser) {
        setCloudTrips([]);
        setSyncStatus('synced');
        seededUidRef.current = null;
        return;
      }

      setAuthError('');
      setShowFallbackLink(false);
      setSyncStatus('syncing');

      unsubTrips = subscribeUserTrips(
        currentUser.uid,
        async (loadedTrips) => {
          if (loadedTrips.length === 0 && seededUidRef.current !== currentUser.uid) {
            seededUidRef.current = currentUser.uid;
            try {
              const starterTrips = createSeedState().trips.map((t) => ({
                ...t,
                id: generateId('trip'),
              }));
              await batchCreateTripsInCloud(currentUser.uid, starterTrips);
              setActiveTripId(starterTrips[0]?.id || null);
              setSyncStatus('synced');
              return;
            } catch {
              setSyncStatus('error');
              return;
            }
          }

          seededUidRef.current = currentUser.uid;
          setCloudTrips(loadedTrips);
          setSyncStatus('synced');
          setActiveTripId((prev) => {
            if (prev === null) return null;
            if (loadedTrips.some((t) => t.id === prev)) return prev;
            return loadedTrips[0]?.id || null;
          });
        },
        () => {
          setSyncStatus('error');
          showToast('Unable to sync trips from Firestore');
        }
      );
    });

    return () => {
      if (unsubTrips) unsubTrips();
      unsubAuth();
    };
  }, [showToast]);

  const handleSignIn = useCallback(async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      const res = await signInWithGoogle();
      if (res.redirected) return null;
      showToast(`Signed in as ${res.user.displayName || res.user.email}`);
      return res.user;
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
      if (isPopupFallbackError(err)) {
        setShowFallbackLink(true);
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      const seed = createSeedState();
      setActiveTripId(seed.activeTripId);
      setActiveTab('expenses');
      setCategoryFilter('all');
      showToast('Signed out');
    } catch {
      showToast('Could not sign out right now');
    }
  }, [showToast]);

  // Deferred sign-in on save/create/modify
  const ensureSignedIn = useCallback(async () => {
    if (auth.currentUser) return auth.currentUser;
    showToast('Sign in with Google to save changes');
    return handleSignIn();
  }, [handleSignIn, showToast]);

  const saveNewTrip = useCallback(
    async (uid, trip) => {
      setSyncStatus('syncing');
      try {
        const id = await createTripInCloud(uid, trip);
        setSyncStatus('synced');
        return id;
      } catch {
        setSyncStatus('error');
        showToast('Failed to create trip in cloud');
        return null;
      }
    },
    [showToast]
  );

  const saveExistingTrip = useCallback(
    async (uid, trip) => {
      setSyncStatus('syncing');
      try {
        const existsInCloud = cloudTrips.some((t) => t.id === trip.id);
        if (existsInCloud) {
          await updateTripInCloud(uid, trip);
          setSyncStatus('synced');
          return trip.id;
        }
        const newTrip = { ...trip, id: generateId('trip') };
        const id = await createTripInCloud(uid, newTrip);
        setSyncStatus('synced');
        return id;
      } catch {
        setSyncStatus('error');
        showToast('Failed to save to cloud — check connection');
        return null;
      }
    },
    [cloudTrips, showToast]
  );

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) || null,
    [trips, activeTripId]
  );

  const balances = useMemo(() => computeTripBalances(activeTrip), [activeTrip]);

  const installPrompt = useInstallPrompt();

  // Keyboard shortcuts: N to quick-add expense, Escape to close overlays
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (expenseDrawer) setExpenseDrawer(null);
        else if (showNewTripModal) setShowNewTripModal(false);
        else if (showDataModal) setShowDataModal(false);
        else if (installPrompt.showGuide) installPrompt.closeGuide();
        return;
      }

      const tag = e.target?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable;
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (
        e.key.toLowerCase() === 'n' &&
        activeTrip &&
        !expenseDrawer &&
        !showNewTripModal &&
        !showDataModal &&
        !installPrompt.showGuide
      ) {
        e.preventDefault();
        setExpenseDrawer({ mode: 'new' });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTrip, expenseDrawer, showNewTripModal, showDataModal, installPrompt]);

  function handleSelectOverview() {
    setActiveTripId(null);
    setCategoryFilter('all');
  }

  function handleSelectTrip(tripId) {
    setActiveTripId(tripId);
    setActiveTab('expenses');
    setCategoryFilter('all');
  }

  async function handleCreateTrip(newTrip) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const createdId = await saveNewTrip(signedIn.uid, newTrip);
    if (!createdId) return;
    setActiveTripId(createdId);
    setActiveTab('expenses');
    setCategoryFilter('all');
    setShowNewTripModal(false);
    showToast(`Created “${newTrip.name}”`);
  }

  async function handleUpdateTrip(updatedTrip) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const savedId = await saveExistingTrip(signedIn.uid, updatedTrip);
    if (savedId && savedId !== updatedTrip.id) setActiveTripId(savedId);
  }

  async function handleDuplicateTrip(tripId) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const src = trips.find((t) => t.id === tripId);
    if (!src) return;
    const newMembers = src.members.map((m) => ({
      ...m,
      id: generateId('m'),
    }));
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
    const createdId = await saveNewTrip(signedIn.uid, copy);
    if (!createdId) return;
    setActiveTripId(createdId);
    setActiveTab('settings');
    showToast(`Duplicated “${src.name}”`);
  }

  async function handleDeleteTrip(tripId) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const deleted = trips.find((t) => t.id === tripId);
    setSyncStatus('syncing');
    try {
      await deleteTripFromCloud(signedIn.uid, tripId);
      setSyncStatus('synced');
      setActiveTripId(null);
      showToast(`Deleted “${deleted?.name || 'trip'}”`);
    } catch {
      setSyncStatus('error');
      showToast('Could not delete trip');
    }
  }

  async function handleSaveExpense(expense) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const isEdit = expenseDrawer?.mode === 'edit';
    const nextTrip = {
      ...activeTrip,
      expenses: isEdit
        ? activeTrip.expenses.map((e) => (e.id === expense.id ? expense : e))
        : [...activeTrip.expenses, expense],
    };
    const savedId = await saveExistingTrip(signedIn.uid, nextTrip);
    if (!savedId) return;
    if (savedId !== activeTrip.id) setActiveTripId(savedId);
    setExpenseDrawer(null);
    showToast(isEdit ? 'Expense updated' : 'Expense added');
  }

  async function handleDeleteExpense(expenseId) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const removed = activeTrip.expenses.find((e) => e.id === expenseId);
    if (!removed) return;

    const prevTrip = activeTrip;
    const nextTrip = {
      ...activeTrip,
      expenses: activeTrip.expenses.filter((e) => e.id !== expenseId),
    };
    const savedId = await saveExistingTrip(signedIn.uid, nextTrip);
    if (!savedId) return;

    showToast(`Removed “${removed.title}”`, () => {
      updateTripInCloud(signedIn.uid, { ...prevTrip, id: savedId }).catch(() => {
        showToast('Could not undo removal');
      });
    });
  }

  async function handleRecordSettlement(settlementInput) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const entry = {
      id: generateId('st'),
      ...settlementInput,
    };
    const prevTrip = activeTrip;
    const nextTrip = {
      ...activeTrip,
      settlements: [...(activeTrip.settlements || []), entry],
    };
    const savedId = await saveExistingTrip(signedIn.uid, nextTrip);
    if (!savedId) return;

    showToast('Settlement recorded', () => {
      updateTripInCloud(signedIn.uid, { ...prevTrip, id: savedId }).catch(() => {
        showToast('Could not undo settlement');
      });
    });
  }

  async function handleDeleteSettlement(settlementId) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const removed = (activeTrip.settlements || []).find((s) => s.id === settlementId);
    if (!removed) return;

    const prevTrip = activeTrip;
    const nextTrip = {
      ...activeTrip,
      settlements: (activeTrip.settlements || []).filter((s) => s.id !== settlementId),
    };
    const savedId = await saveExistingTrip(signedIn.uid, nextTrip);
    if (!savedId) return;

    showToast('Settlement removed', () => {
      updateTripInCloud(signedIn.uid, { ...prevTrip, id: savedId }).catch(() => {
        showToast('Could not restore settlement');
      });
    });
  }

  async function handleImportTrips(incomingTrips, mode) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;

    setSyncStatus('syncing');
    try {
      if (mode === 'replace') {
        await Promise.all(cloudTrips.map((t) => deleteTripFromCloud(signedIn.uid, t.id)));
      }
      // Always generate fresh IDs on import to avoid collisions
      const sanitized = incomingTrips.map((t) => ({
        ...t,
        id: generateId('trip'),
      }));
      const createdIds = await batchCreateTripsInCloud(signedIn.uid, sanitized);
      setActiveTripId(createdIds[0] || null);
      setSyncStatus('synced');
      showToast(`Imported ${sanitized.length} trip${sanitized.length === 1 ? '' : 's'}`);
    } catch {
      setSyncStatus('error');
      showToast('Import failed — check your connection');
    }
  }

  async function handleResetDemo() {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const seedTrips = createSeedState().trips.map((t) => ({
      ...t,
      id: generateId('trip'),
    }));
    setSyncStatus('syncing');
    try {
      const createdIds = await batchCreateTripsInCloud(signedIn.uid, seedTrips);
      setActiveTripId(createdIds[0] || null);
      setActiveTab('expenses');
      setCategoryFilter('all');
      setSyncStatus('synced');
      showToast('Sample trips added to your account');
    } catch {
      setSyncStatus('error');
      showToast('Could not restore sample trips');
    }
  }

  function handleFilterFromInsights(categoryId) {
    setCategoryFilter(categoryId);
    setActiveTab('expenses');
  }

  async function handleExportPdf() {
    if (!activeTrip) return;
    try {
      showToast('Generating PDF report…');
      await exportTripPDF(activeTrip);
      showToast('PDF report downloaded');
    } catch {
      showToast('Could not generate PDF report');
    }
  }

  async function handleInstallApp() {
    const result = await installPrompt.triggerInstall();
    if (result === 'prompted') {
      showToast('Follow the browser prompt to install TripMate');
    }
  }

  const standaloneUrl = useMemo(() => getStandaloneSignInUrl(), []);

  return (
    <div className="app-shell">
      <Sidebar
        trips={trips}
        activeTripId={activeTripId}
        user={user}
        authLoading={authLoading}
        signingIn={signingIn}
        syncStatus={syncStatus}
        showInstallButton={!installPrompt.isInstalled}
        onInstallApp={handleInstallApp}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSelectOverview={handleSelectOverview}
        onSelectTrip={handleSelectTrip}
        onOpenNewTrip={() => setShowNewTripModal(true)}
        onOpenDataModal={() => setShowDataModal(true)}
      />

      <div className="main-area">
        <MobileHeader
          activeTrip={activeTrip}
          user={user}
          signingIn={signingIn}
          showInstallButton={!installPrompt.isInstalled}
          onInstallApp={handleInstallApp}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSelectOverview={handleSelectOverview}
          onOpenDataModal={() => setShowDataModal(true)}
          onOpenNewTrip={() => setShowNewTripModal(true)}
        />

        <main className="main-container">
          <AuthNoticeBanner
            user={user}
            authError={authError}
            showFallbackLink={showFallbackLink}
            standaloneUrl={standaloneUrl}
            signingIn={signingIn}
            onSignIn={handleSignIn}
            onDismissError={() => setAuthError('')}
          />

          {!activeTrip ? (
            <TripsOverview
              trips={trips}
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
                onExportPdf={handleExportPdf}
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
                  onExportPdf={handleExportPdf}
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
          trips={trips}
          activeTrip={activeTrip}
          onClose={() => setShowDataModal(false)}
          onImportTrips={handleImportTrips}
          onResetDemo={handleResetDemo}
          showToast={showToast}
        />
      )}

      {installPrompt.showGuide && (
        <InstallAppModal
          isIOS={installPrompt.isIOS}
          onClose={installPrompt.closeGuide}
        />
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
