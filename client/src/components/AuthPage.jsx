import { useState } from 'react';
import { Loader2, Sun, Moon } from 'lucide-react';
import { ErrorBanner } from './Feedback';

export default function AuthPage({
  onLogin,
  onRegister,
  onBack,
  externalError = '',
  onClearExternalError,
  isDark,
  onToggleDark
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState([]);

  const isLogin = mode === 'login';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setErrorDetails([]);
    if (onClearExternalError) onClearExternalError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setErrorDetails([]);
    if (onClearExternalError) onClearExternalError();

    if (!isLogin && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        await onLogin({ email: email.trim(), password });
      } else {
        await onRegister({ name: name.trim(), email: email.trim(), password });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
      setErrorDetails(Array.isArray(err.details) ? err.details : []);
    } finally {
      setIsLoading(false);
    }
  };

  const activeError = error || externalError;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex flex-col">
      <div className="flex items-center justify-between px-4 sm:px-6 pt-4">
        <div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
            >
              ← Back to public issues
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-16">
        <div className="w-full max-w-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-5">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              CivicPulse
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Report and track local civic issues
            </p>
          </div>

          <div className="grid grid-cols-2 p-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                isLogin
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border border-neutral-200/80 dark:border-neutral-700'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                !isLogin
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border border-neutral-200/80 dark:border-neutral-700'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Sign up
            </button>
          </div>

          {activeError && (
            <ErrorBanner
              title={isLogin ? 'Sign-in failed' : 'Registration failed'}
              message={activeError}
              details={errorDetails}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {!isLogin && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={isLogin ? 1 : 8}
                maxLength={128}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder={isLogin ? '••••••••' : 'Minimum 8 characters'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2 px-4 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-1"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isLogin ? 'Log in' : 'Create account'}</span>
            </button>
          </form>

          {!isLogin && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Sign-up creates a citizen account. Staff accounts are provisioned by administrators.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
