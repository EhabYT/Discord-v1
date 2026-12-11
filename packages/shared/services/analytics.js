const HOUR_MS = 60 * 60 * 1000;
const HOURS = 24;
const MAX_COMMAND_LOGS = 200;
const VALID_LOG_STATUSES = new Set(['success', 'error', 'pending', 'disabled', 'denied']);

const buckets = new Map(); // guildId -> Array(24) { messages, joins, commands }
const commandUsage = new Map(); // guildId -> Map(commandName -> count)
const commandLogs = new Map(); // guildId -> Array<CommandLogEntry> (newest first)
let globalCommands = 0;

function getBuckets(guildId) {
    if (!buckets.has(guildId)) {
        buckets.set(guildId, Array.from({ length: HOURS }, (_, i) => ({
            hour: i,
            ts: Date.now() - (HOURS - 1 - i) * HOUR_MS,
            messages: 0,
            joins: 0,
            commands: 0
        })));
    }
    return buckets.get(guildId);
}

function currentBucketIndex() {
    return new Date().getHours();
}

function trackMessage(guildId) {
    const b = getBuckets(guildId);
    b[currentBucketIndex()].messages++;
}

function trackJoin(guildId) {
    const b = getBuckets(guildId);
    b[currentBucketIndex()].joins++;
}

function trackCommand(guildId, commandName) {
    const b = getBuckets(guildId);
    b[currentBucketIndex()].commands++;
    globalCommands++;

    if (!commandUsage.has(guildId)) commandUsage.set(guildId, new Map());
    const usage = commandUsage.get(guildId);
    usage.set(commandName, (usage.get(commandName) || 0) + 1);
}

function cleanText(value, maxLen = 80) {
    if (value == null) return null;
    const text = String(value).trim();
    return text ? text.slice(0, maxLen) : null;
}

function normalizeCommandLog(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const guildId = cleanText(entry.guildId, 32);
    const command = cleanText(entry.command, 64);
    if (!guildId || !command) return null;

    const timestamp = Number.isFinite(Number(entry.timestamp)) ? Number(entry.timestamp) : Date.now();
    const durationRaw = entry.durationMs == null ? null : Number(entry.durationMs);
    const durationMs = Number.isFinite(durationRaw) && durationRaw >= 0 ? Math.round(durationRaw) : null;
    const status = VALID_LOG_STATUSES.has(entry.status) ? entry.status : 'success';

    return {
        id: cleanText(entry.id, 96) || `${timestamp}-${command}-${Math.random().toString(36).slice(2, 8)}`,
        guildId,
        command,
        subcommand: cleanText(entry.subcommand, 96),
        userId: cleanText(entry.userId, 32),
        username: cleanText(entry.username, 64) || 'Unknown',
        avatar: cleanText(entry.avatar, 300),
        channelId: cleanText(entry.channelId, 32),
        channelName: cleanText(entry.channelName, 100),
        status,
        durationMs,
        errorCode: cleanText(entry.errorCode, 48),
        timestamp,
    };
}

function recordCommandLog(entry) {
    const normalized = normalizeCommandLog(entry);
    if (!normalized) return null;
    const list = commandLogs.get(normalized.guildId) || [];
    const deduped = list.filter((item) => item.id !== normalized.id);
    const next = [normalized, ...deduped].slice(0, MAX_COMMAND_LOGS);
    commandLogs.set(normalized.guildId, next);
    return normalized;
}

function getCommandLogs(guildId, options = {}) {
    const gid = cleanText(guildId, 32);
    if (!gid) {
        return {
            logs: [],
            total: 0,
            summary: { total: 0, success: 0, error: 0, pending: 0, disabled: 0, avgDurationMs: 0 },
        };
    }

    const inMemory = commandLogs.get(gid) || [];
    const persisted = Array.isArray(options.persisted) ? options.persisted : [];
    const seen = new Set();
    const combined = [];

    for (const raw of [...inMemory, ...persisted]) {
        const item = normalizeCommandLog(raw);
        if (!item || item.guildId !== gid || seen.has(item.id)) continue;
        seen.add(item.id);
        combined.push(item);
    }

    combined.sort((a, b) => b.timestamp - a.timestamp);

    let success = 0;
    let error = 0;
    let pending = 0;
    let disabled = 0;
    let durationSum = 0;
    let durationCount = 0;

    for (const item of combined) {
        if (item.status === 'success') success += 1;
        else if (item.status === 'error') error += 1;
        else if (item.status === 'pending') pending += 1;
        else if (item.status === 'disabled' || item.status === 'denied') disabled += 1;
        if (typeof item.durationMs === 'number') {
            durationSum += item.durationMs;
            durationCount += 1;
        }
    }

    const statusFilter = cleanText(options.status, 24);
    const query = cleanText(options.q, 80)?.toLowerCase() || '';
    const limit = Math.max(1, Math.min(MAX_COMMAND_LOGS, Number(options.limit) || 100));

    const filtered = combined.filter((item) => {
        if (statusFilter && statusFilter !== 'all') {
            if (statusFilter === 'blocked') {
                if (item.status !== 'disabled' && item.status !== 'denied') return false;
            } else if (item.status !== statusFilter) {
                return false;
            }
        }
        if (query) {
            const hay = `${item.command} ${item.subcommand || ''} ${item.username || ''} ${item.userId || ''} ${item.channelName || ''} ${item.errorCode || ''}`.toLowerCase();
            if (!hay.includes(query)) return false;
        }
        return true;
    });

    return {
        logs: filtered.slice(0, limit),
        total: combined.length,
        summary: {
            total: combined.length,
            success,
            error,
            pending,
            disabled,
            avgDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
        },
    };
}

function getChart(guildId) {
    return getBuckets(guildId).map(b => ({
        hour: b.hour,
        label: `${String(b.hour).padStart(2, '0')}:00`,
        messages: b.messages,
        joins: b.joins,
        commands: b.commands
    }));
}

function getCommandUsage(guildId) {
    const usage = commandUsage.get(guildId) || new Map();
    const entries = [...usage.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, count }));
    const total = [...usage.values()].reduce((a, b) => a + b, 0);
    return { commands: entries, total };
}

function getSummary(guildId, guild) {
    const b = getBuckets(guildId);
    const messages24h = b.reduce((s, x) => s + x.messages, 0);
    const joins24h = b.reduce((s, x) => s + x.joins, 0);
    const commands24h = b.reduce((s, x) => s + x.commands, 0);
    const onlineCount = guild ? guild.members.cache.filter(m => m.presence?.status !== 'offline' && m.presence?.status).size : 0;
    return { messages24h, joins24h, commands24h, onlineCount, totalCommands: globalCommands };
}

function getGlobalTotal() { return globalCommands; }

// Sweep old data every 30 minutes
const bucketSweepTimer = setInterval(() => {
    const now = Date.now();
    for (const b of buckets.values()) {
        b.forEach(bucket => {
            if (now - bucket.ts > HOURS * HOUR_MS) {
                bucket.messages = 0;
                bucket.joins = 0;
                bucket.commands = 0;
                bucket.ts = now;
            }
        });
    }
}, 30 * 60 * 1000);
if (typeof bucketSweepTimer.unref === 'function') bucketSweepTimer.unref();

module.exports = {
    trackMessage,
    trackJoin,
    trackCommand,
    recordCommandLog,
    getCommandLogs,
    getChart,
    getCommandUsage,
    getSummary,
    getGlobalTotal,
};
