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
  deleteExpenseInCloud,
  deleteMemberInCloud,
  deleteSettlementInCloud,
  deleteTripFromCloud,
  joinTripByCode,
  leaveTripInCloud,
  normalizeJoinCode,
  saveExpenseInCloud,
  saveMemberInCloud,
  saveSettlementInCloud,
  subscribeUserTrips,
  toggleTripSharingInCloud,
  updateTripMetaInCloud,
} from './utils/cloudTrips';
import { exportTripPDF } from './utils/pdfExport';
import { AuthNoticeBanner } from './components/AuthControls';
import { InstallAppModal } from './components/InstallAppControl';
import { JoinTripModal, ShareTripModal } from './components/ShareJoinModals';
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

function readInitialJoinCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('join') || '';
    return normalizeJoinCode(raw);
  } catch {
    return '';
  }
}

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
  const [showShareModal, setShowShareModal] = useState(false);
  const [initialJoinCode] = useState(() => readInitialJoinCode());
  const [showJoinModal, setShowJoinModal] = useState(() => Boolean(readInitialJoinCode()));
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const seededUidRef = useRef(null);

  const trips = user ? cloudTrips : sampleTrips;
  const installPrompt = useInstallPrompt();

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

  // Auth lifecycle & collaborator-scoped Firestore listener (trip meta + subcollections)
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
          if (
            loadedTrips.length === 0 &&
            seededUidRef.current !== currentUser.uid &&
            !readInitialJoinCode()
          ) {
            seededUidRef.current = currentUser.uid;
            try {
              const starterTrips = createSeedState().trips;
              const createdIds = await batchCreateTripsInCloud(currentUser.uid, starterTrips);
              setActiveTripId(createdIds[0] || null);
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

  // Deferred sign-in on save/create/join
  const ensureSignedIn = useCallback(async () => {
    if (auth.currentUser) return auth.currentUser;
    showToast('Sign in with Google to continue');
    return handleSignIn();
  }, [handleSignIn, showToast]);

  const ensureCloudTripId = useCallback(
    async (uid, trip) => {
      const existing = cloudTrips.find((t) => t.id === trip.id);
      if (existing) {
        return { id: existing.id, isOwner: existing.ownerId === uid, existing };
      }
      const id = await createTripInCloud(uid, trip);
      return { id, isOwner: true, existing: null };
    },
    [cloudTrips]
  );

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) || null,
    [trips, activeTripId]
  );

  const balances = useMemo(() => computeTripBalances(activeTrip), [activeTrip]);
  const isCollaboratorOnly = Boolean(user && activeTrip && activeTrip.ownerId && activeTrip.ownerId !== user.uid);

  // Keyboard shortcuts: N to quick-add expense, Escape to close overlays
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (expenseDrawer) setExpenseDrawer(null);
        else if (showNewTripModal) setShowNewTripModal(false);
        else if (showDataModal) setShowDataModal(false);
        else if (showShareModal) setShowShareModal(false);
        else if (showJoinModal) setShowJoinModal(false);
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
        !showShareModal &&
        !showJoinModal &&
        !installPrompt.showGuide
      ) {
        e.preventDefault();
        setExpenseDrawer({ mode: 'new' });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTrip, expenseDrawer, showNewTripModal, showDataModal, showShareModal, showJoinModal, installPrompt]);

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
    setSyncStatus('syncing');
    try {
      const createdId = await createTripInCloud(signedIn.uid, newTrip);
      setSyncStatus('synced');
      setActiveTripId(createdId);
      setActiveTab('expenses');
      setCategoryFilter('all');
      setShowNewTripModal(false);
      showToast(`Created “${newTrip.name}” — tap Share for its trip code`);
    } catch {
      setSyncStatus('error');
      showToast('Failed to create trip in cloud');
    }
  }

  async function handleJoinTrip(code) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) {
      return { ok: false, error: 'Please sign in with Google to join a shared trip.' };
    }
    const existingIds = cloudTrips.map((t) => t.id);
    const res = await joinTripByCode(signedIn.uid, code, existingIds);
    if (!res.ok) return res;

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('join')) {
        url.searchParams.delete('join');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore history errors
    }

    setActiveTripId(res.tripId);
    setActiveTab('expenses');
    setCategoryFilter('all');
    showToast(res.alreadyMember ? 'Trip opened' : 'Joined shared trip!');
    return res;
  }

  async function handleToggleSharing(tripId, enabled) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    setSyncStatus('syncing');
    try {
      await toggleTripSharingInCloud(tripId, enabled);
      setSyncStatus('synced');
      showToast(enabled ? 'Joining with code enabled' : 'Joining with code paused');
    } catch {
      setSyncStatus('error');
      showToast('Could not update sharing setting');
    }
  }

  async function handleLeaveTrip(tripId) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    setSyncStatus('syncing');
    try {
      await leaveTripInCloud(signedIn.uid, tripId);
      setSyncStatus('synced');
      setActiveTripId(null);
      showToast('You left the shared trip');
    } catch {
      setSyncStatus('error');
      showToast('Could not leave trip right now');
    }
  }

  async function handleUpdateTrip(updatedTrip) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    setSyncStatus('syncing');
    try {
      const { id, isOwner, existing } = await ensureCloudTripId(signedIn.uid, updatedTrip);
      if (!existing) {
        setActiveTripId(id);
        setSyncStatus('synced');
        return;
      }

      // Sync trip metadata first
      await updateTripMetaInCloud(updatedTrip, { isOwner });

      // Diff members subcollection (add / rename / delete)
      const prevMembers = existing.members || [];
      const nextMembers = updatedTrip.members || [];
      const prevMap = new Map(prevMembers.map((m) => [m.id, m]));
      const nextIds = new Set(nextMembers.map((m) => m.id));

      const memberOps = [];
      nextMembers.forEach((m) => {
        const old = prevMap.get(m.id);
        if (!old) memberOps.push(saveMemberInCloud(id, signedIn.uid, m, false));
        else if (
          (old.name !== m.name || old.color !== m.color) &&
          (isOwner || old.addedByUid === signedIn.uid)
        ) {
          memberOps.push(saveMemberInCloud(id, signedIn.uid, m, true));
        }
      });
      prevMembers.forEach((m) => {
        if (!nextIds.has(m.id) && (isOwner || m.addedByUid === signedIn.uid)) {
          memberOps.push(deleteMemberInCloud(id, m.id));
        }
      });
      if (memberOps.length > 0) await Promise.all(memberOps);

      setSyncStatus('synced');
    } catch {
      setSyncStatus('error');
      showToast('Failed to save changes to cloud');
    }
  }

  async function handleDuplicateTrip(tripId) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const src = trips.find((t) => t.id === tripId);
    if (!src) return;
    const newMembers = src.members.map((m) => ({ ...m, id: generateId('m') }));
    const copy = {
      ...src,
      name: `${src.name} (Copy)`,
      status: 'active',
      isSample: false,
      members: newMembers,
      expenses: [],
      settlements: [],
      startDate: todayISO(),
      endDate: '',
    };
    setSyncStatus('syncing');
    try {
      const createdId = await createTripInCloud(signedIn.uid, copy);
      setSyncStatus('synced');
      setActiveTripId(createdId);
      setActiveTab('settings');
      showToast(`Duplicated “${src.name}”`);
    } catch {
      setSyncStatus('error');
      showToast('Could not duplicate trip');
    }
  }

  async function handleDeleteTrip(tripId) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const deleted = trips.find((t) => t.id === tripId);
    setSyncStatus('syncing');
    try {
      await deleteTripFromCloud(tripId, signedIn.uid);
      setSyncStatus('synced');
      setActiveTripId(null);
      showToast(`Deleted “${deleted?.name || 'trip'}”`);
    } catch {
      setSyncStatus('error');
      showToast('Only the trip owner can delete this trip');
    }
  }

  async function handleSaveExpense(expense) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const isEdit = expenseDrawer?.mode === 'edit';
    setSyncStatus('syncing');
    try {
      const existingTrip = cloudTrips.find((t) => t.id === activeTrip.id);
      if (!existingTrip) {
        const cloned = {
          ...activeTrip,
          expenses: isEdit
            ? activeTrip.expenses.map((e) => (e.id === expense.id ? expense : e))
            : [...activeTrip.expenses, expense],
        };
        const newId = await createTripInCloud(signedIn.uid, cloned);
        setActiveTripId(newId);
      } else {
        await saveExpenseInCloud(activeTrip.id, signedIn.uid, expense, isEdit);
      }
      setSyncStatus('synced');
      setExpenseDrawer(null);
      showToast(isEdit ? 'Expense updated' : 'Expense added');
    } catch {
      setSyncStatus('error');
      showToast('Could not save expense to cloud');
    }
  }

  async function handleDeleteExpense(expenseId) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const removed = activeTrip.expenses.find((e) => e.id === expenseId);
    if (!removed) return;

    setSyncStatus('syncing');
    try {
      await deleteExpenseInCloud(activeTrip.id, expenseId);
      setSyncStatus('synced');
      showToast(`Removed “${removed.title}”`, () => {
        saveExpenseInCloud(activeTrip.id, signedIn.uid, removed, false).catch(() => {
          showToast('Could not undo removal');
        });
      });
    } catch {
      setSyncStatus('error');
      showToast('Only the expense author or trip owner can delete this item');
    }
  }

  async function handleRecordSettlement(settlementInput) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const entry = { id: generateId('st'), ...settlementInput };

    setSyncStatus('syncing');
    try {
      const existingTrip = cloudTrips.find((t) => t.id === activeTrip.id);
      if (!existingTrip) {
        const newId = await createTripInCloud(signedIn.uid, {
          ...activeTrip,
          settlements: [...(activeTrip.settlements || []), entry],
        });
        setActiveTripId(newId);
      } else {
        await saveSettlementInCloud(activeTrip.id, signedIn.uid, entry);
      }
      setSyncStatus('synced');
      showToast('Settlement recorded', () => {
        deleteSettlementInCloud(activeTrip.id, entry.id).catch(() => {
          showToast('Could not undo settlement');
        });
      });
    } catch {
      setSyncStatus('error');
      showToast('Could not record settlement');
    }
  }

  async function handleDeleteSettlement(settlementId) {
    if (!activeTrip) return;
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const removed = (activeTrip.settlements || []).find((s) => s.id === settlementId);
    if (!removed) return;

    setSyncStatus('syncing');
    try {
      await deleteSettlementInCloud(activeTrip.id, settlementId);
      setSyncStatus('synced');
      showToast('Settlement removed', () => {
        saveSettlementInCloud(activeTrip.id, signedIn.uid, removed).catch(() => {
          showToast('Could not restore settlement');
        });
      });
    } catch {
      setSyncStatus('error');
      showToast('Only the author or trip owner can delete this settlement');
    }
  }

  async function handleImportTrips(incomingTrips, mode) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;

    setSyncStatus('syncing');
    try {
      if (mode === 'replace') {
        const owned = cloudTrips.filter((t) => t.ownerId === signedIn.uid);
        await Promise.all(owned.map((t) => deleteTripFromCloud(t.id, signedIn.uid)));
      }
      const createdIds = await batchCreateTripsInCloud(signedIn.uid, incomingTrips);
      setActiveTripId(createdIds[0] || null);
      setSyncStatus('synced');
      showToast(`Imported ${incomingTrips.length} trip${incomingTrips.length === 1 ? '' : 's'}`);
    } catch {
      setSyncStatus('error');
      showToast('Import failed — check your connection');
    }
  }

  async function handleResetDemo() {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const seedTrips = createSeedState().trips;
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
        onOpenJoinTrip={() => setShowJoinModal(true)}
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
              onOpenJoinTrip={() => setShowJoinModal(true)}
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
                onOpenShareModal={() => setShowShareModal(true)}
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
                  isCollaboratorOnly={isCollaboratorOnly}
                  onOpenShareModal={() => setShowShareModal(true)}
                  onLeaveTrip={handleLeaveTrip}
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

      {showJoinModal && (
        <JoinTripModal
          initialCode={initialJoinCode}
          onClose={() => setShowJoinModal(false)}
          onJoin={handleJoinTrip}
        />
      )}

      {showShareModal && activeTrip && (
        <ShareTripModal
          trip={activeTrip}
          user={user}
          onClose={() => setShowShareModal(false)}
          onToggleSharing={handleToggleSharing}
          onLeaveTrip={handleLeaveTrip}
          onSignIn={handleSignIn}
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
