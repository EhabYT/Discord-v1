export const API_HISTORY_STORAGE_KEY = 'eb.apiRequestHistory.v1';
export const MAX_API_HISTORY_ENTRIES = 20;

const MAX_MESSAGE_LEN = 220;
const MAX_PATH_LEN = 200;
const MAX_QUERY_KEYS = 8;
const MAX_REQUEST_ID_LEN = 64;

const historyListeners = new Set();

function getSessionStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
      return globalThis.sessionStorage;
    }
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function redactSensitiveText(raw) {
  return String(raw || '')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)?/g, '[jwt-redacted]')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeUrlDetails(rawUrl, baseURL = '') {
  const value = String(rawUrl || '').trim();
  if (!value) {
    return { path: '/', origin: '', queryKeys: [] };
  }
  try {
    const fallbackOrigin = baseURL && /^https?:\/\//i.test(baseURL)
      ? new URL(baseURL).origin
      : (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'http://localhost');
    const parsed = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value)
      ? new URL(value)
      : new URL(value, fallbackOrigin);

    const queryKeys = [];
    for (const key of parsed.searchParams.keys()) {
      const cleanKey = String(key || '').trim().slice(0, 40);
      if (cleanKey && !queryKeys.includes(cleanKey)) {
        queryKeys.push(cleanKey);
        if (queryKeys.length >= MAX_QUERY_KEYS) break;
      }
    }

    const origin = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value) && parsed.origin !== fallbackOrigin
      ? parsed.origin
      : '';

    return {
      path: (parsed.pathname || '/').slice(0, MAX_PATH_LEN),
      origin,
      queryKeys,
    };
  } catch {
    const withoutQuery = value.split('?')[0].split('#')[0];
    return {
      path: (withoutQuery || '/').slice(0, MAX_PATH_LEN),
      origin: '',
      queryKeys: [],
    };
  }
}

function normalizeEntry(raw = {}) {
  const urlInfo = sanitizeUrlDetails(raw.url ?? raw.path, raw.baseURL);
  const method = String(raw.method || 'GET').toUpperCase().slice(0, 12);
  const numericStatus = typeof raw.status === 'number' && Number.isFinite(raw.status)
    ? raw.status
    : null;
  const cached = Boolean(raw.cached);
  const outcome = raw.outcome === 'cache' || cached
    ? 'cache'
    : (raw.outcome === 'error' || (numericStatus !== null && numericStatus >= 400) || (numericStatus === null && (raw.errorMessage || raw.errorCode)))
      ? 'error'
      : 'success';

  const latencyMs = typeof raw.latencyMs === 'number' && Number.isFinite(raw.latencyMs) && raw.latencyMs >= 0
    ? Math.round(raw.latencyMs)
    : 0;

  const rawMsg = raw.errorMessage ? redactSensitiveText(raw.errorMessage).slice(0, MAX_MESSAGE_LEN) : '';
  const rawCode = raw.errorCode ? String(raw.errorCode).replace(/\s+/g, '_').slice(0, 64) : null;
  const requestId = raw.requestId ? String(raw.requestId).trim().slice(0, MAX_REQUEST_ID_LEN) : null;
  const queryKeys = Array.isArray(raw.queryKeys)
    ? raw.queryKeys.map((k) => String(k).slice(0, 40)).filter(Boolean).slice(0, MAX_QUERY_KEYS)
    : urlInfo.queryKeys;

  const entry = {
    id: typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 48)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: typeof raw.timestamp === 'string' && raw.timestamp
      ? raw.timestamp
      : new Date().toISOString(),
    method,
    path: urlInfo.path || '/',
    origin: urlInfo.origin || (typeof raw.origin === 'string' ? raw.origin.slice(0, 120) : ''),
    queryKeys,
    status: numericStatus,
    outcome,
    latencyMs,
    cached,
    retried: Boolean(raw.retried),
    source: raw.source === 'fetch' ? 'fetch' : 'axios',
    errorCode: rawCode,
    errorMessage: rawMsg || null,
    requestId,
  };

  return entry;
}

function readStoredHistory(storage = getSessionStorage()) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(API_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      storage.removeItem(API_HISTORY_STORAGE_KEY);
      return [];
    }
    return parsed
      .filter((item) => item && typeof item === 'object')
      .slice(0, MAX_API_HISTORY_ENTRIES)
      .map((item) => normalizeEntry(item));
  } catch {
    try { storage.removeItem(API_HISTORY_STORAGE_KEY); } catch { /* ignore */ }
    return [];
  }
}

function writeStoredHistory(entries, storage = getSessionStorage()) {
  if (!storage) return false;
  try {
    const bounded = Array.isArray(entries) ? entries.slice(0, MAX_API_HISTORY_ENTRIES) : [];
    storage.setItem(API_HISTORY_STORAGE_KEY, JSON.stringify(bounded));
    return true;
  } catch {
    return false;
  }
}

function emitHistoryUpdate(entries) {
  for (const listener of historyListeners) {
    try {
      listener(entries);
    } catch {
      /* ignore subscriber errors */
    }
  }
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('eb:api-history', { detail: { count: entries.length } }));
    } catch {
      /* ignore */
    }
  }
}

export function getApiRequestHistory() {
  return readStoredHistory();
}

export function recordApiRequest(entry) {
  const normalized = normalizeEntry(entry);
  const current = readStoredHistory();
  const next = [normalized, ...current].slice(0, MAX_API_HISTORY_ENTRIES);
  writeStoredHistory(next);
  emitHistoryUpdate(next);
  return normalized;
}

export function clearApiRequestHistory() {
  const storage = getSessionStorage();
  if (storage) {
    try {
      storage.removeItem(API_HISTORY_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  emitHistoryUpdate([]);
}

export function subscribeApiHistory(listener) {
  if (typeof listener !== 'function') return () => {};
  historyListeners.add(listener);

  const onStorage = (event) => {
    if (!event?.key || event.key === API_HISTORY_STORAGE_KEY) {
      listener(getApiRequestHistory());
    }
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    historyListeners.delete(listener);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function formatApiHistoryExport(entries = getApiRequestHistory()) {
  return JSON.stringify({
    exportedAt: new Date().toISOString(),
    limit: MAX_API_HISTORY_ENTRIES,
    count: Array.isArray(entries) ? entries.length : 0,
    requests: Array.isArray(entries) ? entries.slice(0, MAX_API_HISTORY_ENTRIES) : [],
  }, null, 2);
}
