import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error';
  action?: { label: string; onClick: () => void };
}

type Notify = (message: string, opts?: { tone?: Toast['tone']; action?: Toast['action'] }) => void;

const ToastCtx = createContext<Notify>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback<Notify>(
    (message, opts) => {
      const id = ++seq.current;
      setToasts((t) => [...t.slice(-2), { id, message, tone: opts?.tone ?? 'success', action: opts?.action }]);
      setTimeout(() => dismiss(id), opts?.action ? 6000 : 3200);
    },
    [dismiss],
  );
  return (
    <ToastCtx.Provider value={notify}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-sm animate-pop items-center gap-3 rounded-2xl bg-ink-900 px-4 py-3 text-sm text-white shadow-lift dark:bg-ink-100 dark:text-ink-900"
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-400 dark:text-brand-600" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400 dark:text-red-600" />
            )}
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <button
                className="rounded-lg px-2 py-1 font-semibold text-brand-300 hover:bg-white/10 dark:text-brand-700 dark:hover:bg-black/5"
                onClick={() => {
                  t.action!.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
