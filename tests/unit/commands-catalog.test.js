const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '../..');
const webRoot = path.join(repoRoot, 'apps/web');
const webRequire = createRequire(path.join(webRoot, 'package.json'));
const React = webRequire('react');
const { renderToStaticMarkup } = webRequire('react-dom/server');

function collectBotCommandNames() {
  const base = path.join(repoRoot, 'apps/bot/src/commands');
  const names = [];
  for (const d of fs.readdirSync(base).sort()) {
    const dirPath = path.join(base, d);
    if (!fs.statSync(dirPath).isDirectory()) continue;
    for (const f of fs.readdirSync(dirPath).filter((x) => x.endsWith('.js')).sort()) {
      const mod = require(path.join(dirPath, f));
      const json = mod?.data?.toJSON ? mod.data.toJSON() : mod?.data || {};
      if (json.name) names.push(json.name);
    }
  }
  return names.sort();
}

(async () => {
  const viteModule = await import(pathToFileURL(webRequire.resolve('vite')).href);
  const vite = await viteModule.createServer({
    root: webRoot,
    configFile: path.join(webRoot, 'vite.config.js'),
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { COMMANDS_CATALOG, FEATURED_PACKS, groupOfCommand } = await vite.ssrLoadModule('/src/data/commandsCatalog.js');
    const { PATH_ROUTES, sanitizeReturn } = await vite.ssrLoadModule('/src/lib/returnUrl.js');
    const { default: Commands } = await vite.ssrLoadModule('/src/pages/Commands.jsx');
    const { default: Home } = await vite.ssrLoadModule('/src/pages/Home.jsx');
    const { ToastProvider } = await vite.ssrLoadModule('/src/components/Toast.jsx');
    const { LanguageProvider } = await vite.ssrLoadModule('/src/i18n.jsx');
    const { ThemeProvider } = await vite.ssrLoadModule('/src/theme.jsx');

    const botNames = collectBotCommandNames();
    const catalogNames = COMMANDS_CATALOG.map((c) => c.name).sort();
    assert.equal(botNames.length, 100);
    assert.deepEqual(catalogNames, botNames);

    // Every command maps to one of the six valid categories
    const validCategories = new Set(['mod', 'music', 'fun', 'tools', 'xp', 'server']);
    for (const c of COMMANDS_CATALOG) {
      assert.equal(validCategories.has(c.category), true, `Invalid category on ${c.name}: ${c.category}`);
      assert.equal(groupOfCommand(c.name), c.category);
    }

    // Featured packs exist in catalog with real subcommands
    for (const pack of FEATURED_PACKS) {
      const entry = COMMANDS_CATALOG.find((c) => c.name === pack.name);
      assert.ok(entry, `Missing pack ${pack.name}`);
      assert.ok((entry.subs || []).length > 0, `Pack ${pack.name} has no subcommands`);
    }

    // Public route registration
    assert.equal(PATH_ROUTES['/commands'], 'commandsCatalog');
    assert.deepEqual(sanitizeReturn('/commands'), { kind: 'path', target: '/commands' });

    // Render public Commands page & Home links cleanly
    const wrap = (node) => React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(ToastProvider, null, node)
      )
    );

    const commandsHtml = renderToStaticMarkup(wrap(React.createElement(Commands, { publicView: true, auth: { loggedIn: false } })));
    assert.match(commandsHtml, /100 slash commands\. One bot\./);
    assert.match(commandsHtml, /Packs only/);
    assert.match(commandsHtml, /\/fun/);
    assert.match(commandsHtml, /\/ticket/);

    const homeHtml = renderToStaticMarkup(wrap(React.createElement(Home, { health: { botOnline: true }, auth: { loggedIn: false }, onEnter: () => {} })));
    assert.match(homeHtml, /href="\/commands\?cmd=fun"/);
    assert.match(homeHtml, /href="\/commands\?cmd=ticket"/);
    assert.match(homeHtml, /href="\/commands"/);

    // Verify all 5 non-English locales include cmd.* translations
    for (const loc of ['de', 'fr', 'es', 'tr', 'ar']) {
      const mod = await vite.ssrLoadModule(`/src/locales/${loc}.js`);
      const dict = mod.default || {};
      for (const k of ['cmd.eyebrow', 'cmd.statCommands', 'cmd.packsTitle', 'cmd.packsOnly', 'cmd.optionsLabel', 'cmd.subcommandsLabel']) {
        assert.ok(dict[k], `Missing ${k} in locale ${loc}`);
      }
    }

    console.log('Commands catalog and public /commands route checks passed (100 commands verified).');
  } finally {
    await vite.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
