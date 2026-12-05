import axios from 'axios';
import {
  recordApiRequest,
  getApiRequestHistory,
  clearApiRequestHistory,
  subscribeApiHistory,
  formatApiHistoryExport,
} from './apiLogger.js';

export {
  getApiRequestHistory,
  clearApiRequestHistory,
  subscribeApiHistory,
  formatApiHistoryExport,
};

const DEFAULT_TIMEOUT_MS = 18000;
const RETRYABLE_STATUSES = new Set([502, 503, 530, 1033]);
const CACHE_PREFIX = 'eb.apiCache.v1:';
const DEFAULT_CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRY_BYTES = 128 * 1024;
const SENSITIVE_CACHE_PATH_RE = /^\/api\/(?:auth|account|me|dev)(?:\/|$)/i;

let memoryAuthToken = null;
let externalTokenGetter = null;
let apiErrorNotifier = null;

export function registerApiErrorNotifier(notifier) {
  apiErrorNotifier = typeof notifier === 'function' ? notifier : null;
  return () => {
    if (apiErrorNotifier === notifier) apiErrorNotifier = null;
  };
}

function notifyApiError(friendlyMessage, error, config, options = {}) {
  if (!friendlyMessage) return;
  if (error?._apiNotified) return;
  if (config?.silent === true || config?.notifyError === false || options?.notifyOnError === false) {
    return;
  }
  if (error && typeof error === 'object') {
    error._apiNotified = true;
  }
  if (typeof apiErrorNotifier === 'function') {
    try {
      apiErrorNotifier(friendlyMessage, error);
    } catch {
      /* ignore notification handler errors */
    }
  }
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('eb:api-error', {
        detail: {
          message: friendlyMessage,
          status: error?.response?.status ?? error?.status ?? null,
          code: error?.response?.data?.code ?? error?.code ?? null,
        },
      }));
    } catch {
      /* ignore */
    }
  }
}

function readEnvDebugFlag() {
  try {
    const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : null;
    return String(env?.VITE_API_DEBUG || '').toLowerCase() === 'true';
  } catch {
    return false;
  }
}

let apiDebugLogging = readEnvDebugFlag();

export function setApiDebugLogging(enabled) {
  apiDebugLogging = Boolean(enabled);
  return apiDebugLogging;
}

export function isApiDebugLoggingEnabled() {
  return apiDebugLogging;
}

function readEnvBaseUrl() {
  try {
    const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : null;
    return env?.VITE_API_BASE_URL || env?.VITE_API_URL || '';
  } catch {
    return '';
  }
}

export function resolveApiBaseUrl(rawBase = readEnvBaseUrl()) {
  const candidate = String(rawBase || '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) {
      return '';
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function normalizeToken(raw) {
  if (typeof raw !== 'string') return null;
  const stripped = raw.replace(/^Bearer\s+/i, '').trim();
  return stripped || null;
}

/**
 * Store the active session/JWT token strictly in JS memory (never persisted to
 * browser web storage) so it clears automatically on tab close or reload.
 */
export function setAuthToken(token) {
  memoryAuthToken = normalizeToken(token);
  return memoryAuthToken;
}

export function clearAuthToken() {
  memoryAuthToken = null;
  clearApiCache();
}

export function getAuthToken() {
  if (typeof externalTokenGetter === 'function') {
    const dynamicToken = normalizeToken(externalTokenGetter());
    if (dynamicToken) return dynamicToken;
  }
  return memoryAuthToken;
}

/**
 * Register a reactive selector from React/app state (e.g. AuthContext) to
 * supply the current session/JWT token on outgoing requests.
 */
export function registerTokenGetter(getter) {
  externalTokenGetter = typeof getter === 'function' ? getter : null;
  return () => {
    if (externalTokenGetter === getter) externalTokenGetter = null;
  };
}

function currentBrowserOrigin() {
  try {
    return typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  } catch {
    return '';
  }
}

function isAllowedTokenTarget(config, configuredBaseUrl) {
  const rawUrl = String(config?.url || '').trim();
  if (!rawUrl) return true;
  // Reject protocol-relative URLs (//evil.example) even though they start with '/'.
  if (rawUrl.startsWith('//')) return false;

  const baseOrigin = resolveApiBaseUrl(config?.baseURL || configuredBaseUrl) || currentBrowserOrigin();
  if (rawUrl.startsWith('/') || !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawUrl)) {
    return true;
  }
  if (!baseOrigin) return false;
  try {
    return new URL(rawUrl).origin === new URL(baseOrigin).origin;
  } catch {
    return false;
  }
}

function setHeader(headers, name, value) {
  if (!headers) return;
  if (typeof headers.set === 'function') {
    headers.set(name, value);
    return;
  }
  headers[name] = value;
}

function getHeader(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') {
    return headers.get(name);
  }
  const target = name.toLowerCase();
  const key = Object.keys(headers).find((k) => k.toLowerCase() === target);
  return key ? headers[key] : undefined;
}

function deleteHeader(headers, name) {
  if (!headers) return;
  if (typeof headers.delete === 'function') {
    headers.delete(name);
    return;
  }
  const target = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === target) delete headers[key];
  }
}

export function extractErrorMessage(error) {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const text = typeof data === 'string'
    ? data
    : (data && typeof data === 'object' ? JSON.stringify(data) : String(error?.message || ''));

  if (
    status === 530 ||
    status === 1033 ||
    /1033|unable to resolve it|Cloudflare Tunnel error|error code 1033/i.test(text)
  ) {
    return 'Tunnel down (Error 1033). Reload in a few seconds for a new public URL.';
  }

  if (data && typeof data === 'object') {
    const msg = (typeof data.error === 'string' && data.error)
      || (typeof data.message === 'string' && data.message)
      || '';
    if (msg.trim()) return msg.replace(/\s+/g, ' ').trim().slice(0, 300);
  }

  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      const msg = (parsed && typeof parsed.error === 'string' && parsed.error)
        || (parsed && typeof parsed.message === 'string' && parsed.message)
        || '';
      if (msg.trim()) return msg.replace(/\s+/g, ' ').trim().slice(0, 300);
    } catch {
      /* non-JSON text body */
    }
  }

  if (error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '')) {
    return 'Request timed out';
  }
  if (!error?.response && /Network Error|Failed to fetch|ECONNREFUSED|ENOTFOUND/i.test(error?.message || '')) {
    return 'Network error — check the dashboard URL and try again';
  }
  if (status === 429) return 'Too many requests — wait a moment.';
  if (status === 401) return 'Not authenticated.';
  if (status === 403) return 'Permission denied.';
  if (status === 404) return 'Not found.';
  if (status >= 500) return `Server error (${status}).`;
  if (typeof data === 'string' && data.trim().startsWith('<')) {
    return `Request failed (HTTP ${status}).`;
  }
  if (status) return `Request failed (HTTP ${status}).`;
  return error?.message || 'Request failed';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function shouldLogApiCall(config, clientDebug) {
  if (typeof config?.debug === 'boolean') return config.debug;
  if (typeof clientDebug === 'boolean') return clientDebug;
  return apiDebugLogging;
}

function emitApiLog(logger, level, phase, metrics) {
  const target = logger || (typeof console !== 'undefined' ? console : null);
  const logFn = target?.[level] || target?.log;
  if (typeof logFn !== 'function') return;
  try {
    const label = metrics.status != null
      ? `[API] ${phase} ${metrics.method} ${metrics.path} -> ${metrics.status} (${metrics.latencyMs ?? 0}ms)`
      : `[API] ${phase} ${metrics.method} ${metrics.path}`;
    logFn.call(target, label, metrics);
  } catch {
    /* ignore console logging failures */
  }
}

export function createApiClient(options = {}) {
  const baseURL = resolveApiBaseUrl(options.baseURL);
  const tokenProvider = typeof options.getToken === 'function' ? options.getToken : getAuthToken;
  const clearOnUnauthorized = options.clearOnUnauthorized !== false;
  const clientDebug = typeof options.debug === 'boolean' ? options.debug : undefined;
  const logger = options.logger || null;

  const client = axios.create({
    baseURL,
    timeout: options.timeout || DEFAULT_TIMEOUT_MS,
    withCredentials: true,
    ...(options.adapter ? { adapter: options.adapter } : {}),
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers || {}),
    },
  });

  client.interceptors.request.use(
    (config) => {
      config.headers = config.headers || {};
      config._requestStartedAt = nowMs();

      if (!getHeader(config.headers, 'X-Requested-With')) {
        setHeader(config.headers, 'X-Requested-With', 'XMLHttpRequest');
      }

      if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
        deleteHeader(config.headers, 'Content-Type');
      } else if (
        config.data != null &&
        !getHeader(config.headers, 'Content-Type') &&
        !['GET', 'HEAD'].includes(String(config.method || 'GET').toUpperCase())
      ) {
        setHeader(config.headers, 'Content-Type', 'application/json');
      }

      const token = normalizeToken(tokenProvider?.());
      if (token && !getHeader(config.headers, 'Authorization') && isAllowedTokenTarget(config, baseURL)) {
        setHeader(config.headers, 'Authorization', `Bearer ${token}`);
      }

      if (shouldLogApiCall(config, clientDebug)) {
        emitApiLog(logger, 'debug', 'request', {
          method: String(config.method || 'GET').toUpperCase(),
          path: extractUrlPathname(config.url),
          status: null,
          latencyMs: null,
        });
      }

      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => {
      const config = response?.config;
      const latencyMs = config?._requestStartedAt != null
        ? Math.max(0, Math.round(nowMs() - config._requestStartedAt))
        : 0;
      const method = String(config?.method || 'GET').toUpperCase();
      const path = extractUrlPathname(config?.url);
      const status = response?.status ?? null;

      if (config?.recordHistory !== false) {
        recordApiRequest({
          method,
          url: config?.url,
          baseURL: config?.baseURL || baseURL,
          status,
          outcome: 'success',
          latencyMs,
          cached: false,
          retried: Boolean(config?._retried),
          source: 'axios',
          requestId: getHeader(response?.headers, 'x-request-id') || getHeader(response?.headers, 'x-correlation-id') || null,
        });
      }

      if (shouldLogApiCall(config, clientDebug)) {
        emitApiLog(logger, 'info', 'response', {
          method,
          path,
          status,
          latencyMs,
        });
      }
      return response;
    },
    async (error) => {
      const config = error?.config;
      const status = error?.response?.status;

      if (status === 401) {
        if (clearOnUnauthorized) clearAuthToken();
        if (typeof options.onUnauthorized === 'function') {
          try { options.onUnauthorized(error); } catch { /* ignore */ }
        }
        if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
          try { window.dispatchEvent(new CustomEvent('eb:unauthorized')); } catch { /* ignore */ }
        }
      }

      const isTransientStatus = RETRYABLE_STATUSES.has(status);
      const isTransientNetwork = !error?.response && /Network Error|Failed to fetch|ECONNRESET/i.test(error?.message || '');
      if (config && config.retry !== false && !config._retried && (isTransientStatus || isTransientNetwork)) {
        config._retried = true;
        await sleep(700);
        return client.request(config);
      }

      const latencyMs = config?._requestStartedAt != null
        ? Math.max(0, Math.round(nowMs() - config._requestStartedAt))
        : 0;
      const method = String(config?.method || 'GET').toUpperCase();
      const path = extractUrlPathname(config?.url);
      const errorCode = error?.response?.data?.code || error?.code || null;

      if (shouldLogApiCall(config, clientDebug)) {
        emitApiLog(logger, 'warn', 'error', {
          method,
          path,
          status: status ?? null,
          latencyMs,
          code: errorCode,
        });
      }

      const friendly = extractErrorMessage(error);
      if (config?.recordHistory !== false) {
        recordApiRequest({
          method,
          url: config?.url,
          baseURL: config?.baseURL || baseURL,
          status: status ?? null,
          outcome: 'error',
          latencyMs,
          cached: false,
          retried: Boolean(config?._retried),
          source: 'axios',
          errorCode,
          errorMessage: friendly,
          requestId: getHeader(error?.response?.headers, 'x-request-id') || getHeader(error?.response?.headers, 'x-correlation-id') || null,
        });
      }

      if (error && typeof error === 'object') {
        error.friendlyMessage = friendly;
        error.message = friendly;
        if (config?.headers) {
          deleteHeader(config.headers, 'Authorization');
          deleteHeader(config.headers, 'Cookie');
        }
      }
      notifyApiError(friendly, error, config, options);
      return Promise.reject(error);
    }
  );

  return client;
}

function getCacheStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    return null;
  }
  return null;
}

function extractUrlPathname(rawUrl) {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  try {
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value)) return new URL(value).pathname;
    return new URL(value, 'http://localhost').pathname;
  } catch {
    return value.split('?')[0];
  }
}

function serializeCacheParams(params) {
  if (!params || typeof params !== 'object') return '';
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) return '';
  return `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}`;
}

function buildCacheKey(url, config = {}) {
  if (typeof config?.cacheKey === 'string' && config.cacheKey.trim()) {
    return `${CACHE_PREFIX}${config.cacheKey.trim()}`;
  }
  const cleanUrl = String(url || '').trim();
  const paramsSuffix = serializeCacheParams(config?.params);
  return `${CACHE_PREFIX}${cleanUrl}${paramsSuffix}`;
}

function resolveCacheTtl(config, defaultTtl) {
  if (config?.cache === false) return 0;
  if (typeof config?.cacheTtlMs === 'number') return config.cacheTtlMs;
  if (typeof config?.ttl === 'number') return config.ttl;
  if (typeof config?.cache === 'number') return config.cache;
  if (config?.cache && typeof config.cache === 'object') {
    if (typeof config.cache.ttlMs === 'number') return config.cache.ttlMs;
    if (typeof config.cache.ttl === 'number') return config.cache.ttl;
  }
  return defaultTtl;
}

function isCacheableGetRequest(url, config, ttlMs) {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) return false;
  if (config?.cache === false) return false;
  if (getHeader(config?.headers, 'Authorization')) return false;
  const pathname = extractUrlPathname(url);
  if (SENSITIVE_CACHE_PATH_RE.test(pathname)) return false;
  return true;
}

function readCachedResponse(storage, key) {
  if (!storage || !key) return { hit: false };
  try {
    const raw = storage.getItem(key);
    if (!raw) return { hit: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.expiresAt !== 'number') {
      storage.removeItem(key);
      return { hit: false };
    }
    if (parsed.expiresAt <= Date.now()) {
      storage.removeItem(key);
      return { hit: false };
    }
    return { hit: true, data: parsed.data };
  } catch {
    try { storage.removeItem(key); } catch { /* ignore */ }
    return { hit: false };
  }
}

function writeCachedResponse(storage, key, data, ttlMs) {
  if (!storage || !key || !Number.isFinite(ttlMs) || ttlMs <= 0 || data === undefined) return;
  try {
    const serialized = JSON.stringify({
      expiresAt: Date.now() + ttlMs,
      data,
    });
    if (serialized.length > MAX_CACHE_ENTRY_BYTES) return;
    storage.setItem(key, serialized);
  } catch {
    /* ignore quota or storage access errors */
  }
}

export function clearApiCache(pathPrefix = '') {
  const storage = getCacheStorage();
  if (!storage) return;
  const rawPrefix = String(pathPrefix || '').trim();
  const normalizedPrefix = rawPrefix ? extractUrlPathname(rawPrefix) : '';
  try {
    const keysToRemove = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (typeof k !== 'string' || !k.startsWith(CACHE_PREFIX)) continue;
      if (!rawPrefix) {
        keysToRemove.push(k);
        continue;
      }
      const keyTarget = k.slice(CACHE_PREFIX.length);
      const keyPathname = extractUrlPathname(keyTarget);
      if (
        keyTarget.startsWith(rawPrefix) ||
        (normalizedPrefix && (keyPathname === normalizedPrefix || keyPathname.startsWith(`${normalizedPrefix}/`)))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) storage.removeItem(k);
  } catch {
    /* ignore */
  }
}

function invalidateCacheForUrl(url) {
  const pathname = extractUrlPathname(url);
  if (!pathname) return;
  clearApiCache(pathname);
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length > 2) {
    const collectionPath = `/${parts.slice(0, -1).join('/')}`;
    clearApiCache(collectionPath);
  }
}

function stripWrapperCacheConfig(config = {}) {
  if (!config || typeof config !== 'object') return {};
  const axiosConfig = { ...config };
  delete axiosConfig.cache;
  delete axiosConfig.cacheTtlMs;
  delete axiosConfig.ttl;
  delete axiosConfig.cacheKey;
  delete axiosConfig.forceRefresh;
  return axiosConfig;
}

export const apiClient = createApiClient();

export function normalizeApiError(error) {
  const status = error?.response?.status ?? error?.status ?? null;
  const data = error?.response?.data ?? error?.data ?? null;
  const code = (data && typeof data === 'object' && typeof data.code === 'string' && data.code)
    || (typeof error?.code === 'string' && error.code)
    || null;
  const message = extractErrorMessage(error);

  const normalized = new Error(message);
  normalized.name = 'ApiError';
  normalized.status = status;
  normalized.code = code;
  normalized.data = data;
  normalized.isApiError = true;
  normalized.friendlyMessage = error?.friendlyMessage || message;
  if (error?._apiNotified) {
    normalized._apiNotified = true;
  }
  if (error?.config?.headers) {
    deleteHeader(error.config.headers, 'Authorization');
    deleteHeader(error.config.headers, 'Cookie');
  }
  return normalized;
}

/**
 * Create a lightweight HTTP wrapper around a configured Axios instance for
 * common methods (GET, POST, PUT, DELETE) with optional localStorage caching
 * on GET requests and consistent normalized error handling.
 */
export function createHttpWrapper(client = apiClient, options = {}) {
  const defaultCacheTtlMs = options.cacheEnabled === false
    ? 0
    : (typeof options.defaultCacheTtlMs === 'number' ? options.defaultCacheTtlMs : DEFAULT_CACHE_TTL_MS);

  async function send(method, url, data, config = {}) {
    if (typeof url !== 'string' || !url.trim()) {
      const invalid = new Error('Request URL must be a non-empty string');
      invalid.status = 400;
      invalid.code = 'INVALID_URL';
      const normalized = normalizeApiError(invalid);
      if (config?.recordHistory !== false) {
        recordApiRequest({
          method: method.toUpperCase(),
          url: String(url || ''),
          baseURL: client?.defaults?.baseURL || '',
          status: 400,
          outcome: 'error',
          latencyMs: 0,
          cached: false,
          source: 'axios',
          errorCode: 'INVALID_URL',
          errorMessage: normalized.message,
        });
      }
      notifyApiError(normalized.message, normalized, config, options);
      throw normalized;
    }

    const storage = getCacheStorage();
    const ttlMs = method === 'get' ? resolveCacheTtl(config, defaultCacheTtlMs) : 0;
    const shouldCacheGet = method === 'get' && isCacheableGetRequest(url, config, ttlMs);
    const cacheKey = shouldCacheGet ? buildCacheKey(url, config) : null;
    const forceRefresh = Boolean(config?.forceRefresh || config?.cache?.refresh);

    if (shouldCacheGet && !forceRefresh) {
      const cached = readCachedResponse(storage, cacheKey);
      if (cached.hit) {
        if (config?.recordHistory !== false) {
          recordApiRequest({
            method: 'GET',
            url,
            baseURL: client?.defaults?.baseURL || '',
            status: 200,
            outcome: 'cache',
            latencyMs: 0,
            cached: true,
            source: 'axios',
          });
        }
        if (shouldLogApiCall(config, options.debug)) {
          emitApiLog(options.logger || null, 'info', 'cache-hit', {
            method: 'GET',
            path: extractUrlPathname(url),
            status: 200,
            latencyMs: 0,
            cached: true,
          });
        }
        return cached.data;
      }
    }

    const axiosConfig = stripWrapperCacheConfig(config);

    try {
      const response = method === 'get' || method === 'delete'
        ? await client[method](url, axiosConfig)
        : await client[method](url, data, axiosConfig);
      const responseData = response?.data;

      if (shouldCacheGet) {
        writeCachedResponse(storage, cacheKey, responseData, ttlMs);
      } else if (method === 'post' || method === 'put' || method === 'delete') {
        invalidateCacheForUrl(url);
      }

      return responseData;
    } catch (error) {
      const alreadyNotified = Boolean(error?._apiNotified);
      const normalized = normalizeApiError(error);
      if (!alreadyNotified) {
        notifyApiError(normalized.message, normalized, config, options);
      }
      throw normalized;
    }
  }

  return {
    get: (url, config) => send('get', url, undefined, config),
    post: (url, data, config) => send('post', url, data, config),
    put: (url, data, config) => send('put', url, data, config),
    delete: (url, config) => send('delete', url, undefined, config),
    clearCache: (pathPrefix) => clearApiCache(pathPrefix),
  };
}

export const http = createHttpWrapper(apiClient);

export default apiClient;
