# Web API Service (`apps/web/src/services/api.js`)

Axios-based HTTP client, wrapper helpers, in-memory auth interceptors, optional `localStorage` `GET` caching, and opt-in request/response metrics logging for the web client.

## Exports

- `apiClient` (named and `default` export): Pre-configured `axios` instance (`withCredentials: true`, `timeout: 18000`, `X-Requested-With: XMLHttpRequest`).
- `createApiClient(options)`: Creates an isolated Axios client with the same security, retry, auth, error-normalization, and optional logging interceptors.
- `http`: Pre-bound HTTP wrapper around `apiClient` exposing `get`, `post`, `put`, `delete`, and `clearCache` returning unwrapped `response.data` and throwing normalized `ApiError` objects.
- `createHttpWrapper(client, options)`: Builds an HTTP wrapper around a custom Axios instance.
- `setAuthToken(token)`, `getAuthToken()`, `clearAuthToken()`, `registerTokenGetter(getter)`: Manage session/JWT tokens strictly in JS memory.
- `clearApiCache(pathPrefix)`: Removes cached `GET` entries from `localStorage`.
- `setApiDebugLogging(enabled)`, `isApiDebugLoggingEnabled()`: Controls browser console metric logging (`method`, sanitized `path`, `status`, `latencyMs`).
- `getApiRequestHistory()`, `clearApiRequestHistory()`, `subscribeApiHistory(listener)`, `formatApiHistoryExport()`: Inspect, subscribe to, export, or clear the last 20 API requests persisted in `sessionStorage`.

## Wrapper Usage (`GET`, `POST`, `PUT`, `DELETE`) & Error Handling

Use the pre-bound `http` wrapper (or build your own via `createHttpWrapper`) to send `GET`, `POST`, `PUT`, and `DELETE` requests with automatic response unwrapping and consistent error normalization:

```js
import { createApiClient, createHttpWrapper, http } from '../services/api.js';

try {
  // GET (returns response.data directly)
  const guilds = await http.get('/api/guilds');

  // POST / PUT / DELETE (automatically invalidates matching cached GET entries)
  const created = await http.post('/api/guild/123/tags', { name: 'rules', content: 'Be kind.' });
  await http.put('/api/guild/123/tags/rules', { content: 'Be kind and respectful.' });
  await http.delete('/api/guild/123/tags/rules');
} catch (err) {
  // Every wrapper error is normalized into an ApiError instance
  // and automatically triggers a user-friendly error toast via ToastProvider / useNotification.
  console.error(err.message, {
    isApiError: err.isApiError, // true
    status: err.status,         // HTTP status code or null on network error
    code: err.code,             // Backend error code (e.g., 'VALIDATION_ERROR') or null
    data: err.data,             // Parsed response body or null
  });
}

// Suppress automatic toast alerts for a single request when handling errors inline
await http.get('/api/health', { silent: true });

// Wrap a custom Axios client with custom cache defaults
const customHttp = createHttpWrapper(createApiClient({ timeout: 10_000 }), {
  defaultCacheTtlMs: 30_000,
});
```

## Cached `GET` Requests (`localStorage`)

`http.get()` caches eligible `GET` responses in `localStorage` (default TTL: `60_000` ms) to reduce repeat server requests:

```js
// Cache for 30 seconds
const analytics = await http.get('/api/guild/123/analytics/summary', {
  cacheTtlMs: 30_000,
});

// Alternative TTL options also supported:
await http.get('/api/guild/123/commands', { ttl: 120_000 });
await http.get('/api/guild/123/commands', { cache: { ttlMs: 120_000 } });

// Bypass cache for a single call or force a fresh fetch + cache update
const live = await http.get('/api/guild/123/overview', { cache: false });
const refreshed = await http.get('/api/guild/123/overview', { forceRefresh: true });

// Manually clear cache for a prefix or all entries
http.clearCache('/api/guild/123');
http.clearCache();
```

### Caching Safeguards

- Sensitive paths (`/api/auth/*`, `/api/account*`, `/api/me`, `/api/dev*`) and requests with an explicit `Authorization` header are never cached in `localStorage`.
- `post`, `put`, and `delete` calls automatically invalidate cached entries for the mutated path and its parent collection.
- `clearAuthToken()` and HTTP `401` responses purge all cached API entries.

## Auth & Custom Interceptors

Tokens are kept in JS memory (`setAuthToken` / `registerTokenGetter`) and injected by the request interceptor only for same-origin or configured backend (`VITE_API_BASE_URL` / `VITE_API_URL`) URLs:

```js
import apiClient, {
  createApiClient,
  setAuthToken,
  clearAuthToken,
  registerTokenGetter,
} from '../services/api.js';

// Store or bind an in-memory token from application state
setAuthToken(sessionToken);
const unregister = registerTokenGetter(() => appState.token);

// Register custom request & response interceptors on the shared instance or a dedicated client
const reqId = apiClient.interceptors.request.use((config) => {
  config.headers['X-Client-View'] = 'dashboard';
  return config;
});

const resId = apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);

const customClient = createApiClient({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  onUnauthorized: () => {
    clearAuthToken();
  },
});

// Clean up when no longer needed
apiClient.interceptors.request.eject(reqId);
apiClient.interceptors.response.eject(resId);
unregister();
```

## Optional Debug Metrics Logging

Console metric logging is off by default. Enable it globally, via `VITE_API_DEBUG=true`, per client, or per request:

```js
import { createApiClient, http, setApiDebugLogging } from '../services/api.js';

// Toggle globally at runtime
setApiDebugLogging(true);

// Or enable for a single client or request
const debugClient = createApiClient({ debug: true });
await http.get('/api/health', { debug: true });
```

Logs include only the HTTP method, pathname (without query parameters or tokens), status code, error code, and `latencyMs`.

## Session Request History & Debug Menu

All requests sent through `apiClient`, `http`, or legacy `apiFetch` (`apps/web/src/api.js`) are automatically recorded to a rolling 20-entry history in `sessionStorage` (`eb.apiRequestHistory.v1`).

- Open the **API Debug Menu** from the top header (`Terminal` icon), the Command Palette (`"Open API Debug Menu"`), or by pressing `Alt+Shift+D`.
- Inspect status codes, latency, cache hits, request IDs, query parameter key names, and error messages, filter by status/path, export sanitized JSON, or clear history.
- Tokens, `Authorization`/`Cookie` headers, query parameter values, and request/response bodies are stripped before saving to `sessionStorage`.

