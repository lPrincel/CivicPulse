import { useState } from 'react';
import { Loader2, Sun, Moon, Eye, EyeOff } from 'lucide-react';
import { ErrorBanner } from './Feedback';

const LIFECYCLE_STEPS = [
  {
    status: 'Open',
    dotClass: 'bg-amber-500',
    description:
      'Resident pins exact coordinates, attaches photo evidence, and checks for nearby duplicates.'
  },
  {
    status: 'In Progress',
    dotClass: 'bg-blue-500',
    description:
      'Dispatch reviews priority, upvotes, and assigns active field action with audit notes.'
  },
  {
    status: 'Resolved',
    dotClass: 'bg-emerald-500',
    description:
      'Status updates stream live to citizens with a timestamped resolution trail.'
  }
];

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
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState([]);

  const isLogin = mode === 'login';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setShowPassword(false);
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
  const inputClasses =
    'w-full h-10 px-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500';

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-neutral-50 dark:bg-neutral-950">
      {/* Left Context Panel */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between p-10 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-100/60 dark:bg-neutral-900/40 auth-dot-grid">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            CivicPulse
          </span>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
            >
              ← Back to home
            </button>
          )}
        </div>

        <div className="my-12 max-w-md">
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-snug">
            Coordinate civic fixes from report to resolution.
          </h2>

          <div className="bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-lg p-5 mt-6 space-y-4">
            {LIFECYCLE_STEPS.map((item, idx) => (
              <div
                key={item.status}
                className={
                  idx > 0
                    ? 'pt-4 border-t border-neutral-200/80 dark:border-neutral-800/80'
                    : ''
                }
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${item.dotClass}`}
                  />
                  <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {item.status}
                  </span>
                </div>
                <p className="mt-1.5 pl-4 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Public issue feed and live map remain accessible without an account.
        </p>
      </aside>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-between p-6 sm:p-10 bg-neutral-50 dark:bg-neutral-950">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 lg:hidden min-w-0">
            <span className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              CivicPulse
            </span>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
              >
                ← Back
              </button>
            )}
          </div>

          <div className="ml-auto flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="hidden sm:inline-block text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
              >
                Browse public issues
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <main className="w-full max-w-md mx-auto my-auto py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              {isLogin ? 'Sign in to CivicPulse' : 'Create a citizen account'}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Submit geotagged reports, upvote priorities, or access dispatch.
            </p>
          </div>

          <div className="grid grid-cols-2 p-0.5 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-1.5 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                isLogin
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border border-neutral-200/80 dark:border-neutral-700'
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
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border border-neutral-200/80 dark:border-neutral-700'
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-1.5">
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
                  className={inputClasses}
                />
              </div>
            )}

            <div className="space-y-1.5">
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
                className={inputClasses}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isLogin ? 1 : 8}
                  maxLength={128}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder={isLogin ? '••••••••' : 'Minimum 8 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClasses} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center justify-center w-10 text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 px-4 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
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
        </main>

        <div className="text-center text-xs text-neutral-500 dark:text-neutral-400">
          {isLogin ? (
            <>
              New resident?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-medium text-neutral-800 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white underline underline-offset-2 cursor-pointer"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-medium text-neutral-800 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white underline underline-offset-2 cursor-pointer"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
