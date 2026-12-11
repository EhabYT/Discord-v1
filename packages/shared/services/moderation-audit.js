const { EventEmitter } = require('events');

const MAX_MOD_LOGS = 200;
const modLogsByGuild = new Map();
const modAuditBus = new EventEmitter();
modAuditBus.setMaxListeners(50);

const ACTION_DEFS = {
    ban: { label: 'Ban', category: 'punishment' },
    softban: { label: 'Softban', category: 'punishment' },
    unban: { label: 'Unban', category: 'punishment' },
    kick: { label: 'Kick', category: 'punishment' },
    timeout: { label: 'Timeout', category: 'punishment' },
    untimeout: { label: 'Untimeout', category: 'punishment' },
    warn: { label: 'Warn', category: 'warning' },
    removewarn: { label: 'Remove Warn', category: 'warning' },
    clear: { label: 'Clear Messages', category: 'channel' },
    slowmode: { label: 'Slowmode', category: 'channel' },
    lockdown: { label: 'Lockdown', category: 'channel' },
    unlock: { label: 'Unlock', category: 'channel' },
    vmute: { label: 'Voice Mute', category: 'voice' },
    unvmute: { label: 'Voice Unmute', category: 'voice' },
    nickname: { label: 'Nickname', category: 'record' },
    note: { label: 'Staff Note', category: 'record' },
};

function cleanText(value, maxLen = 120) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanAction(value) {
    const raw = cleanText(value, 32);
    if (!raw) return 'other';
    const key = raw.toLowerCase();
    return ACTION_DEFS[key] ? key : key;
}

function formatDurationMs(ms) {
    const total = Number(ms);
    if (!Number.isFinite(total) || total <= 0) return null;
    const secs = Math.round(total / 1000);
    if (secs < 60) return `${secs}s`;
    const mins = Math.round(secs / 60);
    if (mins < 60) return `${mins}m`;
    const hours = Math.round(mins / 60);
    if (hours < 48) return `${hours}h`;
    const days = Math.round(hours / 24);
    return `${days}d`;
}

function normalizeModerationEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const guildId = cleanText(String(raw.guildId || ''), 32);
    const action = cleanAction(raw.action);
    if (!guildId || !action) return null;

    const def = ACTION_DEFS[action] || { label: action, category: 'other' };
    const ts = Number(raw.timestamp ?? raw.ts);
    const timestamp = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
    const moderatorId = cleanText(raw.moderatorId != null ? String(raw.moderatorId) : null, 32);
    const moderatorName = cleanText(raw.moderatorName || raw.moderator, 64) || 'Bot';
    const targetId = cleanText(raw.targetId != null ? String(raw.targetId) : null, 32);
    const targetName = cleanText(raw.targetName, 80);

    const fallbackId = `${timestamp}-${action}-${moderatorId || moderatorName}-${targetId || targetName || 'guild'}`;
    return {
        id: cleanText(String(raw.id || ''), 120) || fallbackId,
        guildId,
        action,
        actionLabel: cleanText(raw.actionLabel, 48) || def.label,
        category: cleanText(raw.category, 24) || def.category,
        moderatorId,
        moderatorName,
        moderatorAvatar: cleanText(raw.moderatorAvatar, 512),
        targetId,
        targetName,
        targetAvatar: cleanText(raw.targetAvatar, 512),
        targetType: cleanText(raw.targetType, 24) || 'user',
        reason: cleanText(raw.reason, 500),
        duration: cleanText(raw.duration, 48),
        details: cleanText(raw.details, 200),
        channelId: cleanText(raw.channelId != null ? String(raw.channelId) : null, 32),
        channelName: cleanText(raw.channelName, 100),
        source: cleanText(raw.source, 24) || 'command',
        timestamp,
    };
}

function getModBucket(guildId) {
    let list = modLogsByGuild.get(guildId);
    if (!list) {
        list = [];
        modLogsByGuild.set(guildId, list);
    }
    return list;
}

function recordModerationAction(raw) {
    const entry = normalizeModerationEntry(raw);
    if (!entry) return null;

    const list = getModBucket(entry.guildId);
    const existingIdx = list.findIndex((item) => item.id === entry.id);
    if (existingIdx !== -1) {
        list[existingIdx] = { ...list[existingIdx], ...entry };
    } else {
        list.unshift(entry);
        if (list.length > MAX_MOD_LOGS) list.length = MAX_MOD_LOGS;
    }

    modAuditBus.emit('action', entry);
    return entry;
}

function subscribeModerationActions(listener) {
    if (typeof listener !== 'function') return () => {};
    modAuditBus.on('action', listener);
    return () => modAuditBus.off('action', listener);
}

function extractDiscordAuditExecutor(reason, fallbackName) {
    const text = cleanText(reason, 500);
    if (!text) return { cleanReason: null, moderatorName: fallbackName || 'Bot' };

    const byPipe = text.match(/^(.*?)\s*\|\s*By:\s*(.+)$/i);
    if (byPipe) {
        return {
            cleanReason: cleanText(byPipe[1], 500),
            moderatorName: cleanText(byPipe[2], 64) || fallbackName || 'Bot',
        };
    }

    const mutedBy = text.match(/^(?:Muted|Unmuted)\s+by\s+([^:]+):\s*(.*)$/i);
    if (mutedBy) {
        return {
            cleanReason: cleanText(mutedBy[2], 500),
            moderatorName: cleanText(mutedBy[1], 64) || fallbackName || 'Bot',
        };
    }

    const timeoutRemoved = text.match(/^Timeout removed by\s+(.+)$/i);
    if (timeoutRemoved) {
        return {
            cleanReason: null,
            moderatorName: cleanText(timeoutRemoved[1], 64) || fallbackName || 'Bot',
        };
    }

    return { cleanReason: text, moderatorName: fallbackName || 'Bot' };
}

function mapDiscordAuditEntry(guildId, entry, { botUserId, botUsername, usersCache } = {}) {
    if (!entry || !guildId) return null;
    if (botUserId && entry.executorId && String(entry.executorId) !== String(botUserId)) {
        return null;
    }

    let action = null;
    let duration = null;
    let targetType = 'user';

    // Discord AuditLogEvent numeric codes (v14):
    // 20: MemberKick, 22: MemberBanAdd, 23: MemberBanRemove, 24: MemberUpdate, 73: MessageBulkDelete
    if (entry.action === 22) action = 'ban';
    else if (entry.action === 23) action = 'unban';
    else if (entry.action === 20) action = 'kick';
    else if (entry.action === 24) {
        const timeoutChange = Array.isArray(entry.changes)
            ? entry.changes.find((c) => c.key === 'communication_disabled_until')
            : null;
        if (!timeoutChange) return null;
        if (timeoutChange.new) {
            action = 'timeout';
            const until = Date.parse(timeoutChange.new);
            if (Number.isFinite(until) && until > entry.createdTimestamp) {
                duration = formatDurationMs(until - entry.createdTimestamp);
            }
        } else {
            action = 'untimeout';
        }
    } else if (entry.action === 73) {
        action = 'clear';
        targetType = 'channel';
    } else {
        return null;
    }

    const executor = entry.executor || (usersCache && entry.executorId ? usersCache.get(entry.executorId) : null);
    const { cleanReason, moderatorName } = extractDiscordAuditExecutor(
        entry.reason,
        executor?.username || botUsername || 'Bot'
    );

    const target = entry.target || null;
    const targetId = target?.id ? String(target.id) : (entry.targetId ? String(entry.targetId) : null);
    const targetName = target
        ? (target.tag || target.username || target.name || targetId)
        : targetId;
    const targetAvatar = target && typeof target.displayAvatarURL === 'function'
        ? target.displayAvatarURL({ size: 64 })
        : null;

    return normalizeModerationEntry({
        id: `discord-${entry.id || `${entry.createdTimestamp}-${action}-${targetId || 'x'}`}`,
        guildId,
        action,
        moderatorId: entry.executorId ? String(entry.executorId) : (botUserId ? String(botUserId) : null),
        moderatorName,
        moderatorAvatar: executor && typeof executor.displayAvatarURL === 'function'
            ? executor.displayAvatarURL({ size: 64 })
            : null,
        targetId,
        targetName,
        targetAvatar,
        targetType,
        reason: cleanReason,
        duration,
        channelId: entry.extra?.channel?.id || null,
        channelName: entry.extra?.channel?.name || null,
        details: entry.extra?.count ? `${entry.extra.count} messages` : null,
        source: 'discord',
        timestamp: entry.createdTimestamp || Date.now(),
    });
}

function isNearDuplicate(existing, candidate) {
    if (!existing || !candidate) return false;
    if (existing.id === candidate.id) return true;
    const compatibleAction = existing.action === candidate.action
        || (existing.action === 'softban' && (candidate.action === 'ban' || candidate.action === 'unban'));
    if (!compatibleAction) return false;
    if ((existing.targetId || '') !== (candidate.targetId || '')) return false;
    return Math.abs((existing.timestamp || 0) - (candidate.timestamp || 0)) <= 15_000;
}

function getModerationLogs(guildId, options = {}) {
    const memory = getModBucket(guildId);
    const persisted = Array.isArray(options.persisted) ? options.persisted : [];
    const discordRaw = Array.isArray(options.discordAudit) ? options.discordAudit : [];

    const byId = new Map();
    const mergedPrimary = [];

    for (const raw of [...persisted, ...memory]) {
        const item = normalizeModerationEntry(raw);
        if (!item) continue;
        byId.set(item.id, item);
    }

    for (const item of byId.values()) {
        mergedPrimary.push(item);
    }

    for (const rawAudit of discordRaw) {
        const mapped = mapDiscordAuditEntry(guildId, rawAudit, {
            botUserId: options.botUserId,
            botUsername: options.botUsername,
            usersCache: options.usersCache,
        });
        if (!mapped) continue;
        if (mergedPrimary.some((existing) => isNearDuplicate(existing, mapped))) continue;
        mergedPrimary.push(mapped);
    }

    const combined = mergedPrimary
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, MAX_MOD_LOGS);

    const actionCounts = new Map();
    const moderatorMap = new Map();
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    let punishments = 0;
    let channelActions = 0;
    let warningsAndNotes = 0;
    let last24h = 0;

    for (const item of combined) {
        actionCounts.set(item.action, (actionCounts.get(item.action) || 0) + 1);

        const modKey = item.moderatorId || `name:${item.moderatorName.toLowerCase()}`;
        const existingMod = moderatorMap.get(modKey);
        if (existingMod) {
            existingMod.count += 1;
            if (!existingMod.avatar && item.moderatorAvatar) existingMod.avatar = item.moderatorAvatar;
        } else {
            moderatorMap.set(modKey, {
                key: modKey,
                id: item.moderatorId || null,
                name: item.moderatorName,
                avatar: item.moderatorAvatar || null,
                count: 1,
            });
        }

        if (item.category === 'punishment') punishments += 1;
        else if (item.category === 'channel' || item.category === 'voice') channelActions += 1;
        else if (item.category === 'warning' || item.category === 'record') warningsAndNotes += 1;
        if (item.timestamp >= cutoff24h) last24h += 1;
    }

    const actionFilter = cleanText(options.action, 32)?.toLowerCase() || '';
    const moderatorFilter = cleanText(options.moderator, 64) || '';
    const query = cleanText(options.q, 100)?.toLowerCase() || '';
    const limit = Math.max(1, Math.min(MAX_MOD_LOGS, Number(options.limit) || 100));

    const filtered = combined.filter((item) => {
        if (actionFilter && actionFilter !== 'all' && item.action !== actionFilter) {
            return false;
        }
        if (moderatorFilter && moderatorFilter !== 'all') {
            const modKey = item.moderatorId || `name:${item.moderatorName.toLowerCase()}`;
            const matchesId = item.moderatorId && item.moderatorId === moderatorFilter;
            const matchesKey = modKey === moderatorFilter;
            const matchesName = item.moderatorName.toLowerCase() === moderatorFilter.toLowerCase();
            if (!matchesId && !matchesKey && !matchesName) return false;
        }
        if (query) {
            const hay = [
                item.action,
                item.actionLabel,
                item.moderatorName,
                item.moderatorId,
                item.targetName,
                item.targetId,
                item.reason,
                item.duration,
                item.details,
                item.channelName,
            ].filter(Boolean).join(' ').toLowerCase();
            if (!hay.includes(query)) return false;
        }
        return true;
    });

    const actions = [...actionCounts.entries()]
        .map(([action, count]) => ({
            action,
            label: ACTION_DEFS[action]?.label || action,
            count,
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    const moderators = [...moderatorMap.values()]
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return {
        logs: filtered.slice(0, limit),
        total: combined.length,
        actions,
        moderators,
        summary: {
            total: combined.length,
            punishments,
            channelActions,
            warningsAndNotes,
            last24h,
            moderatorCount: moderators.length,
        },
    };
}

function getGuildModerationSnapshot(guildId, limit = 100) {
    return getModBucket(guildId).slice(0, limit);
}

module.exports = {
    ACTION_DEFS,
    formatDurationMs,
    normalizeModerationEntry,
    recordModerationAction,
    subscribeModerationActions,
    mapDiscordAuditEntry,
    getModerationLogs,
    getGuildModerationSnapshot,
};
