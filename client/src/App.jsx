import { useState, useEffect, useCallback, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import Navbar from './components/Navbar';
import LandingPage from './components/LandingPage';
import CitizenPortal from './components/CitizenPortal';
import AdminDashboard from './components/AdminDashboard';
import ReportIssueModal from './components/ReportIssueModal';
import AuthPage from './components/AuthPage';
import ToastContainer from './components/Toast';
import { useAuth } from './hooks/useAuth';
import { useIssues } from './hooks/useIssues';
import { useIssueStream } from './hooks/useIssueStream';

export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [publicView, setPublicView] = useState('home'); // 'home' | 'issues' | 'map' | 'auth'
  const [prevPublicView, setPrevPublicView] = useState('home');
  const [portalViewMode, setPortalViewMode] = useState('feed'); // 'feed' | 'map'
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('civicpulse_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('civicpulse_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [isDark]);

  const addToast = useCallback((title, message = '', type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetFiltersRef = useRef(() => {});
  const handleSessionExpired = useCallback(() => {
    resetFiltersRef.current();
    setIsModalOpen(false);
    setSelectedIssueId(null);
    setPublicView('auth');
  }, []);

  const {
    user,
    token,
    isInitializing,
    authError,
    clearAuthError,
    login,
    register,
    logout,
    handleAuthFailure
  } = useAuth({ onSessionExpired: handleSessionExpired });

  // Load real public issues right after token verification finishes (including when logged out)
  const {
    issues,
    pagination,
    stats,
    filters,
    updateFilters,
    resetFilters,
    setPage,
    isLoading,
    error,
    refresh,
    streamVersion,
    createNewIssue,
    changeStatus,
    toggleEcho,
    removeIssue,
    applyStreamEvent
  } = useIssues({ user, enabled: !isInitializing });

  const streamState = useIssueStream({
    token,
    enabled: Boolean(user && token),
    onEvent: applyStreamEvent,
    onAuthError: () => {
      handleAuthFailure('Your session expired or was revoked. Please sign in again.');
    }
  });

  useEffect(() => {
    resetFiltersRef.current = resetFilters;
  }, [resetFilters]);

  const navigatePublic = useCallback(
    (nextView) => {
      if (nextView === 'auth') {
        setPrevPublicView((cur) => (publicView === 'auth' ? cur : publicView));
      } else if (nextView === 'map') {
        setPortalViewMode('map');
      } else if (nextView === 'issues') {
        setPortalViewMode('feed');
      }
      setPublicView(nextView);
    },
    [publicView]
  );

  const openAuthPrompt = useCallback(
    (reasonMessage = '') => {
      if (reasonMessage) {
        addToast('Sign in required', reasonMessage, 'info');
      }
      navigatePublic('auth');
    },
    [addToast, navigatePublic]
  );

  const handleBrandClick = () => {
    if (!user) {
      setSelectedIssueId(null);
      navigatePublic('home');
      return;
    }
    if (user.role === 'citizen') {
      setSelectedIssueId(null);
      setPortalViewMode('feed');
    }
  };

  const handleOpenIssueFromHome = (issueId) => {
    setPortalViewMode('feed');
    setSelectedIssueId(issueId);
    setPublicView('issues');
  };

  const handleLogin = async (creds) => {
    const loggedInUser = await login(creds);
    setPublicView('issues');
    setPortalViewMode('feed');
    setSelectedIssueId(null);
    resetFilters();
    addToast(
      `Signed in as ${loggedInUser.name}`,
      loggedInUser.role === 'admin' ? 'Dispatch queue ready' : '',
      'success'
    );
  };

  const handleRegister = async (payload) => {
    const registeredUser = await register(payload);
    setPublicView('issues');
    setPortalViewMode('feed');
    setSelectedIssueId(null);
    resetFilters();
    addToast(`Account created for ${registeredUser.name}`, '', 'success');
  };

  const handleLogout = () => {
    logout();
    resetFilters();
    setIsModalOpen(false);
    setSelectedIssueId(null);
    setPortalViewMode('feed');
    setPublicView('home');
    addToast('Signed out', '', 'info');
  };

  const handleOpenReportModal = () => {
    if (!user) {
      openAuthPrompt('Please sign in to report an issue.');
      return;
    }
    setIsModalOpen(true);
  };

  const handleCreateIssue = async (payload) => {
    const created = await createNewIssue(payload);
    const pendingMsg =
      created.triageStatus === 'PENDING'
        ? 'Classification queued.'
        : `${created.category} · ${created.urgency}`;
    addToast('Issue reported', pendingMsg, 'success');
  };

  const handleStatusChange = async (id, nextStatus, note) => {
    await changeStatus(id, nextStatus, note);
    addToast('Status updated', `Moved to ${nextStatus}`, 'success');
  };

  const handleUpvote = async (id, action = 'toggle') => {
    if (!user) {
      openAuthPrompt('Please sign in to upvote an issue.');
      return null;
    }
    try {
      const res = await toggleEcho(id, action);
      if (res.escalated) {
        addToast(
          'Priority escalated',
          `${res.data.urgency} (${res.data.upvotes} upvotes)`,
          'warning'
        );
      } else {
        addToast(res.hasUpvoted ? 'Upvoted' : 'Upvote removed', '', 'info');
      }
      return res;
    } catch (err) {
      addToast('Upvote failed', err.message || 'Could not update upvote.', 'error');
      throw err;
    }
  };

  const handleDeleteIssue = async (id) => {
    try {
      await removeIssue(id);
      addToast('Issue deleted', '', 'info');
    } catch (err) {
      addToast('Delete failed', err.message || 'Could not delete report.', 'error');
      throw err;
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
          <Loader2 className="w-4 h-4 animate-spin text-neutral-500" />
          <span>Verifying session…</span>
        </div>
      </div>
    );
  }

  if (!user && publicView === 'auth') {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
        <AuthPage
          onLogin={handleLogin}
          onRegister={handleRegister}
          onBack={() => {
            clearAuthError();
            setPublicView(prevPublicView === 'auth' ? 'home' : prevPublicView);
          }}
          externalError={authError}
          onClearExternalError={clearAuthError}
          isDark={isDark}
          onToggleDark={() => setIsDark((prev) => !prev)}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const showLanding = !user && publicView === 'home';

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      <Navbar
        user={user}
        activeView={publicView}
        onNavigate={navigatePublic}
        onBrandClick={handleBrandClick}
        streamState={streamState}
        onLogout={handleLogout}
        onSignIn={() => navigatePublic('auth')}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />

      {showLanding ? (
        <LandingPage
          issues={issues}
          totalCount={pagination.total ?? stats.total ?? 0}
          isLoading={isLoading}
          error={error}
          onRetry={refresh}
          onBrowseIssues={() => navigatePublic('issues')}
          onOpenMap={() => navigatePublic('map')}
          onReportIssue={handleOpenReportModal}
          onOpenIssue={handleOpenIssueFromHome}
          onSignIn={() => navigatePublic('auth')}
        />
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          {isAdmin ? (
            <AdminDashboard
              issues={issues}
              pagination={pagination}
              stats={stats}
              filters={filters}
              updateFilters={updateFilters}
              resetFilters={resetFilters}
              setPage={setPage}
              isLoading={isLoading}
              error={error}
              onRefresh={refresh}
              streamVersion={streamVersion}
              onStatusChange={handleStatusChange}
              onDeleteIssue={handleDeleteIssue}
            />
          ) : (
            <CitizenPortal
              issues={issues}
              pagination={pagination}
              stats={stats}
              filters={filters}
              updateFilters={updateFilters}
              resetFilters={resetFilters}
              setPage={setPage}
              isLoading={isLoading}
              error={error}
              onRefresh={refresh}
              streamVersion={streamVersion}
              viewMode={portalViewMode}
              onViewModeChange={(mode) => {
                setPortalViewMode(mode);
                if (!user) {
                  setPublicView(mode === 'map' ? 'map' : 'issues');
                }
              }}
              selectedIssueId={selectedIssueId}
              onSelectIssueId={setSelectedIssueId}
              onOpenReportModal={handleOpenReportModal}
              onRequireAuth={openAuthPrompt}
              onUpvote={(id) => handleUpvote(id, 'toggle')}
              onDeleteIssue={handleDeleteIssue}
              user={user}
            />
          )}
        </main>
      )}

      {isModalOpen && user && (
        <ReportIssueModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleCreateIssue}
          currentUserName={user.name}
          onEchoExisting={(issueId) => handleUpvote(issueId, 'add')}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
