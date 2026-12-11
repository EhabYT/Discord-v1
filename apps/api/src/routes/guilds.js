const express = require('express');
const router = express.Router({ mergeParams: true });
const { db, databaseConfigIssue } = require('eb-bot-database');
const { EmbedBuilder, WebhookClient, PermissionsBitField } = require('discord.js');
const { sessionUserId } = require('../middleware/auth');
const guildAccess = require('../middleware/guild-access');
const { SYSTEM_ROLES, requireSystemRole } = require('../middleware/devauth');
const rl = require('../middleware/rate-limit');
const logger = require('eb-bot-shared/lib/logger');
const { performBackup } = require('eb-bot-shared/services/backup');
const { mapInBatches } = require('eb-bot-shared/utils/async');
const registerAnalyticsRoutes = require('./guilds/analytics');
const registerBoardRoutes = require('./guilds/board');
const registerVerificationRoutes = require('./guilds/verification');
const registerGiveawaysRoutes = require('./guilds/giveaways');
const registerMembersRoutes = require('./guilds/members');
const registerCommunityRoutes = require('./guilds/community');
const registerTicketsRoutes = require('./guilds/tickets');
const registerEngagementRoutes = require('./guilds/engagement');
const registerProgressionRoutes = require('./guilds/progression');

/** Strict http(s) URL check for Discord embed fields (setURL/setImage/... throw shapeshift 500s otherwise). */
function isHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        const url = new URL(value.trim());
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}

module.exports = (botClient) => {
    // Guard implementations live in middleware/guildAccess.js so that EVERY
    // guild-scoped router shares one definition. They were previously closures
    // here, which is why routes/permissions.js — mounted on a more specific
    // path and therefore matched first — inherited none of them and shipped
    // unauthenticated. Two copies of a security rule is how the next
    // divergence happens.
    const requirePerm = (minLevel) => guildAccess.requirePerm(botClient, minLevel);
    const hierarchyError = guildAccess.hierarchyError;
    // The bot-nickname section of Bot Controls is developer-only, like the
    // global presence endpoints in server.js.
    const developerOnly = requireSystemRole(botClient, SYSTEM_ROLES.DEVELOPER);

    // Apply validation to all routes in this router.
    // requirePerm(0) makes every route — including GETs — require a session.
    // Order matters: authenticate BEFORE resolving the guild, so an anonymous
    // caller cannot distinguish a real guild (401) from an unknown one (404).
    router.use(guildAccess.guildAccessStack(botClient, 0));

    router.get('/', async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const guild = req.guild;

            // Without a configured database the reads below hit the ephemeral
            // in-memory fallback (empty until this session writes something).
            // A configured-but-unreachable database still fails closed, so a
            // real outage is never masked as empty configuration.
            const databaseOnline = !databaseConfigIssue();
            // Single round-trip batch fetch: 11 parallel `db.get` calls occupied
            // up to 11 pool slots (pool default is 5, so 6 queued) on every
            // dashboard overview load. `mget` serves the same keys with one
            // indexed `WHERE key = ANY($1)` query.
            const batch = await db.mget([
                `automod_${guildId}`,
                `welcome_${guildId}`,
                `logging_${guildId}`,
                `djrole_${guildId}`,
                `xp_enabled_${guildId}`,
                `giveaways_${guildId}`,
                `commands_enabled_${guildId}`,
                `tickets_${guildId}`,
                `rewards_${guildId}`,
                `custom_filters_${guildId}`,
                `autoresponder_${guildId}`,
            ]);
            const automod = batch[`automod_${guildId}`];
            const welcome = batch[`welcome_${guildId}`];
            const logging = batch[`logging_${guildId}`];
            const djrole = batch[`djrole_${guildId}`];
            const xpEnabled = batch[`xp_enabled_${guildId}`];
            const giveaways = batch[`giveaways_${guildId}`];
            const commandsEnabled = batch[`commands_enabled_${guildId}`];
            const ticketsRaw = batch[`tickets_${guildId}`];
            const rewards = batch[`rewards_${guildId}`];
            const customFilters = batch[`custom_filters_${guildId}`];
            const autoresponder = batch[`autoresponder_${guildId}`];
            let tickets = ticketsRaw;
            if (!tickets) {
                const legacy = await db.get(`ticket_config_${guildId}`);
                if (legacy) {
                    tickets = legacy;
                    try { await db.set(`tickets_${guildId}`, legacy); } catch { /* ignore migrate error */ }
                }
            }

            const activeGiveaways = (giveaways || []).filter(g => g.active).length;

            const diagnostics = { status: 'Healthy', missingPermissions: [] };
            const botMember = guild.members.me;
            const required = [
                { bit: PermissionsBitField.Flags.ManageChannels, name: 'Manage Channels', feature: 'Slowmode/Lock' },
                { bit: PermissionsBitField.Flags.ModerateMembers, name: 'Moderate Members', feature: 'Timeout' },
                { bit: PermissionsBitField.Flags.BanMembers, name: 'Ban Members', feature: 'Ban' },
                { bit: PermissionsBitField.Flags.KickMembers, name: 'Kick Members', feature: 'Kick' },
                { bit: PermissionsBitField.Flags.ManageMessages, name: 'Manage Messages', feature: 'AutoMod/Cleanup' },
                { bit: PermissionsBitField.Flags.EmbedLinks, name: 'Embed Links', feature: 'Rich Messages' },
                { bit: PermissionsBitField.Flags.SendMessages, name: 'Send Messages', feature: 'Core Response' }
            ];

            required.forEach(p => {
                if (!botMember.permissions.has(p.bit)) {
                    diagnostics.missingPermissions.push({ name: p.name, feature: p.feature });
                }
            });

            if (diagnostics.missingPermissions.length > 0) {
                diagnostics.status = diagnostics.missingPermissions.length > 3 ? 'Critical' : 'Limited';
            }

            res.json({
                databaseOnline,
                degraded: !databaseOnline,
                guild: {
                    id: guild.id,
                    name: guild.name,
                    icon: guild.iconURL({ size: 128 }),
                    memberCount: guild.memberCount,
                    botNickname: botMember?.nickname || null,
                    botDisplayName: botMember?.displayName || botClient.user?.username || 'EB',
                    xpEnabled: xpEnabled !== false,
                    channels: guild.channels.cache
                        .filter(c => [0, 2, 4, 5, 13, 15].includes(c.type))
                        .map(c => ({ id: c.id, name: c.name, type: c.type })),
                    roles: guild.roles.cache
                        .filter(r => r.name !== '@everyone' && !r.managed)
                        .map(r => ({ id: r.id, name: r.name, color: r.hexColor, position: r.position })),
                    botHighestPosition: botMember?.roles.highest.position ?? 0,
                    botCanManageRoles: botMember ? botMember.permissions.has(PermissionsBitField.Flags.ManageRoles) : false
                },
                diagnostics,
                automod: automod || {},
                welcome: welcome || { enabled: false, message: '', channelId: null, autoRoleId: null },
                logging: logging || {},
                djrole,
                activeGiveaways,
                tickets: tickets || { categoryId: null, transcriptChannelId: null },
                commandsEnabled: commandsEnabled || {},
                rewards: rewards || [],
                customFilters: customFilters || [],
                autoresponder: autoresponder || []
            });
        } catch (err) { next(err); }
    });

    router.get('/leaderboard', rl.heavyRead('guild-leaderboard'), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const type = req.query.type || 'xp';
            const filterPrefix = type === 'xp' ? `xp_${guildId}_` : `stats_${guildId}_`;

            // Database-side top-15: previously every call transferred the full
            // prefix (up to 50,000 JSONB rows) to sort 15 in JavaScript.
            // topPrefix ranks in Postgres and returns 15 rows. Unknown types
            // keep the legacy unsorted first-15 behavior byte-for-byte.
            let entries = [];
            if (type === 'xp' || type === 'messages' || type === 'voice' || type === 'total') {
                const rows = await db.topPrefix(filterPrefix, { sort: type, limit: 15 });
                entries = rows.map(e => ({ userId: e.id.replace(filterPrefix, ''), ...e.value }));
            } else {
                const all = await db.allByPrefix(filterPrefix);
                entries = all
                    .map(e => ({ userId: e.id.replace(filterPrefix, ''), ...e.value }))
                    .slice(0, 15);
            }

            const enrichedEntries = await mapInBatches(entries, 8, async (entry) => {
                const cachedUser = botClient?.users?.cache?.get(entry.userId);
                const user = cachedUser || await botClient?.users?.fetch(entry.userId).catch(() => null);
                return {
                    ...entry,
                    username: user ? user.username : entry.userId,
                    avatar: user ? user.displayAvatarURL({ size: 32 }) : null,
                };
            });

            res.json(enrichedEntries);
        } catch (err) { next(err); }
    });

    router.get('/warnings', rl.heavyRead('guild-warnings'), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const prefix = `warnings_${guildId}_`;
            const allKeys = await db.allByPrefix(prefix);
            const warnings = allKeys
                .flatMap(e => (e.value || []).map((w, i) => ({
                    userId: e.id.replace(`warnings_${guildId}_`, ''),
                    ...w,
                    id: w.id || String(w.timestamp || i),
                })));
            // Optional bounded mode for old guilds: ?limit=N returns the N most
            // recent warnings instead of the full history. No parameter means
            // the legacy full list, byte-identical to before.
            const limit = Number.parseInt(req.query.limit, 10);
            if (Number.isFinite(limit) && limit > 0) {
                warnings.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                return res.json(warnings.slice(0, Math.min(limit, 2000)));
            }
            res.json(warnings);
        } catch (err) { next(err); }
    });

    router.get('/activity', async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const guild = req.guild;

            const ACTION_LABELS = {
                1: ['Guild Updated', 'server_update'],
                10: ['Channel Created', 'channel_create'],
                11: ['Channel Updated', 'channel_update'],
                12: ['Channel Deleted', 'channel_delete'],
                20: ['Member Kicked', 'kick'],
                21: ['Members Pruned', 'kick'],
                22: ['Member Banned', 'ban'],
                23: ['Member Unbanned', 'unban'],
                24: ['Member Updated', 'member_update'],
                25: ['Member Roles Updated', 'role_update'],
                30: ['Role Created', 'role_create'],
                31: ['Role Updated', 'role_update'],
                32: ['Role Deleted', 'role_delete'],
                40: ['Invite Created', 'invite'],
                42: ['Invite Deleted', 'invite'],
                50: ['Webhook Created', 'webhook'],
                51: ['Webhook Updated', 'webhook'],
                52: ['Webhook Deleted', 'webhook'],
                60: ['Emoji Created', 'emoji'],
                61: ['Emoji Updated', 'emoji'],
                62: ['Emoji Deleted', 'emoji'],
                72: ['Messages Deleted', 'msg_delete'],
                73: ['Messages Bulk Deleted', 'msg_delete'],
                74: ['Message Pinned', 'pin'],
                75: ['Message Unpinned', 'pin'],
                80: ['Integration Created', 'integration'],
                81: ['Integration Updated', 'integration'],
                82: ['Integration Deleted', 'integration'],
                83: ['Stage Instance Created', 'stage'],
                84: ['Stage Instance Updated', 'stage'],
                85: ['Stage Instance Deleted', 'stage'],
                110: ['Thread Created', 'thread'],
                111: ['Thread Updated', 'thread'],
                112: ['Thread Deleted', 'thread'],
                140: ['AutoMod Rule Created', 'automod'],
                141: ['AutoMod Rule Updated', 'automod'],
                142: ['AutoMod Rule Deleted', 'automod'],
                143: ['AutoMod Blocked Message', 'automod'],
            };
            const [audit, allKeys] = await Promise.all([
                guild.fetchAuditLogs({ limit: 25 }).catch(() => ({ entries: [] })),
                db.allByPrefix(`warnings_${guildId}_`)
            ]);

            const activities = [...audit.entries.values()].map(e => {
                const executor = botClient.users.cache.get(e.executorId);
                const [label, category] = ACTION_LABELS[e.action] || [`Action #${e.action}`, 'other'];
                const targetName = e.target ? (e.target.tag || e.target.username || e.target.name || e.target.id) : null;
                return {
                    type: 'audit',
                    action: e.action,
                    category,
                    label,
                    executor: { id: e.executorId, name: executor?.username || 'Unknown', avatar: executor?.displayAvatarURL({ size: 32 }) || null },
                    target: targetName ? { id: e.target?.id, name: targetName } : null,
                    reason: e.reason || null,
                    timestamp: e.createdTimestamp,
                    description: targetName ? `${label}: ${targetName}` : label,
                };
            });

            const warnings = allKeys
                .flatMap(e => (e.value || []).map(w => ({
                    type: 'warning',
                    userId: e.id.replace(`warnings_${guildId}_`, ''),
                    reason: w.reason,
                    moderator: w.moderator,
                    timestamp: w.timestamp || Date.now()
                })));

            const combined = [...activities, ...warnings]
                .sort((a, b) => b.timestamp - a.timestamp)
                .slice(0, 20);

            res.json(combined);
        } catch (err) { next(err); }
    });

    router.post('/automod', requirePerm(2), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const { setting, value, threshold } = req.body;
            const validSettings = ['antiSpam', 'antiLinks', 'antiInvite', 'badWords', 'caps', 'emojis', 'mentions'];
            if (!validSettings.includes(setting)) return res.status(400).json({ error: 'Invalid setting' });

            const automod = await db.get(`automod_${guildId}`) || {};
            if (['antiSpam', 'antiLinks', 'antiInvite', 'badWords'].includes(setting)) {
                automod[setting] = !!value;
            } else {
                if (!automod[setting]) automod[setting] = { enabled: false, threshold: 5 };
                if (typeof value !== 'undefined') automod[setting].enabled = !!value;
                if (threshold != null) { const thresholdNum = Number(threshold); if (Number.isFinite(thresholdNum)) automod[setting].threshold = thresholdNum; }
            }
            await db.set(`automod_${guildId}`, automod);
            res.json({ automod });
        } catch (err) { next(err); }
    });

    router.post('/welcome', requirePerm(3), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const { enabled, message, channelId, autoRoleId, embed,
                cardEnabled,
                leaveEnabled, leaveChannel, leaveMessage,
                dmEnabled, dmMessage } = req.body;
            const config = await db.get(`welcome_${guildId}`) || {};
            if (typeof enabled !== 'undefined') config.enabled = !!enabled;
            if (typeof message !== 'undefined') config.message = message;
            if (typeof channelId !== 'undefined') config.channelId = channelId;
            if (typeof autoRoleId !== 'undefined') config.autoRoleId = autoRoleId;
            if (typeof embed !== 'undefined') config.embed = embed;
            if (typeof cardEnabled !== 'undefined') config.cardEnabled = !!cardEnabled;
            if (typeof leaveEnabled !== 'undefined') config.leaveEnabled = !!leaveEnabled;
            if (typeof leaveChannel !== 'undefined') config.leaveChannel = leaveChannel;
            if (typeof leaveMessage !== 'undefined') config.leaveMessage = leaveMessage;
            if (typeof dmEnabled !== 'undefined') config.dmEnabled = !!dmEnabled;
            if (typeof dmMessage !== 'undefined') config.dmMessage = dmMessage;
            await db.set(`welcome_${guildId}`, config);
            res.json(config);
        } catch (err) { next(err); }
    });

    // Verification routes live in ./guilds/verification.js (second extraction
    // of the monolithic router). Registered here — not at the bottom with
    // analytics — so Express matching order is byte-identical to before.
    registerVerificationRoutes(router, { requirePerm, rl, hierarchyError });

    // Engagement routes live in ./guilds/engagement.js (seventh extraction).
    registerEngagementRoutes(router, { requirePerm, rl, botClient });

    registerCommunityRoutes(router, { requirePerm, botClient });

    // Staff-board routes live in ./guilds/board.js (first extraction of the
    // monolithic router). Registered here — not at the bottom with analytics —
    // so Express matching order is byte-identical to before the split.
    registerBoardRoutes(router, { requirePerm, rl });

    // Ticket routes live in ./guilds/tickets.js (sixth extraction).
    registerTicketsRoutes(router, { requirePerm, rl });

    router.get('/logs', async (req, res, next) => {
        try {
            const logging = await db.get(`logging_${req.params.guildId}`) || {};
            res.json(logging);
        } catch (err) { next(err); }
    });

    router.post('/logs', requirePerm(2), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const { type, channelId } = req.body;
            const validTypes = ['messages', 'msg_delete', 'bulk_delete', 'members', 'moderation', 'channels', 'voice', 'invites', 'mute_def', 'server_update', 'unban', 'role_update', 'member_leave', 'move', 'kick', 'role_delete', 'channel_delete', 'ban'];
            if (!validTypes.includes(type)) return res.status(400).json({ error: 'Invalid log type' });

            const logging = await db.get(`logging_${guildId}`) || {};
            logging[type] = channelId || null;
            await db.set(`logging_${guildId}`, logging);
            res.json(logging);
        } catch (err) { next(err); }
    });

    router.post('/config', requirePerm(3), developerOnly, async (req, res, next) => {
        try {
            const { xpEnabled, autoresponder, djRoleId } = req.body;
            if (typeof xpEnabled !== 'undefined') {
                await db.set(`xp_enabled_${req.params.guildId}`, !!xpEnabled);
            }
            if (Array.isArray(autoresponder)) {
                await db.set(`autoresponder_${req.params.guildId}`, autoresponder);
            }
            if (typeof djRoleId !== 'undefined') {
                await db.set(`djrole_${req.params.guildId}`, djRoleId || null);
            }
            res.json({ success: true });
        } catch (err) { next(err); }
    });

    router.get('/commands', async (req, res, next) => {
        try {
            const enabled = await db.get(`commands_enabled_${req.params.guildId}`) || {};
            const list = [];
            if (botClient?.commands) {
                for (const [name, cmd] of botClient.commands) {
                    let json = {};
                    try { json = cmd.data.toJSON(); } catch { /* ignore */ }
                    const opts = json.options || [];
                    const subs = opts.filter((o) => o.type === 1).map((o) => ({
                        name: o.name,
                        description: o.description || '',
                    }));
                    const groups = opts.filter((o) => o.type === 2).map((o) => ({
                        name: o.name,
                        description: o.description || '',
                        subs: (o.options || []).filter((s) => s.type === 1).map((s) => ({
                            name: s.name,
                            description: s.description || '',
                        })),
                    }));
                    list.push({
                        name,
                        description: json.description || '',
                        enabled: enabled[name] !== false,
                        subs,
                        groups,
                    });
                }
            }
            list.sort((a, b) => a.name.localeCompare(b.name));
            res.json({ commands: list, enabled, total: list.length });
        } catch (err) { next(err); }
    });

    // Giveaway routes live in ./guilds/giveaways.js (fourth extraction).
    registerGiveawaysRoutes(router, { requirePerm });

    // Member routes live in ./guilds/members.js (third extraction).
    registerMembersRoutes(router, { requirePerm, rl, hierarchyError, sessionUserId });

    // Progression routes live in ./guilds/progression.js (eighth extraction).
    registerProgressionRoutes(router, { requirePerm, rl });

    router.post('/nickname', requirePerm(3), developerOnly, async (req, res, next) => {
        try {
            const me = req.guild.members.me;
            if (!me) return res.status(503).json({ error: 'Bot member not available' });
            const raw = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
            if (raw.length > 32) return res.status(400).json({ error: 'Nickname must be 32 characters or less' });
            await me.setNickname(raw || null);
            res.json({
                success: true,
                nickname: me.nickname || null,
                displayName: me.displayName,
            });
        } catch (err) { next(err); }
    });

    router.post('/automod/custom', requirePerm(2), async (req, res, next) => {
        try {
            const { pattern } = req.body;
            if (!pattern) return res.status(400).json({ error: 'Missing pattern' });
            const filters = await db.get(`custom_filters_${req.params.guildId}`) || [];
            if (!filters.includes(pattern)) {
                filters.push(pattern);
                await db.set(`custom_filters_${req.params.guildId}`, filters);
            }
            res.json(filters);
        } catch (err) { next(err); }
    });

    router.post('/automod/custom/delete', requirePerm(2), async (req, res, next) => {
        try {
            const { pattern } = req.body;
            let filters = await db.get(`custom_filters_${req.params.guildId}`) || [];
            filters = filters.filter(f => f !== pattern);
            await db.set(`custom_filters_${req.params.guildId}`, filters);
            res.json(filters);
        } catch (err) { next(err); }
    });

    // POST /welcome/test — send a test welcome message to a channel
    router.post('/welcome/test', requirePerm(2), rl.botMessaging(), async (req, res, next) => {
        try {
            const { channelId } = req.body;
            const guild = req.guild;
            const config = await db.get(`welcome_${req.params.guildId}`) || {};
            const channel = channelId ? guild.channels.cache.get(channelId) : null;
            if (!channel) return res.status(400).json({ error: 'Channel not found' });
            const member = guild.members.me;
            const { formatWelcomeVars } = require('eb-bot-shared/utils/welcome-vars');
            const msg = formatWelcomeVars(config.message || 'Welcome {user} to {guild}!', { member });
            await channel.send({ content: `**[Test Welcome]** ${msg}` });
            res.json({ success: true });
        } catch (err) { next(err); }
    });

    router.post('/embed', requirePerm(3), rl.botMessaging(), async (req, res, next) => {
        try {
            const { channelId, title, titleUrl, description, color,
                author, authorIconUrl,
                footer, footerIconUrl,
                image, thumbnail, fields, addTimestamp } = req.body;
            const channel = req.guild.channels.cache.get(channelId);
            if (!channel) return res.status(404).json({ error: 'Channel not found' });

            // Discord builder validation throws (HTTP 500 + full stack in the
            // logs) on the first bad value. Reject bad input here with 400.
            const urlFields = { titleUrl, authorIconUrl, footerIconUrl, image, thumbnail };
            for (const [name, value] of Object.entries(urlFields)) {
                if (value != null && value !== '' && !isHttpUrl(value)) {
                    return res.status(400).json({ error: `Invalid ${name}: must be an http(s) URL` });
                }
            }
            if (title != null && String(title).length > 256) {
                return res.status(400).json({ error: 'Title must be 256 characters or fewer' });
            }
            if (description != null && String(description).length > 4096) {
                return res.status(400).json({ error: 'Description must be 4096 characters or fewer' });
            }
            if (author != null && String(author).length > 256) {
                return res.status(400).json({ error: 'Author name must be 256 characters or fewer' });
            }
            if (footer != null && String(footer).length > 2048) {
                return res.status(400).json({ error: 'Footer text must be 2048 characters or fewer' });
            }
            if (color != null && color !== '') {
                try { require('discord.js').resolveColor(color); } catch {
                    return res.status(400).json({ error: 'Invalid color: use #rrggbb, a 0-16777215 number, or a color name' });
                }
            }
            if (Array.isArray(fields)) {
                if (fields.length > 25) return res.status(400).json({ error: 'At most 25 fields are allowed' });
                for (const field of fields) {
                    if (field && (String(field.name || '').length > 256 || String(field.value || '').length > 1024)) {
                        return res.status(400).json({ error: 'Field names allow 256 and values 1024 characters' });
                    }
                }
            }

            const embed = new EmbedBuilder().setColor(color || '#00fbff');
            if (title) { embed.setTitle(title); if (titleUrl) embed.setURL(titleUrl); }
            if (description) embed.setDescription(description);
            if (author) embed.setAuthor({ name: author, iconURL: authorIconUrl || null });
            if (footer) embed.setFooter({ text: footer, iconURL: footerIconUrl || null });
            if (image) embed.setImage(image);
            if (thumbnail) embed.setThumbnail(thumbnail);
            if (addTimestamp) embed.setTimestamp();
            if (fields?.length) embed.addFields(fields.filter(f => f.name && f.value).map(f => ({ name: f.name, value: f.value, inline: !!f.inline })));

            await channel.send({ embeds: [embed] });
            res.json({ success: true });
        } catch (err) { next(err); }
    });

    // ── Security Config (Anti-Raid / Anti-Spam) ──
    router.get('/security', async (req, res, next) => {
        try {
            const config = await db.get(`security_${req.params.guildId}`) || {};
            res.json(config);
        } catch (err) { next(err); }
    });

    router.post('/security', requirePerm(3), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const { antiRaid, antiSpam } = req.body;
            const config = await db.get(`security_${guildId}`) || {};
            if (antiRaid) config.antiRaid = { ...config.antiRaid, ...antiRaid };
            if (antiSpam) config.antiSpam = { ...config.antiSpam, ...antiSpam };
            await db.set(`security_${guildId}`, config);
            res.json(config);
        } catch (err) { next(err); }
    });

    router.post('/commands/toggle', requirePerm(3), async (req, res, next) => {
        try {
            const { commandName, enabled } = req.body;
            if (!commandName) return res.status(400).json({ error: 'Missing command name' });
            const current = await db.get(`commands_enabled_${req.params.guildId}`) || {};
            current[commandName] = !!enabled;
            await db.set(`commands_enabled_${req.params.guildId}`, current);
            res.json(current);
        } catch (err) { next(err); }
    });

    // Admin-only: a backup is a full configuration dump. It previously sat at

    // level 0, handing Viewers confessions_* (with author ids) and every

    // security/automod setting — routing around the redaction on /confessions.

    router.get('/backup', requirePerm(3), developerOnly, rl.heavyRead(), async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const backup = await performBackup(guildId, db);
            res.json(backup);
        } catch (err) { next(err); }
    });

    router.post('/restore', requirePerm(3), developerOnly, rl.restore(), async (req, res, next) => {
        try {
            const backup = req.body;
            const { validateBackupStructure, sanitizeBackup } = require('eb-bot-shared/services/backup');

            // Validate backup structure
            const validation = validateBackupStructure(backup, req.params.guildId);
            if (!validation.valid) {
                return res.status(400).json({ error: 'Invalid backup data', details: validation.errors });
            }

            // Sanitize and restore
            const sanitized = sanitizeBackup(backup, req.params.guildId);
            let restored = 0;
            for (const [key, value] of Object.entries(sanitized)) {
                await db.set(key, value);
                restored += 1;
            }
            res.json({ success: true, restored });
        } catch (err) { next(err); }
    });

    router.get('/backup-config', requirePerm(3), async (req, res, next) => {
        try {
            const { getBackupConfig } = require('eb-bot-shared/services/backup');
            const config = await getBackupConfig(req.params.guildId, db);
            res.json(config);
        } catch (err) { next(err); }
    });

    router.post('/backup-config', requirePerm(3), async (req, res, next) => {
        try {
            const { saveBackupConfig } = require('eb-bot-shared/services/backup');
            const { enabled, intervalHours, maxBackups, keys } = req.body;
            const update = {};
            if (typeof enabled !== 'undefined') update.enabled = !!enabled;
            if (typeof intervalHours !== 'undefined') update.intervalHours = Number(intervalHours);
            if (typeof maxBackups !== 'undefined') update.maxBackups = Number(maxBackups);
            if (Array.isArray(keys)) update.keys = keys;
            const config = await saveBackupConfig(req.params.guildId, db, update);
            res.json(config);
        } catch (err) { next(err); }
    });

    router.get('/backup-status', requirePerm(2), (req, res, next) => {
        try {
            const { getBackupDir } = require('eb-bot-shared/services/backup');
            const fs = require('fs');
            const path = require('path');
            const dir = getBackupDir();
            const guildId = req.params.guildId;
            let count = 0;
            let lastBackup = null;
            try {
                const files = fs.readdirSync(dir)
                    .filter(f => f.startsWith(`backup_${guildId}_`) && f.endsWith('.json'))
                    .sort();
                count = files.length;
                if (files.length > 0) {
                    const stat = fs.statSync(path.join(dir, files[files.length - 1]));
                    lastBackup = stat.mtime.toISOString();
                }
            } catch { /* no backups yet */ }
            res.json({ count, lastBackup });
        } catch (err) { next(err); }
    });

    router.get('/backups', requirePerm(3), rl.heavyRead('guild-backups'), (req, res, next) => {
        try {
            const { getBackupDir } = require('eb-bot-shared/services/backup');
            const fs = require('fs');
            const path = require('path');
            const dir = getBackupDir();
            const guildId = req.params.guildId;
            const backups = [];
            try {
                const files = fs.readdirSync(dir)
                    .filter(f => f.startsWith(`backup_${guildId}_`) && f.endsWith('.json'))
                    .sort()
                    .reverse();
                for (const file of files) {
                    const filepath = path.join(dir, file);
                    const stat = fs.statSync(filepath);
                    backups.push({
                        filename: file,
                        size: stat.size,
                        createdAt: stat.mtime.toISOString(),
                    });
                }
            } catch { /* no backups yet */ }
            res.json({ backups });
        } catch (err) { next(err); }
    });

    router.delete('/backups/:filename', requirePerm(3), (req, res, next) => {
        try {
            const { getBackupDir } = require('eb-bot-shared/services/backup');
            const fs = require('fs');
            const path = require('path');
            const dir = getBackupDir();
            const guildId = req.params.guildId;
            const { filename } = req.params;
            // Validate filename to prevent path traversal
            if (!filename.startsWith(`backup_${guildId}_`) || !filename.endsWith('.json') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
                return res.status(400).json({ error: 'Invalid backup filename' });
            }
            const filepath = path.join(dir, filename);
            if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'Backup not found' });
            fs.unlinkSync(filepath);
            res.json({ success: true, filename });
        } catch (err) { next(err); }
    });

    router.post('/restore-from-backup', requirePerm(3), rl.restore(), async (req, res, next) => {
        try {
            const { filename } = req.body;
            if (!filename || typeof filename !== 'string') return res.status(400).json({ error: 'Filename required' });
            const { getBackupDir, validateBackupStructure, sanitizeBackup, verifyChecksum } = require('eb-bot-shared/services/backup');
            const fs = require('fs');
            const path = require('path');
            const dir = getBackupDir();
            const guildId = req.params.guildId;

            // Validate filename to prevent path traversal
            if (!filename.startsWith(`backup_${guildId}_`) || !filename.endsWith('.json') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
                return res.status(400).json({ error: 'Invalid backup filename' });
            }

            const filepath = path.join(dir, filename);
            if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'Backup not found' });

            // Read and parse backup file
            const content = JSON.parse(fs.readFileSync(filepath, 'utf8'));

            // Validate backup structure
            const validation = validateBackupStructure(content, guildId);
            if (!validation.valid) {
                return res.status(400).json({ error: 'Backup file is invalid', details: validation.errors });
            }

            // Verify integrity if checksum is present
            if (content._meta?.checksum) {
                const integrity = verifyChecksum(
                    { ...content, _meta: { ...content._meta, checksum: undefined } },
                    content._meta.checksum,
                    guildId
                );
                if (!integrity.valid) {
                    return res.status(400).json({ error: integrity.error });
                }
            }

            // Sanitize and restore
            const sanitized = sanitizeBackup(content, guildId);
            let restored = 0;
            for (const [key, value] of Object.entries(sanitized)) {
                await db.set(key, value);
                restored += 1;
            }

            res.json({ success: true, restored, filename });
        } catch (err) { next(err); }
    });

    router.post('/leave', requirePerm(3), developerOnly, async (req, res, next) => {
        try {
            await req.guild.leave();
            res.json({ success: true });
        } catch (err) { next(err); }
    });

    router.post('/autoresponder', requirePerm(2), async (req, res, next) => {
        try {
            const { trigger, response } = req.body;
            if (!trigger || !response) return res.status(400).json({ error: 'Trigger and response required' });
            const responders = await db.get(`autoresponder_${req.params.guildId}`) || [];
            responders.push({ trigger, response, exact: !!req.body.exact, id: Date.now().toString() });
            await db.set(`autoresponder_${req.params.guildId}`, responders);
            res.json({ success: true, responders });
        } catch (err) { next(err); }
    });

    router.delete('/autoresponder/:id', requirePerm(2), async (req, res, next) => {
        try {
            const { guildId, id } = req.params;
            let responders = await db.get(`autoresponder_${guildId}`) || [];
            responders = responders.filter(r => r.id !== id);
            await db.set(`autoresponder_${guildId}`, responders);
            res.json({ success: true, responders });
        } catch (err) { next(err); }
    });

    router.post('/webhook-logs', requirePerm(3), developerOnly, async (req, res, next) => {
        try {
            const { url } = req.body;
            if (!url) return res.status(400).json({ error: 'URL required' });
            await db.set(`webhook_logs_${req.params.guildId}`, url);
            await sendToWebhook(req.params.guildId, { title: '🛰️ Log Bridge Established', description: `The dashboard audit bridge has been successfully established.\n**Executor:** System`, color: 0x00fbff });
            res.json({ success: true });
        } catch (err) { next(err); }
    });

    async function sendToWebhook(guildId, embedData) {
        try {
            const url = await db.get(`webhook_logs_${guildId}`);
            if (!url) return;
            const webhook = new WebhookClient({ url });
            const embed = new EmbedBuilder(embedData).setTimestamp().setFooter({ text: 'EB Bot Audit Log' });
            await webhook.send({ embeds: [embed] });
        } catch (err) { logger.error('Webhook fail', { error: err.message }); }
    }

    // ── User Profile (for modal) ──
    router.get('/user/:userId', async (req, res, next) => {
        try {
            const { guildId, userId } = req.params;
            const member = await req.guild.members.fetch(userId).catch(() => null);
            if (!member) return res.status(404).json({ error: 'Member not found' });

            const xp = await db.get(`xp_${guildId}_${userId}`) || { textLevel: 0, textXp: 0 };
            const stats = await db.get(`stats_${guildId}_${userId}`) || { messages: 0, voiceTime: 0 };
            const warnings = (await db.get(`warnings_${guildId}_${userId}`) || []).length;

            res.json({
                id: member.id,
                username: member.user.username,
                displayName: member.displayName,
                tag: member.user.tag || member.user.username,
                avatar: member.user.displayAvatarURL({ size: 128 }),
                joinedAt: member.joinedAt,
                roles: member.roles.cache
                    .filter(r => r.name !== '@everyone')
                    .map(r => ({ id: r.id, name: r.name, color: r.hexColor })),
                xp,
                stats,
                warnings
            });
        } catch (err) { next(err); }
    });

    // ── Growth Chart Data ──
    router.get('/growth', async (req, res, next) => {
        try {
            const guild = req.guild;
            const key = `growth_${guild.id}`;
            const today = new Date().toISOString().slice(0, 10);
            let history = (await db.get(key)) || [];

            if (!history.find(p => p.date === today)) {
                history.push({ date: today, count: guild.memberCount });
                history = history.slice(-30);
                await db.set(key, history);
            } else {
                history = history.map(p => p.date === today ? { ...p, count: guild.memberCount } : p);
                await db.set(key, history);
            }

            const last7 = history.slice(-7);
            res.json({
                labels: last7.map(p => new Date(p.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'short' })),
                data: last7.map(p => p.count)
            });
        } catch (err) { next(err); }
    });

    // ── Recent Bot Command Logs ──
    router.get('/command-logs', async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const analytics = require('eb-bot-shared/services/analytics');
            const persisted = await db.get(`command_logs_${guildId}`).catch(() => []);
            const result = analytics.getCommandLogs(guildId, {
                limit: req.query.limit,
                status: req.query.status,
                q: req.query.q,
                persisted: Array.isArray(persisted) ? persisted : [],
            });
            res.json(result);
        } catch (err) { next(err); }
    });

    // ── Real-Time Bot Moderation Audit Logs ──
    router.get('/moderation-logs', async (req, res, next) => {
        try {
            const { guildId } = req.params;
            const action = typeof req.query.action === 'string' ? req.query.action.slice(0, 32) : '';
            const moderator = typeof req.query.moderator === 'string' ? req.query.moderator.slice(0, 64) : '';
            const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
            const limit = Math.max(1, Math.min(200, Number.parseInt(req.query.limit, 10) || 100));

            const modAudit = require('eb-bot-shared/services/moderation-audit');
            const [persisted, audit] = await Promise.all([
                db.get(`mod_audit_${guildId}`).catch(() => []),
                typeof req.guild?.fetchAuditLogs === 'function'
                    ? req.guild.fetchAuditLogs({ limit: 35 }).catch(() => null)
                    : Promise.resolve(null),
            ]);

            const discordAudit = audit?.entries ? [...audit.entries.values()] : [];
            const result = modAudit.getModerationLogs(guildId, {
                action,
                moderator,
                q,
                limit,
                persisted: Array.isArray(persisted) ? persisted : [],
                discordAudit,
                botUserId: botClient?.user?.id || null,
                botUsername: botClient?.user?.username || 'Bot',
                usersCache: botClient?.users?.cache || null,
            });
            res.json(result);
        } catch (err) { next(err); }
    });

    // Domain modules register on this already-protected router so the global
    // guild access stack and route ordering remain authoritative.
    registerAnalyticsRoutes(router);

    return router;
};
