import { Sun, Moon } from 'lucide-react';

const STREAM_INDICATOR = {
  connected: { label: 'Live', dot: 'bg-emerald-500' },
  connecting: { label: 'Connecting', dot: 'bg-amber-500' },
  reconnecting: { label: 'Reconnecting', dot: 'bg-amber-500' },
  disconnected: { label: 'Offline', dot: 'bg-red-500' },
  idle: { label: 'Idle', dot: 'bg-neutral-400' }
};

export default function Navbar({
  user,
  activeView = 'home',
  onNavigate,
  onBrandClick,
  streamState = 'idle',
  onLogout,
  onSignIn,
  isDark = false,
  onToggleDark
}) {
  const isAdmin = user?.role === 'admin';
  const streamMeta = STREAM_INDICATOR[streamState] || STREAM_INDICATOR.idle;

  const publicLinks = [
    { key: 'home', label: 'Home' },
    { key: 'issues', label: 'Issues' },
    { key: 'map', label: 'Map' }
  ];

  return (
    <header className="sticky top-0 z-40 h-14 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
      <div
        className={`${isAdmin ? 'max-w-7xl' : 'max-w-5xl'} mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-5 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBrandClick}
              className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 rounded-md cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600"
            >
              CivicPulse
            </button>
            {user && (
              <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700">
                {isAdmin ? 'Admin' : 'Citizen'}
              </span>
            )}
          </div>

          {!user && onNavigate && (
            <nav aria-label="Primary" className="flex items-center gap-1">
              {publicLinks.map((link) => {
                const isActive = activeView === link.key;
                return (
                  <button
                    key={link.key}
                    type="button"
                    onClick={() => onNavigate(link.key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600 ${
                      isActive
                        ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                        : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {user && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400"
              title={`Event stream: ${streamMeta.label}`}
            >
              <span className={`w-2 h-2 rounded-full ${streamMeta.dot}`} />
              {streamMeta.label}
            </span>
          )}

          {user && (
            <span className="hidden md:inline text-xs text-neutral-600 dark:text-neutral-300 truncate max-w-[180px]">
              {user.name}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
            >
              Log out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
