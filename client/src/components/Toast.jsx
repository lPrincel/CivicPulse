import { X } from 'lucide-react';

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const styleClass = isError
          ? 'bg-red-50 text-red-900 border border-red-200 dark:bg-red-950 dark:text-red-100 dark:border-red-900'
          : 'bg-neutral-900 text-white border border-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-200';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-md px-3.5 py-2.5 text-sm shadow-sm ${styleClass}`}
          >
            <div className="min-w-0">
              <p className="font-medium leading-snug">{toast.title}</p>
              {toast.message && (
                <p className="text-xs opacity-80 mt-0.5 leading-snug">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 shrink-0 mt-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
