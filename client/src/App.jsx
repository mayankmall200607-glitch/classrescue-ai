import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TimetablePage from './pages/TimetablePage.jsx';
import ResolverPage from './pages/ResolverPage.jsx';
import FacultyPage from './pages/FacultyPage.jsx';
import RoomsPage from './pages/RoomsPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { fetchState, loadCachedState, resetDemo } from './api.js';

export default function App() {
  const [state, setState] = useState(() => loadCachedState());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [autoStartDemo, setAutoStartDemo] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((curr) => (curr && curr.message === message ? null : curr));
    }, 3400);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await fetchState();
      setState(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not reach ClassRescue backend API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  const handleLaunchDemo = () => {
    setActiveTab('resolver');
    setAutoStartDemo(true);
  };

  const handleGlobalReset = async () => {
    setResetting(true);
    try {
      const res = await resetDemo();
      setState(res.state);
      showToast('Restored original sample timetable.', 'info');
    } catch (err) {
      showToast(err.message || 'Reset failed.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleGlobalSearchChange = (val) => {
    setGlobalSearch(val);
    if (val.trim() && activeTab !== 'timetable') {
      setActiveTab('timetable');
    }
  };

  if (loading && !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
          <p className="text-sm font-medium">Loading ClassRescue workspace...</p>
        </div>
      </div>
    );
  }

  if (!state && loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="cr-card max-w-md p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="text-lg font-bold text-slate-900">Backend Unavailable</h1>
          <p className="text-sm text-slate-600">{loadError}</p>
          <button onClick={refreshState} className="cr-btn-primary">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        notificationCount={state?.notifications?.length || 0}
        resolvedCount={state?.stats?.disruptionsResolved || 0}
        onLaunchDemo={handleLaunchDemo}
        geminiConfigured={Boolean(state?.aiStatus?.geminiConfigured)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopBar
          onOpenMobile={() => setMobileOpen(true)}
          searchQuery={globalSearch}
          onSearchChange={handleGlobalSearchChange}
          notificationCount={state?.notifications?.length || 0}
          onOpenNotifications={() => setActiveTab('notifications')}
          coordinatorName={state?.settings?.coordinator_name}
          department={state?.settings?.department}
          onReset={handleGlobalReset}
          isResetting={resetting}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {state?.demoMode && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  <strong>Interactive Demo Mode</strong> — Running locally in your browser with full AI disruption resolution, clash validation, and persistent storage (<code className="rounded bg-blue-100 px-1 py-0.5 text-[11px]">localStorage</code>).
                </span>
              </div>
              <button
                onClick={() => setActiveTab('settings')}
                className="font-semibold text-blue-700 underline hover:text-blue-900"
              >
                Connect Backend
              </button>
            </div>
          )}

          {loadError && !state?.demoMode && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <span>Showing cached data. API warning: {loadError}</span>
              <button onClick={refreshState} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardPage
              state={state}
              onNavigate={setActiveTab}
              onLaunchDemo={handleLaunchDemo}
            />
          )}
          {activeTab === 'timetable' && (
            <TimetablePage state={state} globalSearch={globalSearch} />
          )}
          {activeTab === 'resolver' && (
            <ResolverPage
              state={state}
              onStateChange={setState}
              autoStartDemo={autoStartDemo}
              onAutoStartConsumed={() => setAutoStartDemo(false)}
              onNotify={showToast}
            />
          )}
          {activeTab === 'faculty' && <FacultyPage state={state} />}
          {activeTab === 'rooms' && <RoomsPage state={state} />}
          {activeTab === 'notifications' && (
            <NotificationsPage state={state} onStateChange={setState} />
          )}
          {activeTab === 'settings' && (
            <SettingsPage state={state} onStateChange={setState} onNotify={showToast} />
          )}
        </main>
      </div>

      {/* Subtle Toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-fadeInUp">
          <div
            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white ring-rose-500'
                : toast.type === 'info'
                ? 'bg-navy-900 text-white ring-white/10'
                : 'bg-emerald-600 text-white ring-emerald-500'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

