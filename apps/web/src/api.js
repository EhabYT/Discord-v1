import { getAuthToken, clearAuthToken, resolveApiBaseUrl } from './services/api.js';
import { recordApiRequest } from './services/apiLogger.js';

const BASE = resolveApiBaseUrl();
const TIMEOUT_MS = 18000;

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function messageFromBody(status, text) {
  const t = String(text || '');
  if (
    status === 530 ||
    status === 1033 ||
    /1033|unable to resolve it|Cloudflare Tunnel error|error code 1033/i.test(t)
  ) {
    return 'Tunnel down (Error 1033). Reload in a few seconds for a new public URL.';
  }
  // Prefer the backend's own message. Error JSON bodies carry deliberate,
  // sanitized operator guidance (role hierarchy, rate limits with codes,
  // maintenance text, validation failures) — masking them behind a generic
  // "Permission denied." cost operators every actionable detail. The generic
  // labels below are only a fallback for empty or non-JSON bodies
  // (proxies, HTML error pages).
  try {
    const j = JSON.parse(t);
    const msg = (j && typeof j.error === 'string' && j.error)
      || (j && typeof j.message === 'string' && j.message)
      || '';
    if (msg.trim()) return msg.replace(/\s+/g, ' ').trim().slice(0, 300);
  } catch { /* html or empty → fall through to the generic labels */ }
  if (status === 429) return 'Too many requests — wait a moment.';
  if (status === 401) return 'Not authenticated.';
  if (status === 403) return 'Permission denied.';
  if (status === 404) return 'Not found.';
  if (status >= 500) return `Server error (${status}).`;
  if (t.trim().startsWith('<')) return `Request failed (HTTP ${status}).`;
  const clipped = t.replace(/\s+/g, ' ').trim().slice(0, 180);
  return clipped || `Request failed (HTTP ${status}).`;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function apiFetch(path, options = {}, attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), options.timeout || TIMEOUT_MS);
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...options.headers,
  };
  const token = getAuthToken();
  if (token && !headers.Authorization && !headers.authorization && !String(path || '').startsWith('//')) {
    headers.Authorization = `Bearer ${token}`;
  }
  const isFormData = options.body instanceof FormData;
  if (options.body != null && !isFormData && method !== 'GET' && method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
  }

  const startedAt = nowMs();
  let recorded = false;

  try {
    const res = await fetch(`${BASE}${path}`, {
      credentials: 'include',
      ...options,
      method,
      headers,
      body: options.body != null ? (isFormData ? options.body : JSON.stringify(options.body)) : undefined,
      signal: options.signal || ctrl.signal,
    });
    const text = await res.text();
    const latencyMs = Math.max(0, Math.round(nowMs() - startedAt));
    const requestId = res.headers?.get?.('x-request-id') || res.headers?.get?.('x-correlation-id') || null;

    if (!res.ok) {
      // Expired/invalidated sessions surface as 401 on any call. Notify the
      // app shell so it can refresh auth state (and route-guard to /login).
      if (res.status === 401) {
        clearAuthToken();
        try { window.dispatchEvent(new CustomEvent('eb:unauthorized')); } catch { /* ignore */ }
      }
      const retryable = res.status === 502 || res.status === 503 || res.status === 530 || res.status === 1033;
      if (retryable && attempt < 1) {
        await sleep(700);
        return apiFetch(path, options, attempt + 1);
      }
      const friendly = messageFromBody(res.status, text);
      let errorCode = null;
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && typeof parsedErr.code === 'string') errorCode = parsedErr.code;
      } catch { /* ignore */ }
      recorded = true;
      recordApiRequest({
        method,
        url: path,
        baseURL: BASE,
        status: res.status,
        outcome: 'error',
        latencyMs,
        cached: false,
        retried: attempt > 0,
        source: 'fetch',
        errorCode,
        errorMessage: friendly,
        requestId,
      });
      throw new Error(friendly);
    }

    let payload = {};
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        recorded = true;
        recordApiRequest({
          method,
          url: path,
          baseURL: BASE,
          status: res.status,
          outcome: 'error',
          latencyMs,
          cached: false,
          retried: attempt > 0,
          source: 'fetch',
          errorCode: 'INVALID_JSON',
          errorMessage: 'Server returned a non-JSON response',
          requestId,
        });
        throw new Error('Server returned a non-JSON response');
      }
    }

    recorded = true;
    recordApiRequest({
      method,
      url: path,
      baseURL: BASE,
      status: res.status,
      outcome: 'success',
      latencyMs,
      cached: false,
      retried: attempt > 0,
      source: 'fetch',
      requestId,
    });
    return payload;
  } catch (err) {
    const latencyMs = Math.max(0, Math.round(nowMs() - startedAt));
    if (err && err.name === 'AbortError') {
      if (!recorded) {
        recordApiRequest({
          method,
          url: path,
          baseURL: BASE,
          status: null,
          outcome: 'error',
          latencyMs,
          cached: false,
          retried: attempt > 0,
          source: 'fetch',
          errorCode: 'TIMEOUT',
          errorMessage: 'Request timed out',
        });
      }
      throw new Error('Request timed out');
    }
    const msg = err?.message || '';
    const network = /Failed to fetch|NetworkError|Load failed|network/i.test(msg);
    if (network && attempt < 1) {
      await sleep(700);
      return apiFetch(path, options, attempt + 1);
    }
    if (network) {
      const friendly = 'Network error — check the dashboard URL and try again';
      if (!recorded) {
        recordApiRequest({
          method,
          url: path,
          baseURL: BASE,
          status: null,
          outcome: 'error',
          latencyMs,
          cached: false,
          retried: attempt > 0,
          source: 'fetch',
          errorCode: 'NETWORK_ERROR',
          errorMessage: friendly,
        });
      }
      throw new Error(friendly);
    }
    if (!recorded) {
      recordApiRequest({
        method,
        url: path,
        baseURL: BASE,
        status: null,
        outcome: 'error',
        latencyMs,
        cached: false,
        retried: attempt > 0,
        source: 'fetch',
        errorMessage: msg || 'Request failed',
      });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: (path) => apiFetch(path),
  post: (path, body) => apiFetch(path, { method: 'POST', body }),
  put: (path, body) => apiFetch(path, { method: 'PUT', body }),
  patch: (path, body) => apiFetch(path, { method: 'PATCH', body }),
  delete: (path) => apiFetch(path, { method: 'DELETE' }),
  upload: (path, formData) => apiFetch(path, { method: 'POST', body: formData, timeout: 30000 }),
};

export default api;
