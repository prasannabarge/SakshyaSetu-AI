import React, { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { ToastContext, type ToastItem } from '../../hooks/useToast';

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'flex items-start gap-3 rounded-xl border bg-surface p-4 shadow-elevated text-[14px]',
                toast.tone === 'success' && 'border-status-verified-border',
                toast.tone === 'error' && 'border-status-danger-border',
                toast.tone === 'info' && 'border-border-strong'
              )}
            >
              {toast.tone === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-verified" />
              )}
              {toast.tone === 'error' && (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-danger" />
              )}
              {toast.tone === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
              <div className="flex-1">
                <p className="font-semibold text-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[13px] text-ink-muted">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
