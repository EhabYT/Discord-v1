import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ShieldAlert, RefreshCw, Search, Download, Ban, UserX, Clock, AlertTriangle,
  Unlock, Lock, Trash2, VolumeX, Volume2, Tag, FileText, Pause, Play,
  Hash, Server, Users, CheckCircle2, X, Shield,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import api from '../api.js';
import { useI18n } from '../i18n.jsx';
import { timeAgo } from '../lib/time.js';

const ACTION_META = {
  ban:        { labelKey: 'audit.action.ban',        fallback: 'Ban',            badgeClass: 'cyber-badge-red',    icon: Ban },
  softban:    { labelKey: 'audit.action.softban',    fallback: 'Softban',        badgeClass: 'cyber-badge-red',    icon: Ban },
  unban:      { labelKey: 'audit.action.unban',      fallback: 'Unban',          badgeClass: 'cyber-badge-green',  icon: CheckCircle2 },
  kick:       { labelKey: 'audit.action.kick',       fallback: 'Kick',           badgeClass: 'cyber-badge-yellow', icon: UserX },
  timeout:    { labelKey: 'audit.action.timeout',    fallback: 'Timeout',        badgeClass: 'cyber-badge-yellow', icon: Clock },
  untimeout:  { labelKey: 'audit.action.untimeout',  fallback: 'Untimeout',      badgeClass: 'cyber-badge-green',  icon: CheckCircle2 },
  warn:       { labelKey: 'audit.action.warn',       fallback: 'Warn',           badgeClass: 'cyber-badge-yellow', icon: AlertTriangle },
  removewarn: { labelKey: 'audit.action.removewarn', fallback: 'Remove Warn',    badgeClass: 'cyber-badge-cyan',   icon: CheckCircle2 },
  clear:      { labelKey: 'audit.action.clear',      fallback: 'Clear Messages', badgeClass: 'cyber-badge-cyan',   icon: Trash2 },
  slowmode:   { labelKey: 'audit.action.slowmode',   fallback: 'Slowmode',       badgeClass: 'cyber-badge-cyan',   icon: Clock },
  lockdown:   { labelKey: 'audit.action.lockdown',   fallback: 'Lockdown',       badgeClass: 'cyber-badge-red',    icon: Lock },
  unlock:     { labelKey: 'audit.action.unlock',     fallback: 'Unlock',         badgeClass: 'cyber-badge-green',  icon: Unlock },
  vmute:      { labelKey: 'audit.action.vmute',      fallback: 'Voice Mute',     badgeClass: 'cyber-badge-purple', icon: VolumeX },
  unvmute:    { labelKey: 'audit.action.unvmute',    fallback: 'Voice Unmute',   badgeClass: 'cyber-badge-green',  icon: Volume2 },
  nickname:   { labelKey: 'audit.action.nickname',   fallback: 'Nickname',       badgeClass: 'cyber-badge-cyan',   icon: Tag },
  note:       { labelKey: 'audit.action.note',       fallback: 'Staff Note',     badgeClass: 'cyber-badge-purple', icon: FileText },
};

const QUICK_ACTION_PILLS = ['ban', 'kick', 'timeout', 'warn', 'clear', 'lockdown'];

function getActionMeta(action) {
  return ACTION_META[action] || {
    labelKey: `audit.action.${action}`,
    fallback: action ? action.charAt(0).toUpperCase() + action.slice(1) : 'Action',
    badgeClass: 'cyber-badge-cyan',
    icon: Shield,
  };
}

function normalizeSseModeration(payload) {
  if (!payload || typeof payload !== 'object' || !payload.action) return null;
  const action = String(payload.action).toLowerCase();
  const timestamp = Number(payload.timestamp ?? payload.ts) || Date.now();
  const moderatorName = String(payload.moderatorName || payload.moderator || 'Bot').trim() || 'Bot';
  return {
    id: payload.id || `${timestamp}-${action}-${payload.moderatorId || moderatorName}-${payload.targetId || 'x'}`,
    guildId: payload.guildId,
    action,
    actionLabel: payload.actionLabel || getActionMeta(action).fallback,
    category: payload.category || 'other',
    moderatorId: payload.moderatorId ? String(payload.moderatorId) : null,
    moderatorName,
    moderatorAvatar: payload.moderatorAvatar || null,
    targetId: payload.targetId ? String(payload.targetId) : null,
    targetName: payload.targetName || null,
    targetAvatar: payload.targetAvatar || null,
    targetType: payload.targetType || 'user',
    reason: payload.reason || null,
    duration: payload.duration || null,
    details: payload.details || null,
    channelId: payload.channelId || null,
    channelName: payload.channelName || null,
    source: payload.source || 'command',
    timestamp,
  };
}

export default function AuditLogs({ guild }) {
  const { t } = useI18n();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [moderatorFilter, setModeratorFilter] = useState('all');
  const [connected, setConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [, setTick] = useState(0);
  const pausedRef = useRef(false);
  const refreshTimerRef = useRef(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!guild?.id) return;
    if (!silent) setRefreshing(true);
    setLoadError('');
    try {
      const data = await api.get(`/api/guild/${guild.id}/moderation-logs?limit=200`);
      const nextLogs = Array.isArray(data?.logs) ? data.logs : [];
      setLogs(nextLogs);
      setQueuedCount(0);
    } catch (e) {
      setLoadError(e?.message || t('audit.loadFailed', 'Could not load moderation audit logs.'));
    }
    setRefreshing(false);
    setLoading(false);
  }, [guild?.id, t]);

  useEffect(() => {
    setLoading(true);
    setLogs([]);
    setActionFilter('all');
    setModeratorFilter('all');
    setQuery('');
    setQueuedCount(0);
    load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!guild?.id) return undefined;
    const es = new EventSource(`/api/events/stream?guildId=${window.encodeURIComponent(guild.id)}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('moderation', (event) => {
      let parsed = null;
      try { parsed = JSON.parse(event.data); } catch { return; }
      const entry = normalizeSseModeration(parsed);
      if (!entry) return;
      if (pausedRef.current) {
        setQueuedCount((c) => c + 1);
        return;
      }
      setLogs((prev) => {
        if (prev.some((row) => row.id === entry.id)) return prev;
        return [entry, ...prev].slice(0, 200);
      });
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        load({ silent: true });
      }, 750);
    });

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      es.close();
      setConnected(false);
    };
  }, [guild?.id, load]);

  const togglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      if (!next) load({ silent: true });
      return next;
    });
  };

  const { actionCounts, moderators, summary } = useMemo(() => {
    const aCounts = new Map();
    const modMap = new Map();
    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    let punishments = 0;
    let channelActions = 0;
    let last24h = 0;

    for (const row of logs) {
      aCounts.set(row.action, (aCounts.get(row.action) || 0) + 1);
      const modKey = row.moderatorId || `name:${(row.moderatorName || 'Bot').toLowerCase()}`;
      const existingMod = modMap.get(modKey);
      if (existingMod) {
        existingMod.count += 1;
        if (!existingMod.avatar && row.moderatorAvatar) existingMod.avatar = row.moderatorAvatar;
      } else {
        modMap.set(modKey, {
          key: modKey,
          id: row.moderatorId || null,
          name: row.moderatorName || 'Bot',
          avatar: row.moderatorAvatar || null,
          count: 1,
        });
      }

      if (['ban', 'softban', 'unban', 'kick', 'timeout', 'untimeout'].includes(row.action)) {
        punishments += 1;
      } else if (['clear', 'slowmode', 'lockdown', 'unlock', 'vmute', 'unvmute'].includes(row.action)) {
        channelActions += 1;
      }
      if ((row.timestamp || 0) >= cutoff24h) last24h += 1;
    }

    const sortedMods = [...modMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return {
      actionCounts: aCounts,
      moderators: sortedMods,
      summary: {
        total: logs.length,
        punishments,
        channelActions,
        moderatorCount: sortedMods.length,
        last24h,
      },
    };
  }, [logs]);

  const actionOptions = useMemo(() => {
    const seen = new Set(Object.keys(ACTION_META));
    for (const k of actionCounts.keys()) seen.add(k);
    return [...seen].map((action) => {
      const meta = getActionMeta(action);
      return {
        action,
        label: t(meta.labelKey, meta.fallback),
        count: actionCounts.get(action) || 0,
      };
    }).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [actionCounts, t]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((row) => {
      if (actionFilter !== 'all' && row.action !== actionFilter) return false;
      if (moderatorFilter !== 'all') {
        const modKey = row.moderatorId || `name:${(row.moderatorName || 'Bot').toLowerCase()}`;
        if (modKey !== moderatorFilter && row.moderatorId !== moderatorFilter) return false;
      }
      if (!q) return true;
      const meta = getActionMeta(row.action);
      const actionText = t(meta.labelKey, meta.fallback);
      const hay = [
        row.action,
        actionText,
        row.moderatorName,
        row.moderatorId,
        row.targetName,
        row.targetId,
        row.reason,
        row.duration,
        row.details,
        row.channelName,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [logs, actionFilter, moderatorFilter, query, t]);

  const hasActiveFilters = query.trim().length > 0 || actionFilter !== 'all' || moderatorFilter !== 'all';

  const resetFilters = () => {
    setQuery('');
    setActionFilter('all');
    setModeratorFilter('all');
  };

  const exportCsv = () => {
    const escapeCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [
      ['timestamp', 'action', 'target', 'target_id', 'moderator', 'moderator_id', 'reason', 'duration', 'details', 'channel', 'source'],
      ...filtered.map((row) => [
        new Date(row.timestamp).toISOString(),
        row.action,
        row.targetName || '',
        row.targetId || '',
        row.moderatorName || '',
        row.moderatorId || '',
        row.reason || '',
        row.duration || '',
        row.details || '',
        row.channelName ? `#${row.channelName}` : '',
        row.source || 'command',
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.map(escapeCell).join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moderation-audit-logs-${guild.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!guild) {
    return (
      <div className="page-shell">
        <div className="glass-panel">
          <EmptyState
            icon={ShieldAlert}
            title={t('audit.selectServer', 'Select a server first')}
            subtitle={t('audit.selectServerSub', 'Choose a Discord server in the sidebar to inspect bot moderation actions.')}
          />
        </div>
      </div>
    );
  }

  const badgeText = paused
    ? (queuedCount > 0 ? `${t('audit.paused', 'Paused')} (+${queuedCount})` : t('audit.paused', 'Paused'))
    : (connected ? t('cmdlog.live', 'Live') : `${summary.total}`);
  const badgeColor = paused ? 'yellow' : (connected ? 'green' : 'cyan');

  const sourceLabel = (source) => {
    if (source === 'dashboard') return t('audit.sourceDashboard', 'Dashboard');
    if (source === 'discord') return t('audit.sourceDiscord', 'Discord');
    return t('audit.sourceCommand', 'Bot Command');
  };

  return (
    <div className="page-shell animate-fade-in">
      <PageHeader
        icon={ShieldAlert}
        title={t('nav.auditlogs', 'Audit Logs')}
        crumb={guild.name}
        subtitle={t('audit.subtitle', 'Real-time bot moderation actions executed in {guild}.').replace('{guild}', guild.name)}
        badge={badgeText}
        badgeColor={badgeColor}
      >
        <button
          type="button"
          onClick={togglePause}
          className="cyber-button flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0"
          aria-pressed={paused}
        >
          {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          {paused ? t('audit.resume', 'Resume') : t('audit.pause', 'Pause')}
        </button>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!filtered.length}
          className="cyber-button flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download size={12} aria-hidden="true" /> {t('cmdlog.csv', 'CSV')}
        </button>
        <button
          type="button"
          onClick={() => load()}
          disabled={refreshing}
          className="cyber-button flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0"
        >
          <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
          {t('cmdlog.refresh', 'Refresh')}
        </button>
      </PageHeader>

      {loadError && (
        <div className="cyber-warning flex items-center justify-between gap-3" role="alert">
          <p className="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">{loadError}</p>
          <button
            type="button"
            onClick={() => load()}
            disabled={refreshing}
            className="cyber-button flex items-center gap-1.5 text-xs flex-shrink-0"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="eb-section-icon">
            <ShieldAlert size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('audit.statTotal', 'Moderation Actions')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.total.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300">
            <Ban size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('audit.statPunishments', 'Bans, Kicks & Timeouts')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.punishments.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-cyan-500/12 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
            <Lock size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('audit.statChannel', 'Channel & Voice')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.channelActions.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
            <Users size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('audit.statModerators', 'Active Moderators')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.moderatorCount.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar + Audit Log Table */}
      <div className="glass-panel overflow-hidden">
        <div
          role="search"
          aria-label={t('audit.filterBarAria', 'Filter moderation audit logs')}
          className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-900/[0.015] dark:bg-white/[0.015] space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div className="relative md:col-span-5">
              <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('audit.searchPlaceholder', 'Search target, moderator, reason, ID…')}
                aria-label={t('audit.searchPlaceholder', 'Search target, moderator, reason, ID…')}
                className="cyber-input ps-9 pe-9 text-xs"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t('cmdlog.clearSearch', 'Clear search')}
                  className="absolute end-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] transition-colors"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="md:col-span-3">
              <label htmlFor="audit-action-select" className="sr-only">
                {t('audit.filterByAction', 'Filter by action type')}
              </label>
              <select
                id="audit-action-select"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                aria-label={t('audit.filterByAction', 'Filter by action type')}
                className="cyber-select text-xs"
              >
                <option value="all">{t('audit.allActions', 'All action types')} ({logs.length})</option>
                {actionOptions.map((opt) => (
                  <option key={opt.action} value={opt.action}>
                    {opt.label} ({opt.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="audit-moderator-select" className="sr-only">
                {t('audit.filterByModerator', 'Filter by moderator')}
              </label>
              <select
                id="audit-moderator-select"
                value={moderatorFilter}
                onChange={(e) => setModeratorFilter(e.target.value)}
                aria-label={t('audit.filterByModerator', 'Filter by moderator')}
                className="cyber-select text-xs"
              >
                <option value="all">{t('audit.allModerators', 'All moderators')} ({moderators.length})</option>
                {moderators.map((mod) => (
                  <option key={mod.key} value={mod.key}>
                    {mod.name} ({mod.count})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick action-type filter pills */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label={t('audit.quickActions', 'Quick action filters')}>
              <button
                type="button"
                onClick={() => setActionFilter('all')}
                aria-pressed={actionFilter === 'all'}
                className={`eb-filter-pill ${actionFilter === 'all' ? 'is-active' : ''}`}
              >
                <span>{t('cmd.cat.all', 'All')}</span>
                <span className="text-[10px] opacity-75 tabular-nums">{logs.length}</span>
              </button>
              {QUICK_ACTION_PILLS.map((action) => {
                const meta = getActionMeta(action);
                const count = actionCounts.get(action) || 0;
                const active = actionFilter === action;
                return (
                  <button
                    key={action}
                    type="button"
                    onClick={() => setActionFilter(active ? 'all' : action)}
                    aria-pressed={active}
                    className={`eb-filter-pill ${active ? 'is-active' : ''}`}
                  >
                    <span>{t(meta.labelKey, meta.fallback)}</span>
                    <span className="text-[10px] opacity-75 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
              <span className="tabular-nums">
                {t('cmdlog.showingOf', 'Showing {shown} of {total}')
                  .replace('{shown}', String(filtered.length))
                  .replace('{total}', String(logs.length))}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-cyan-700 dark:text-cyan-300 hover:underline font-medium"
                >
                  {t('cmd.reset', 'Reset')}
                </button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3" role="status" aria-label={t('audit.loading', 'Loading moderation audit logs')}>
            <div className="w-5 h-5 border-2 border-cyan-500/30 dark:border-cyan-300/30 border-t-cyan-600 dark:border-t-cyan-200 rounded-full animate-spin" aria-hidden="true" />
            <span className="text-sm text-slate-600 dark:text-zinc-400">{t('audit.loading', 'Loading moderation audit logs…')}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse" aria-label={t('audit.tableAria', 'Bot moderation audit log')}>
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-900/[0.025] dark:bg-white/[0.025] text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-zinc-400">
                  <th scope="col" className="py-3 px-4 sm:px-5 text-start whitespace-nowrap">{t('audit.colAction', 'Action')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap">{t('audit.colTarget', 'Target')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap">{t('audit.colModerator', 'Moderator')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap hidden md:table-cell">{t('audit.colReason', 'Reason & Details')}</th>
                  <th scope="col" className="py-3 px-4 sm:px-5 text-end whitespace-nowrap">{t('cmdlog.colTime', 'Time')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <div className="empty-state px-4 py-14" role="status">
                        <div className="empty-state-icon">
                          {hasActiveFilters
                            ? <Search size={22} className="text-cyan-700 dark:text-cyan-200/90" aria-hidden="true" />
                            : <ShieldAlert size={22} className="text-cyan-700 dark:text-cyan-200/90" aria-hidden="true" />}
                        </div>
                        <p className="empty-state-title">
                          {logs.length === 0 && !hasActiveFilters
                            ? t('audit.emptyTitle', 'No moderation actions recorded yet')
                            : t('audit.noMatchesTitle', 'No matching moderation logs')}
                        </p>
                        <p className="empty-state-sub !max-w-sm leading-relaxed">
                          {logs.length === 0 && !hasActiveFilters
                            ? t('audit.emptySub', 'Moderation actions performed by the bot via slash commands or the dashboard will stream here in real time.')
                            : t('audit.noMatchesSub', 'Try clearing your search or changing the action type or moderator filter.')}
                        </p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="cyber-button text-xs mt-5"
                          >
                            {t('cmd.reset', 'Reset')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : filtered.map((row) => {
                  const meta = getActionMeta(row.action);
                  const ActionIcon = meta.icon;
                  return (
                    <tr key={row.id} className="eb-row text-xs">
                      <td className="py-3 px-4 sm:px-5 align-middle whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`${meta.badgeClass} inline-flex items-center gap-1`}>
                            <ActionIcon size={11} aria-hidden="true" />
                            {t(meta.labelKey, meta.fallback)}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-zinc-500">
                            {sourceLabel(row.source)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.targetType === 'channel' ? (
                            <div className="w-7 h-7 rounded-lg bg-cyan-500/12 border border-cyan-500/25 flex items-center justify-center text-cyan-700 dark:text-cyan-300 flex-shrink-0" aria-hidden="true">
                              <Hash size={13} />
                            </div>
                          ) : row.targetType === 'server' ? (
                            <div className="w-7 h-7 rounded-lg bg-red-500/12 border border-red-500/25 flex items-center justify-center text-red-700 dark:text-red-300 flex-shrink-0" aria-hidden="true">
                              <Server size={13} />
                            </div>
                          ) : row.targetAvatar ? (
                            <img src={row.targetAvatar} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0 ring-1 ring-slate-200 dark:ring-white/10" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-500/12 border border-slate-500/25 flex items-center justify-center text-[11px] font-bold text-slate-700 dark:text-zinc-300 flex-shrink-0" aria-hidden="true">
                              {row.targetName?.[0]?.toUpperCase() || '?'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800 dark:text-zinc-100 truncate max-w-[160px] sm:max-w-[200px]">
                              {row.targetName || row.targetId || '—'}
                            </p>
                            {row.targetId && row.targetName && row.targetId !== row.targetName && (
                              <p className="font-mono text-[10px] text-slate-500 dark:text-zinc-500 tabular-nums truncate">
                                {row.targetId}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.moderatorAvatar ? (
                            <img src={row.moderatorAvatar} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0 ring-1 ring-slate-200 dark:ring-white/10" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-cyan-500/12 border border-cyan-500/25 flex items-center justify-center text-[11px] font-bold text-cyan-700 dark:text-cyan-300 flex-shrink-0" aria-hidden="true">
                              {row.moderatorName?.[0]?.toUpperCase() || '?'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800 dark:text-zinc-100 truncate max-w-[140px] sm:max-w-[180px]">
                              {row.moderatorName || 'Bot'}
                            </p>
                            {row.channelName && row.targetType === 'user' && (
                              <p className="text-[10px] text-slate-500 dark:text-zinc-500 truncate">
                                #{row.channelName}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle hidden md:table-cell max-w-xs">
                        <p className="text-slate-700 dark:text-zinc-300 truncate" title={row.reason || undefined}>
                          {row.reason || <span className="text-slate-400 dark:text-zinc-600">—</span>}
                        </p>
                        {(row.duration || row.details) && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums truncate">
                            {[row.duration, row.details].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </td>

                      <td
                        className="py-3 px-4 sm:px-5 align-middle text-end text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap"
                        title={row.timestamp ? new Date(row.timestamp).toLocaleString() : undefined}
                      >
                        {timeAgo(row.timestamp, t)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
