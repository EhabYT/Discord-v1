import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { registerApiErrorNotifier } from '../services/api.js';

export const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

let _id = 0;

const VARIANTS = {
  success: { icon: CheckCircle, border: 'border-emerald-500/35 dark:border-emerald-300/25', icon_cls: 'text-emerald-600 dark:text-emerald-300', bar: 'from-emerald-500 to-teal-500 dark:from-emerald-300 dark:to-teal-300' },
  error:   { icon: XCircle,     border: 'border-red-500/35 dark:border-red-300/25',      icon_cls: 'text-red-600 dark:text-red-300',     bar: 'from-red-500 to-rose-500 dark:from-red-300 dark:to-rose-300' },
  warning: { icon: AlertTriangle,border: 'border-amber-500/35 dark:border-amber-300/25',  icon_cls: 'text-amber-600 dark:text-amber-200',    bar: 'from-amber-500 to-yellow-500 dark:from-amber-200 dark:to-yellow-300' },
  info:    { icon: Info,         border: 'border-cyan-500/35 dark:border-cyan-300/25',    icon_cls: 'text-cyan-700 dark:text-cyan-200',    bar: 'from-cyan-500 to-indigo-500 dark:from-cyan-200 dark:to-indigo-300' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts(p => p.map(t => t.id === id ? { ...t, out: true } : t));
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 260);
  }, []);

  const push = useCallback((message, type = 'info', duration = 3800) => {
    const id = ++_id;
    // Cap the stack so rapid errors (e.g. polling failures) can't cover the
    // screen: keep the newest 4, drop the oldest first.
    setToasts(p => [...p.slice(-3), { id, message, type, out: false }]);
    setTimeout(() => dismiss(id), duration);
    return id;
  }, [dismiss]);

  const toast = useMemo(() => ({
    notify:  (msg, opts = {}) => push(msg, opts.type || 'info', opts.duration),
    success: (msg, dur) => push(msg, 'success', dur),
    error:   (msg, dur) => push(msg, 'error',   dur ?? 5000),
    warning: (msg, dur) => push(msg, 'warning', dur),
    info:    (msg, dur) => push(msg, 'info',    dur),
    dismiss,
  }), [push, dismiss]);

  useEffect(() => {
    const unregister = registerApiErrorNotifier((message) => {
      toast.error(message);
    });
    const onExternalNotify = (event) => {
      const detail = event?.detail;
      if (detail?.message) {
        toast.notify(detail.message, { type: detail.type || 'info', duration: detail.duration });
      }
    };
    window.addEventListener('eb:notify', onExternalNotify);
    return () => {
      unregister();
      window.removeEventListener('eb:notify', onExternalNotify);
    };
  }, [toast]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed bottom-24 md:bottom-6 inset-x-4 sm:inset-x-auto sm:end-6 z-[9999] flex flex-col gap-2 items-stretch sm:items-end pointer-events-none"
        style={{ maxWidth: 400 }}
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map(t => {
          const v = VARIANTS[t.type] || VARIANTS.info;
          const Icon = v.icon;
          const isError = t.type === 'error';
          return (
            <div
              key={t.id}
              role={isError ? 'alert' : 'status'}
              className={`relative pointer-events-auto w-full flex items-start gap-3 ps-3 pe-2.5 py-3 rounded-2xl border backdrop-blur-2xl shadow-2xl
                bg-white/95 dark:bg-gradient-to-b dark:from-[#131C2A]/95 dark:to-[#0A0F17]/95 ${v.border}
                ${t.out ? 'animate-toast-out' : 'animate-toast-in'}`}
            >
              <span className={`w-8 h-8 rounded-xl flex items-center justify-center bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 flex-shrink-0 ${v.icon_cls}`} aria-hidden="true">
                <Icon size={15} />
              </span>
              <p className="text-[13px] text-slate-800 dark:text-zinc-100 flex-1 leading-snug pt-1">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.07] transition-colors flex-shrink-0"
              >
                <X size={13} />
              </button>
              <span className={`absolute bottom-0 inset-x-3 h-px bg-gradient-to-r opacity-40 dark:opacity-30 ${v.bar}`} aria-hidden="true" />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
