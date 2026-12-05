const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '../..');
const webRoot = path.join(repoRoot, 'apps/web');
const webRequire = createRequire(path.join(webRoot, 'package.json'));
const React = webRequire('react');
const { renderToStaticMarkup } = webRequire('react-dom/server');

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(index) { return Array.from(map.keys())[index] ?? null; },
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(String(key), String(value)); },
    removeItem(key) { map.delete(String(key)); },
    clear() { map.clear(); },
    dump() { return Object.fromEntries(map.entries()); },
  };
}

(async () => {
  const mockLocalStorage = createMemoryStorage();
  const mockSessionStorage = createMemoryStorage();
  globalThis.localStorage = mockLocalStorage;
  globalThis.sessionStorage = mockSessionStorage;

  const viteModule = await import(pathToFileURL(webRequire.resolve('vite')).href);
  const vite = await viteModule.createServer({
    root: webRoot,
    configFile: path.join(webRoot, 'vite.config.js'),
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const mod = await vite.ssrLoadModule('/src/services/api.js');
    const {
      default: defaultClient,
      apiClient,
      createApiClient,
      createHttpWrapper,
      http,
      clearApiCache,
      setAuthToken,
      getAuthToken,
      clearAuthToken,
      registerTokenGetter,
      resolveApiBaseUrl,
      setApiDebugLogging,
      isApiDebugLoggingEnabled,
      registerApiErrorNotifier,
    } = mod;

    assert.equal(defaultClient, apiClient, 'default export must be the pre-configured apiClient instance');
    assert.equal(typeof http.get, 'function');
    assert.equal(typeof http.post, 'function');
    assert.equal(typeof http.put, 'function');
    assert.equal(typeof http.delete, 'function');
    assert.equal(apiClient.defaults.withCredentials, true);
    assert.equal(resolveApiBaseUrl('https://api.example.com/'), 'https://api.example.com');
    assert.equal(resolveApiBaseUrl('https://user:pass@api.example.com'), '');
    assert.equal(resolveApiBaseUrl('javascript:alert(1)'), '');

    // Session/JWT tokens stay strictly in memory and never touch localStorage/sessionStorage.
    clearAuthToken();
    setAuthToken('jwt-test-token-123');
    assert.equal(getAuthToken(), 'jwt-test-token-123');
    assert.deepEqual(mockLocalStorage.dump(), {});
    assert.deepEqual(mockSessionStorage.dump(), {});

    let seenAuthHeader = null;
    let seenCsrfHeader = null;
    const testClient = createApiClient({
      baseURL: 'https://api.example.com',
      adapter: async (config) => {
        seenAuthHeader = config.headers?.Authorization || config.headers?.authorization || null;
        seenCsrfHeader = config.headers?.['X-Requested-With'] || null;
        return {
          data: { ok: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      },
    });

    const okRes = await testClient.get('/api/account');
    assert.deepEqual(okRes.data, { ok: true });
    assert.equal(seenAuthHeader, 'Bearer jwt-test-token-123');
    assert.equal(seenCsrfHeader, 'XMLHttpRequest');

    const unregister = registerTokenGetter(() => 'Bearer dynamic-state-token');
    await testClient.get('/api/me');
    assert.equal(seenAuthHeader, 'Bearer dynamic-state-token');
    unregister();

    await testClient.get('https://evil.example.org/collect');
    assert.equal(seenAuthHeader, null);

    // 401 response clears in-memory token, clears cached GET entries, invokes onUnauthorized, and normalizes error.
    let unauthorizedCalls = 0;
    const errClient = createApiClient({
      baseURL: 'https://api.example.com',
      onUnauthorized: () => { unauthorizedCalls += 1; },
      adapter: async (config) => {
        const err = new Error('Request failed with status code 401');
        err.config = config;
        err.response = {
          status: 401,
          data: { error: 'Session expired' },
          headers: {},
          config,
        };
        throw err;
      },
    });

    await assert.rejects(
      () => errClient.get('/api/protected'),
      (err) => err.message === 'Session expired' && !err.config?.headers?.Authorization
    );
    assert.equal(unauthorizedCalls, 1);
    assert.equal(getAuthToken(), null);

    // createHttpWrapper CRUD methods + localStorage GET caching with optional TTL expiration.
    mockLocalStorage.clear();
    let getCalls = 0;
    const seenMethods = [];
    const wrappedClient = createApiClient({
      baseURL: 'https://api.example.com',
      adapter: async (config) => {
        if (config.method === 'get') getCalls += 1;
        seenMethods.push({
          method: config.method,
          url: config.url,
          data: config.data ? JSON.parse(config.data) : undefined,
        });
        return {
          data: { method: config.method, ok: true, count: getCalls },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      },
    });

    const wrapper = createHttpWrapper(wrappedClient, { defaultCacheTtlMs: 30_000 });
    const firstGet = await wrapper.get('/api/items');
    const cachedGet = await wrapper.get('/api/items');
    assert.deepEqual(firstGet, { method: 'get', ok: true, count: 1 });
    assert.deepEqual(cachedGet, { method: 'get', ok: true, count: 1 });
    assert.equal(getCalls, 1, 'second GET within TTL must serve from localStorage cache');

    // cache: false bypasses cache.
    const bypassedGet = await wrapper.get('/api/items', { cache: false });
    assert.equal(bypassedGet.count, 2);
    assert.equal(getCalls, 2);

    // Custom short TTL expires and triggers a fresh request.
    await wrapper.get('/api/short', { cacheTtlMs: 15 });
    assert.equal(getCalls, 3);
    await wrapper.get('/api/short', { cacheTtlMs: 15 });
    assert.equal(getCalls, 3);
    await new Promise((r) => setTimeout(r, 25));
    const afterExpiry = await wrapper.get('/api/short', { cacheTtlMs: 15 });
    assert.equal(afterExpiry.count, 4);

    // Sensitive auth/account/me/dev routes are never cached in localStorage.
    await wrapper.get('/api/account/profile', { cacheTtlMs: 60_000 });
    await wrapper.get('/api/account/profile', { cacheTtlMs: 60_000 });
    assert.equal(getCalls, 6);

    // Mutations invalidate cached entries for that resource path.
    assert.deepEqual(await wrapper.post('/api/items', { name: 'alpha' }), { method: 'post', ok: true, count: 6 });
    const refetchedAfterPost = await wrapper.get('/api/items');
    assert.equal(refetchedAfterPost.count, 7);

    assert.deepEqual(await wrapper.put('/api/items/1', { name: 'beta' }), { method: 'put', ok: true, count: 7 });
    const refetchedAfterPut = await wrapper.get('/api/items');
    assert.equal(refetchedAfterPut.count, 8);

    assert.deepEqual(await wrapper.delete('/api/items/1'), { method: 'delete', ok: true, count: 8 });
    assert.deepEqual(seenMethods[seenMethods.length - 1].method, 'delete');

    // Corrupt localStorage payload recovers cleanly and fetches fresh data.
    mockLocalStorage.setItem('eb.apiCache.v1:/api/corrupt', '{not-json');
    const recovered = await wrapper.get('/api/corrupt');
    assert.equal(recovered.count, 9);

    clearApiCache();
    assert.deepEqual(mockLocalStorage.dump(), {});

    // Wrapper normalizes HTTP errors and invalid-URL errors consistently.
    const failingWrapper = createHttpWrapper(errClient);
    await assert.rejects(
      () => failingWrapper.post('/api/items', { name: 'x' }),
      (err) => err.isApiError === true && err.status === 401 && err.message === 'Session expired'
    );
    await assert.rejects(
      () => failingWrapper.get(''),
      (err) => err.isApiError === true && err.code === 'INVALID_URL' && err.status === 400
    );

    // Optional request/response logger logs status code and latency without exposing tokens or bodies.
    const capturedLogs = [];
    const mockLogger = {
      debug: (msg, meta) => capturedLogs.push({ level: 'debug', msg, meta }),
      info: (msg, meta) => capturedLogs.push({ level: 'info', msg, meta }),
      warn: (msg, meta) => capturedLogs.push({ level: 'warn', msg, meta }),
    };

    assert.equal(isApiDebugLoggingEnabled(), false);
    setAuthToken('super-secret-jwt-value');
    const loggedClient = createApiClient({
      baseURL: 'https://api.example.com',
      debug: true,
      logger: mockLogger,
      adapter: async (config) => {
        await new Promise((r) => setTimeout(r, 8));
        if (config.url.includes('/fail')) {
          const err = new Error('Server failure');
          err.config = config;
          err.response = { status: 500, data: { error: 'Boom', code: 'BOOM' }, headers: {}, config };
          throw err;
        }
        return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config };
      },
    });

    await loggedClient.get('/api/metrics?secret=should-not-log');
    await assert.rejects(() => loggedClient.post('/api/fail', { password: 'hidden' }));

    assert.equal(capturedLogs.some((e) => e.level === 'debug' && e.meta.method === 'GET' && e.meta.path === '/api/metrics'), true);
    const okMetric = capturedLogs.find((e) => e.level === 'info' && e.meta.path === '/api/metrics');
    assert.ok(okMetric);
    assert.equal(okMetric.meta.status, 200);
    assert.equal(typeof okMetric.meta.latencyMs, 'number');
    assert.ok(okMetric.meta.latencyMs >= 0);

    const errMetric = capturedLogs.find((e) => e.level === 'warn' && e.meta.path === '/api/fail');
    assert.ok(errMetric);
    assert.equal(errMetric.meta.status, 500);
    assert.equal(errMetric.meta.code, 'BOOM');
    assert.equal(typeof errMetric.meta.latencyMs, 'number');

    const serializedLogs = JSON.stringify(capturedLogs);
    assert.doesNotMatch(serializedLogs, /super-secret-jwt-value/);
    assert.doesNotMatch(serializedLogs, /should-not-log/);
    assert.doesNotMatch(serializedLogs, /hidden/);

    // Global runtime toggle + cache-hit logging via createHttpWrapper.
    capturedLogs.length = 0;
    setApiDebugLogging(true);
    assert.equal(isApiDebugLoggingEnabled(), true);
    const loggedWrapper = createHttpWrapper(loggedClient, { debug: true, logger: mockLogger });
    await loggedWrapper.get('/api/cached-metrics', { cacheTtlMs: 30_000 });
    await loggedWrapper.get('/api/cached-metrics', { cacheTtlMs: 30_000 });
    assert.equal(capturedLogs.some((e) => e.level === 'info' && e.meta.cached === true && e.meta.status === 200), true);
    setApiDebugLogging(false);

    // API error notifier fires once per failed request and respects silent/notifyError opt-outs.
    const notifiedMessages = [];
    const unregisterNotifier = registerApiErrorNotifier((msg) => notifiedMessages.push(msg));
    await assert.rejects(() => loggedWrapper.post('/api/fail', { x: 1 }));
    assert.deepEqual(notifiedMessages, ['Boom']);

    await assert.rejects(() => loggedWrapper.post('/api/fail', { x: 1 }, { silent: true }));
    await assert.rejects(() => loggedWrapper.post('/api/fail', { x: 1 }, { notifyError: false }));
    assert.deepEqual(notifiedMessages, ['Boom']);

    await assert.rejects(() => loggedWrapper.get(''));
    assert.equal(notifiedMessages.length, 2);
    unregisterNotifier();

    // useNotification hook works cleanly inside ToastProvider and provides all notification helpers.
    const { ToastProvider } = await vite.ssrLoadModule('/src/components/Toast.jsx');
    const { useNotification } = await vite.ssrLoadModule('/src/hooks/useNotification.js');
    let hookApi = null;
    function Probe() {
      hookApi = useNotification();
      return React.createElement('span', null, 'probe');
    }
    const html = renderToStaticMarkup(
      React.createElement(ToastProvider, null, React.createElement(Probe))
    );
    assert.match(html, /probe/);
    assert.equal(typeof hookApi?.notify, 'function');
    assert.equal(typeof hookApi?.success, 'function');
    assert.equal(typeof hookApi?.error, 'function');
    assert.equal(typeof hookApi?.warning, 'function');
    assert.equal(typeof hookApi?.info, 'function');
    assert.equal(typeof hookApi?.dismiss, 'function');
    assert.equal(typeof hookApi?.notifyError, 'function');

    // Internal sessionStorage request history persists the last 20 sanitized requests and supports ApiDebugMenu.
    const loggerMod = await vite.ssrLoadModule('/src/services/apiLogger.js');
    const {
      API_HISTORY_STORAGE_KEY,
      MAX_API_HISTORY_ENTRIES,
      getApiRequestHistory,
      clearApiRequestHistory,
      subscribeApiHistory,
      formatApiHistoryExport,
    } = loggerMod;

    assert.equal(MAX_API_HISTORY_ENTRIES, 20);
    clearApiRequestHistory();
    assert.deepEqual(getApiRequestHistory(), []);

    let observedCount = -1;
    const unsubscribeHistory = subscribeApiHistory((entries) => {
      observedCount = entries.length;
    });

    const historyClient = createApiClient({
      baseURL: 'https://api.example.com',
      adapter: async (config) => {
        if (config.url.includes('/fail')) {
          const err = new Error('Server failure');
          err.config = config;
          err.response = {
            status: 500,
            data: { error: 'Database timeout', code: 'DB_TIMEOUT' },
            headers: { 'x-request-id': 'req-500' },
            config,
          };
          throw err;
        }
        return {
          data: { ok: true },
          status: 200,
          statusText: 'OK',
          headers: { 'x-request-id': 'req-200' },
          config,
        };
      },
    });
    const historyWrapper = createHttpWrapper(historyClient, { defaultCacheTtlMs: 30_000 });

    setAuthToken('top-secret-bearer-token-999');
    await historyWrapper.get('/api/audit/1?token=secret-query-value&page=2', { silent: true });
    await historyWrapper.get('/api/audit/1?token=secret-query-value&page=2', { silent: true }); // cache hit
    await assert.rejects(() => historyWrapper.post('/api/fail', { password: 'hidden-body-secret' }, { silent: true }));

    // Record 22 more requests to verify rolling 20-entry cap (FIFO eviction of oldest entries).
    for (let i = 1; i <= 22; i += 1) {
      await historyClient.get(`/api/item/${i}`, { silent: true });
    }

    const storedRaw = mockSessionStorage.getItem(API_HISTORY_STORAGE_KEY);
    assert.ok(storedRaw, 'request history must be persisted in sessionStorage');
    assert.doesNotMatch(storedRaw, /top-secret-bearer-token-999/);
    assert.doesNotMatch(storedRaw, /secret-query-value/);
    assert.doesNotMatch(storedRaw, /hidden-body-secret/);

    const history = getApiRequestHistory();
    assert.equal(history.length, 20);
    assert.equal(observedCount, 20);
    assert.equal(history[0].path, '/api/item/22');
    assert.equal(history[19].path, '/api/item/3');
    assert.equal(history[0].requestId, 'req-200');
    unsubscribeHistory();

    // Verify query keys (without values), cache outcome, and fetch wrapper recording.
    clearApiRequestHistory();
    await historyWrapper.get('/api/check?guildId=42&secret=do-not-store', { silent: true });
    await historyWrapper.get('/api/check?guildId=42&secret=do-not-store', { silent: true });
    await assert.rejects(() => historyWrapper.post('/api/fail', {}, { silent: true }));

    const savedAfterOps = getApiRequestHistory();
    assert.equal(savedAfterOps.length, 3);
    assert.equal(savedAfterOps[0].outcome, 'error');
    assert.equal(savedAfterOps[0].status, 500);
    assert.equal(savedAfterOps[0].errorCode, 'DB_TIMEOUT');
    assert.equal(savedAfterOps[0].requestId, 'req-500');
    assert.equal(savedAfterOps[1].outcome, 'cache');
    assert.equal(savedAfterOps[1].cached, true);
    assert.deepEqual(savedAfterOps[2].queryKeys, ['guildId', 'secret']);
    assert.doesNotMatch(mockSessionStorage.getItem(API_HISTORY_STORAGE_KEY), /do-not-store/);

    // Verify legacy fetch wrapper (apps/web/src/api.js) records history too.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: (k) => (k.toLowerCase() === 'x-request-id' ? 'fetch-req-1' : null) },
      text: async () => JSON.stringify({ ok: true }),
    });
    try {
      const legacyMod = await vite.ssrLoadModule('/src/api.js');
      await legacyMod.api.get('/api/health');
      const withFetch = getApiRequestHistory();
      assert.equal(withFetch[0].source, 'fetch');
      assert.equal(withFetch[0].path, '/api/health');
      assert.equal(withFetch[0].requestId, 'fetch-req-1');
    } finally {
      globalThis.fetch = originalFetch;
    }

    // Export formatting and corrupt sessionStorage recovery.
    const exported = JSON.parse(formatApiHistoryExport());
    assert.equal(exported.limit, 20);
    assert.equal(exported.count, exported.requests.length);

    // Render ApiDebugMenu cleanly with recorded entries inside ToastProvider.
    const { default: ApiDebugMenu } = await vite.ssrLoadModule('/src/components/ApiDebugMenu.jsx');
    const debugHtml = renderToStaticMarkup(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(ApiDebugMenu, { open: true, onClose: () => {} })
      )
    );
    assert.match(debugHtml, /API Debug Menu/);
    assert.match(debugHtml, /\/api\/health/);
    assert.match(debugHtml, /\/api\/fail/);

    mockSessionStorage.setItem(API_HISTORY_STORAGE_KEY, '{corrupt-json');
    assert.deepEqual(getApiRequestHistory(), []);

    console.log('Web Axios API service client, interceptor, cache, logger, history, debug menu, and notification checks passed.');
  } finally {
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
    await vite.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
