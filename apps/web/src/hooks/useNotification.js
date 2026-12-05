import { useCallback, useContext, useMemo } from 'react';
import { ToastContext } from '../components/Toast.jsx';
import { extractErrorMessage } from '../services/api.js';

function dispatchNotificationEvent(message, type = 'info', duration) {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return null;
  try {
    window.dispatchEvent(new CustomEvent('eb:notify', {
      detail: { message, type, duration },
    }));
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * React hook providing toast notification helpers (`notify`, `success`,
 * `error`, `warning`, `info`, `dismiss`, and `notifyError`) backed by
 * ToastProvider, with a safe event fallback if invoked outside a provider.
 */
export function useNotification() {
  const ctx = useContext(ToastContext);

  const notify = useCallback((message, options = {}) => {
    const text = String(message || '').trim();
    if (!text) return null;
    const type = options?.type || 'info';
    const duration = options?.duration;
    if (ctx?.notify) return ctx.notify(text, { type, duration });
    if (ctx && typeof ctx[type] === 'function') return ctx[type](text, duration);
    return dispatchNotificationEvent(text, type, duration);
  }, [ctx]);

  const success = useCallback((message, duration) => notify(message, { type: 'success', duration }), [notify]);
  const error = useCallback((message, duration) => notify(message, { type: 'error', duration: duration ?? 5000 }), [notify]);
  const warning = useCallback((message, duration) => notify(message, { type: 'warning', duration }), [notify]);
  const info = useCallback((message, duration) => notify(message, { type: 'info', duration }), [notify]);

  const dismiss = useCallback((id) => {
    if (ctx?.dismiss && id != null) ctx.dismiss(id);
  }, [ctx]);

  const notifyError = useCallback((err, fallbackMessage = 'Request failed') => {
    const extracted = err?.friendlyMessage || extractErrorMessage(err) || fallbackMessage;
    return error(extracted);
  }, [error]);

  return useMemo(() => ({
    notify,
    success,
    error,
    warning,
    info,
    dismiss,
    notifyError,
  }), [notify, success, error, warning, info, dismiss, notifyError]);
}

export default useNotification;
