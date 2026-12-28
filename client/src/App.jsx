import { useState, useEffect, useCallback, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import Navbar from './components/Navbar';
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
  const [isAuthViewOpen, setIsAuthViewOpen] = useState(false);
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
    setIsAuthViewOpen(true);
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

  // Public browse-first: load issues as soon as initial token check finishes (even when logged out)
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

  const openAuthPrompt = useCallback(
    (reasonMessage = '') => {
      if (reasonMessage) {
        addToast('Sign in required', reasonMessage, 'info');
      }
      setIsAuthViewOpen(true);
    },
    [addToast]
  );

  const handleLogin = async (creds) => {
    const loggedInUser = await login(creds);
    setIsAuthViewOpen(false);
    resetFilters();
    addToast(
      `Signed in as ${loggedInUser.name}`,
      loggedInUser.role === 'admin' ? 'Dispatch queue ready' : '',
      'success'
    );
  };

  const handleRegister = async (payload) => {
    const registeredUser = await register(payload);
    setIsAuthViewOpen(false);
    resetFilters();
    addToast(`Account created for ${registeredUser.name}`, '', 'success');
  };

  const handleLogout = () => {
    logout();
    resetFilters();
    setIsModalOpen(false);
    setIsAuthViewOpen(false);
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

  if (!user && isAuthViewOpen) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
        <AuthPage
          onLogin={handleLogin}
          onRegister={handleRegister}
          onBack={() => {
            clearAuthError();
            setIsAuthViewOpen(false);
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

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100">
      <Navbar
        user={user}
        streamState={streamState}
        onLogout={handleLogout}
        onSignIn={() => setIsAuthViewOpen(true)}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />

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
            onOpenReportModal={handleOpenReportModal}
            onRequireAuth={openAuthPrompt}
            onUpvote={(id) => handleUpvote(id, 'toggle')}
            onDeleteIssue={handleDeleteIssue}
            user={user}
          />
        )}
      </main>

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
