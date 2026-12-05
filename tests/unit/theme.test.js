const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '../..');
const webRoot = path.join(repoRoot, 'apps/web');
const webRequire = createRequire(path.join(webRoot, 'package.json'));
const React = webRequire('react');
const { renderToStaticMarkup } = webRequire('react-dom/server');

function createMockStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

function createMockDocument() {
  const classes = new Set();
  let metaThemeColor = '#05070B';
  const metaNode = {
    getAttribute(name) {
      return name === 'content' ? metaThemeColor : null;
    },
    setAttribute(name, value) {
      if (name === 'content') metaThemeColor = String(value);
    },
  };
  const root = {
    dataset: {},
    style: {},
    classList: {
      add(cls) {
        classes.add(cls);
      },
      remove(cls) {
        classes.delete(cls);
      },
      toggle(cls, force) {
        if (force === undefined) {
          if (classes.has(cls)) classes.delete(cls);
          else classes.add(cls);
        } else if (force) {
          classes.add(cls);
        } else {
          classes.delete(cls);
        }
        return classes.has(cls);
      },
      contains(cls) {
        return classes.has(cls);
      },
    },
  };
  return {
    documentElement: root,
    querySelector(selector) {
      return selector === 'meta[name="theme-color"]' ? metaNode : null;
    },
    getMetaThemeColor() {
      return metaThemeColor;
    },
  };
}

(async () => {
  const origLocalStorage = globalThis.localStorage;
  const origDocument = globalThis.document;
  const mockStorage = createMockStorage();
  const mockDocument = createMockDocument();

  globalThis.localStorage = mockStorage;
  globalThis.document = mockDocument;

  const viteModule = await import(pathToFileURL(webRequire.resolve('vite')).href);
  const { createServer } = viteModule;
  const vite = await createServer({
    root: webRoot,
    configFile: path.join(webRoot, 'vite.config.js'),
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const themeMod = await vite.ssrLoadModule('/src/theme.jsx');
    const {
      THEME_STORAGE_KEY,
      resolveEffectiveTheme,
      applyDocumentTheme,
      readStoredTheme,
      ThemeProvider,
    } = themeMod;
    const { default: ThemeToggle } = await vite.ssrLoadModule('/src/components/ThemeToggle.jsx');

    assert.equal(THEME_STORAGE_KEY, 'eb.theme');

    // resolveEffectiveTheme handles explicit and system values
    assert.equal(resolveEffectiveTheme('light', true), 'light');
    assert.equal(resolveEffectiveTheme('dark', false), 'dark');
    assert.equal(resolveEffectiveTheme('system', true), 'dark');
    assert.equal(resolveEffectiveTheme('system', false), 'light');

    // readStoredTheme validates values from localStorage under eb.theme
    mockStorage.clear();
    assert.equal(readStoredTheme(), null);
    mockStorage.setItem(THEME_STORAGE_KEY, 'light');
    assert.equal(readStoredTheme(), 'light');
    mockStorage.setItem(THEME_STORAGE_KEY, 'system');
    assert.equal(readStoredTheme(), 'system');
    mockStorage.setItem(THEME_STORAGE_KEY, 'invalid');
    assert.equal(readStoredTheme(), null);

    // applyDocumentTheme sets dataset.theme, .dark/.light classes, colorScheme, and meta theme-color
    const appliedLight = applyDocumentTheme('light', true);
    assert.equal(appliedLight, 'light');
    assert.equal(mockDocument.documentElement.dataset.theme, 'light');
    assert.equal(mockDocument.documentElement.classList.contains('light'), true);
    assert.equal(mockDocument.documentElement.classList.contains('dark'), false);
    assert.equal(mockDocument.documentElement.style.colorScheme, 'light');
    assert.equal(mockDocument.getMetaThemeColor(), '#F4F7FB');

    const appliedDark = applyDocumentTheme('system', true);
    assert.equal(appliedDark, 'dark');
    assert.equal(mockDocument.documentElement.dataset.theme, 'dark');
    assert.equal(mockDocument.documentElement.classList.contains('dark'), true);
    assert.equal(mockDocument.documentElement.classList.contains('light'), false);
    assert.equal(mockDocument.documentElement.style.colorScheme, 'dark');
    assert.equal(mockDocument.getMetaThemeColor(), '#05070B');

    // SSR rendering of ThemeProvider + ThemeToggle in dark and light modes
    mockStorage.clear();
    const darkMarkup = renderToStaticMarkup(
      React.createElement(ThemeProvider, { defaultTheme: 'dark' }, React.createElement(ThemeToggle, { showLabel: true }))
    );
    assert.match(darkMarkup, /aria-label="Switch to light mode"/);
    assert.match(darkMarkup, /aria-pressed="false"/);
    assert.match(darkMarkup, />Light</);

    mockStorage.setItem(THEME_STORAGE_KEY, 'light');
    const lightMarkup = renderToStaticMarkup(
      React.createElement(ThemeProvider, { defaultTheme: 'dark' }, React.createElement(ThemeToggle, { showLabel: true }))
    );
    assert.match(lightMarkup, /aria-label="Switch to dark mode"/);
    assert.match(lightMarkup, /aria-pressed="true"/);
    assert.match(lightMarkup, />Dark</);

    console.log('Theme utilities and ThemeToggle checks passed.');
  } finally {
    await vite.close();
    if (origLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = origLocalStorage;
    if (origDocument === undefined) delete globalThis.document;
    else globalThis.document = origDocument;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
