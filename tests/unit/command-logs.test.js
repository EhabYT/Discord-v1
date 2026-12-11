const assert = require('assert');
const fs = require('fs');
const path = require('path');

const analytics = require('../../packages/shared/services/analytics');

const root = path.join(__dirname, '..', '..');
const guildId = 'guild-cmd-log-test';

// 1. Record recent commands and verify newest-first ordering, summary, and filters
analytics.recordCommandLog({
    id: 'cmd-1',
    guildId,
    command: 'ping',
    userId: '100',
    username: 'Alice',
    channelName: 'general',
    status: 'success',
    durationMs: 12,
    timestamp: 1000,
});
analytics.recordCommandLog({
    id: 'cmd-2',
    guildId,
    command: 'ban',
    subcommand: 'confirm',
    userId: '101',
    username: 'Bob',
    channelName: 'mod-log',
    status: 'error',
    errorCode: 'DISCORD_50013',
    durationMs: 48,
    timestamp: 2000,
});
analytics.recordCommandLog({
    id: 'cmd-3',
    guildId,
    command: 'blackjack',
    userId: '102',
    username: 'Charlie',
    channelName: 'casino',
    status: 'disabled',
    durationMs: 3,
    timestamp: 3000,
});
analytics.recordCommandLog({
    id: 'cmd-4',
    guildId,
    command: 'play',
    userId: '103',
    username: 'Dana',
    channelName: 'music',
    status: 'pending',
    timestamp: 4000,
});

const all = analytics.getCommandLogs(guildId, {
    persisted: [{
        id: 'cmd-0',
        guildId,
        command: 'help',
        username: 'Evan',
        channelName: 'welcome',
        status: 'success',
        durationMs: 9,
        timestamp: 500,
    }],
});

assert.strictEqual(all.total, 5);
assert.deepStrictEqual(all.logs.map((r) => r.id), ['cmd-4', 'cmd-3', 'cmd-2', 'cmd-1', 'cmd-0']);
assert.deepStrictEqual(all.summary, {
    total: 5,
    success: 2,
    error: 1,
    pending: 1,
    disabled: 1,
    avgDurationMs: 18,
});

const errorsOnly = analytics.getCommandLogs(guildId, { status: 'error' });
assert.strictEqual(errorsOnly.logs.length, 1);
assert.strictEqual(errorsOnly.logs[0].command, 'ban');
assert.strictEqual(errorsOnly.logs[0].errorCode, 'DISCORD_50013');

const pendingOnly = analytics.getCommandLogs(guildId, { status: 'pending' });
assert.strictEqual(pendingOnly.logs.length, 1);
assert.strictEqual(pendingOnly.logs[0].command, 'play');

const searchMatch = analytics.getCommandLogs(guildId, { q: 'alice' });
assert.strictEqual(searchMatch.logs.length, 1);
assert.strictEqual(searchMatch.logs[0].command, 'ping');

// 2. Verify UI table uses `eb-row` class, includes filter bar + pending status, and is registered in nav + App + locales
const pageSource = fs.readFileSync(path.join(root, 'apps/web/src/pages/CommandLogs.jsx'), 'utf8');
assert(pageSource.includes('<table'), 'CommandLogs.jsx must render a <table>');
assert(pageSource.includes('className="eb-row'), 'CommandLogs.jsx table rows must use eb-row');
assert(pageSource.includes('role="search"'), 'CommandLogs.jsx must render a filter bar with role="search"');
assert(pageSource.includes("id: 'pending'"), 'CommandLogs.jsx filter bar must support pending status');
assert(pageSource.includes('className="empty-state'), 'CommandLogs.jsx must render empty-state inside the table');
assert(pageSource.includes('colSpan={6}'), 'CommandLogs.jsx empty state must span the table columns');

const navSource = fs.readFileSync(path.join(root, 'apps/web/src/nav.js'), 'utf8');
assert(navSource.includes("id: 'commandlogs'"), 'nav.js must register commandlogs page');

const appSource = fs.readFileSync(path.join(root, 'apps/web/src/App.jsx'), 'utf8');
assert(appSource.includes('commandlogs: CommandLogs'), 'App.jsx must mount CommandLogs for commandlogs');

for (const loc of ['de', 'fr', 'es', 'tr', 'ar']) {
    const locSource = fs.readFileSync(path.join(root, `apps/web/src/locales/${loc}.js`), 'utf8');
    assert(locSource.includes("'nav.commandlogs':"), `${loc}.js must translate nav.commandlogs`);
    assert(locSource.includes("'cmdlog.colCommand':"), `${loc}.js must translate cmdlog.colCommand`);
    assert(locSource.includes("'cmdlog.statusPending':"), `${loc}.js must translate cmdlog.statusPending`);
}

console.log('Command logs backend and UI contract tests passed.');
