const assert = require('assert');
const fs = require('fs');
const path = require('path');

const modAudit = require('../../packages/shared/services/moderation-audit');

const root = path.join(__dirname, '..', '..');
const guildId = '111111111111111111';
const botUserId = '999000999000999000';

// 1. Verify real-time subscription and recording
const emitted = [];
const unsubscribe = modAudit.subscribeModerationActions((entry) => emitted.push(entry));

modAudit.recordModerationAction({
    id: 'mod-1',
    guildId,
    action: 'ban',
    moderatorId: '201',
    moderatorName: 'AliceMod',
    targetId: '301',
    targetName: 'BadActor#0001',
    reason: 'Spamming invites',
    duration: '7d',
    source: 'command',
    timestamp: 10000,
});

modAudit.recordModerationAction({
    id: 'mod-2',
    guildId,
    action: 'timeout',
    moderatorId: '202',
    moderatorName: 'BobMod',
    targetId: '302',
    targetName: 'LoudUser#1234',
    reason: 'Flooding chat',
    duration: '10m',
    source: 'dashboard',
    timestamp: 20000,
});

unsubscribe();

assert.strictEqual(emitted.length, 2);
assert.strictEqual(emitted[0].action, 'ban');
assert.strictEqual(emitted[1].action, 'timeout');

// 2. Verify Discord audit merging (keeps bot-executed historical entries, drops human-only entries & near-duplicates)
const merged = modAudit.getModerationLogs(guildId, {
    botUserId,
    botUsername: 'EB Bot',
    persisted: [{
        id: 'mod-0',
        guildId,
        action: 'warn',
        moderatorId: '201',
        moderatorName: 'AliceMod',
        targetId: '303',
        targetName: 'RuleBreaker',
        reason: 'Off-topic',
        source: 'command',
        timestamp: 5000,
    }],
    discordAudit: [
        // Duplicate of mod-1 (same action=ban, targetId=301, within 15s) -> should be deduped
        {
            id: 'disc-dup',
            action: 22,
            executorId: botUserId,
            target: { id: '301', username: 'BadActor' },
            reason: 'Spamming invites | By: AliceMod',
            createdTimestamp: 12000,
        },
        // Unrecorded bot kick -> should be included with extracted moderator
        {
            id: 'disc-kick-1',
            action: 20,
            executorId: botUserId,
            target: { id: '304', username: 'Raider' },
            reason: 'Raid protection | By: CarolAdmin',
            createdTimestamp: 30000,
        },
        // Human-only ban (executorId !== botUserId) -> should be ignored
        {
            id: 'disc-human',
            action: 22,
            executorId: '777777777777777777',
            target: { id: '305', username: 'ManualBan' },
            reason: 'Manual Discord UI ban',
            createdTimestamp: 35000,
        },
    ],
});

assert.strictEqual(merged.total, 4);
assert.deepStrictEqual(merged.logs.map((r) => r.id), ['discord-disc-kick-1', 'mod-2', 'mod-1', 'mod-0']);
assert.strictEqual(merged.logs[0].moderatorName, 'CarolAdmin');
assert.strictEqual(merged.logs[0].reason, 'Raid protection');

// 3. Verify filtering by action type and moderator
const bansOnly = modAudit.getModerationLogs(guildId, { action: 'ban' });
assert.strictEqual(bansOnly.logs.length, 1);
assert.strictEqual(bansOnly.logs[0].id, 'mod-1');

const aliceOnly = modAudit.getModerationLogs(guildId, {
    moderator: '201',
    persisted: [{
        id: 'mod-0',
        guildId,
        action: 'warn',
        moderatorId: '201',
        moderatorName: 'AliceMod',
        targetId: '303',
        targetName: 'RuleBreaker',
        reason: 'Off-topic',
        timestamp: 5000,
    }],
});
assert.strictEqual(aliceOnly.logs.length, 2);
assert(aliceOnly.logs.every((l) => l.moderatorId === '201'));

const aliceTimeouts = modAudit.getModerationLogs(guildId, { action: 'timeout', moderator: '201' });
assert.strictEqual(aliceTimeouts.logs.length, 0);

// 4. Verify SSE throttle exemption for moderation events
const sseSource = fs.readFileSync(path.join(root, 'apps/api/src/utils/sse.js'), 'utf8');
assert(sseSource.includes("event !== 'moderation'"), 'sse.js must exempt moderation events from the 2s guild throttle');

// 5. Verify UI & API & navigation & locales contracts
const pageSource = fs.readFileSync(path.join(root, 'apps/web/src/pages/AuditLogs.jsx'), 'utf8');
assert(pageSource.includes('/moderation-logs'), 'AuditLogs.jsx must fetch /moderation-logs');
assert(pageSource.includes("addEventListener('moderation'"), 'AuditLogs.jsx must subscribe to SSE moderation events');
assert(pageSource.includes('id="audit-action-select"'), 'AuditLogs.jsx must include action type filter');
assert(pageSource.includes('id="audit-moderator-select"'), 'AuditLogs.jsx must include moderator filter');
assert(pageSource.includes('className="eb-row'), 'AuditLogs.jsx must render table rows with eb-row');
assert(pageSource.includes('className="empty-state'), 'AuditLogs.jsx must render empty-state inside table');

const navSource = fs.readFileSync(path.join(root, 'apps/web/src/nav.js'), 'utf8');
assert(navSource.includes("id: 'auditlogs'"), 'nav.js must register auditlogs page');

const appSource = fs.readFileSync(path.join(root, 'apps/web/src/App.jsx'), 'utf8');
assert(appSource.includes('auditlogs: AuditLogs'), 'App.jsx must mount AuditLogs');

for (const loc of ['de', 'fr', 'es', 'tr', 'ar']) {
    const locSource = fs.readFileSync(path.join(root, `apps/web/src/locales/${loc}.js`), 'utf8');
    assert(locSource.includes("'nav.auditlogs':"), `${loc}.js must translate nav.auditlogs`);
    assert(locSource.includes("'audit.filterByAction':"), `${loc}.js must translate audit.filterByAction`);
    assert(locSource.includes("'audit.filterByModerator':"), `${loc}.js must translate audit.filterByModerator`);
}

console.log('Audit logs backend, real-time SSE, and UI contract tests passed.');
