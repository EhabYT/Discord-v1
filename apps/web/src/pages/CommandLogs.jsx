import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Terminal, RefreshCw, Search, Download, CheckCircle2, AlertTriangle, Ban, Clock, Hash, LoaderCircle, X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import api from '../api.js';
import { useI18n } from '../i18n.jsx';
import { timeAgo } from '../lib/time.js';

const STATUS_META = {
  success: {
    badgeClass: 'cyber-badge-green',
    labelKey: 'cmdlog.statusSuccess',
    fallback: 'Success',
    icon: CheckCircle2,
  },
  error: {
    badgeClass: 'cyber-badge-red',
    labelKey: 'cmdlog.statusError',
    fallback: 'Error',
    icon: AlertTriangle,
  },
  pending: {
    badgeClass: 'cyber-badge-cyan',
    labelKey: 'cmdlog.statusPending',
    fallback: 'Pending',
    icon: LoaderCircle,
    spin: true,
  },
  disabled: {
    badgeClass: 'cyber-badge-yellow',
    labelKey: 'cmdlog.statusDisabled',
    fallback: 'Disabled',
    icon: Ban,
  },
  denied: {
    badgeClass: 'cyber-badge-yellow',
    labelKey: 'cmdlog.statusDenied',
    fallback: 'Denied',
    icon: Ban,
  },
};

function normalizeSseCommand(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const rawDesc = String(payload.description || '').replace(/^\//, '').trim();
  const [fallbackCmd, ...rest] = rawDesc.split(/\s+/).filter(Boolean);
  const command = String(payload.command || fallbackCmd || '').trim();
  if (!command) return null;
  return {
    id: payload.id || `${payload.ts || Date.now()}-${command}-${payload.userId || payload.user || 'u'}`,
    guildId: payload.guildId,
    command,
    subcommand: payload.subcommand || (rest.length ? rest.join(' ') : null),
    userId: payload.userId || null,
    username: payload.user || 'Unknown',
    avatar: payload.avatar || null,
    channelId: payload.channelId || null,
    channelName: payload.channel || null,
    status: payload.status || 'pending',
    durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : null,
    errorCode: payload.errorCode || null,
    timestamp: Number(payload.ts) || Date.now(),
  };
}

export default function CommandLogs({ guild }) {
  const { t } = useI18n();
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({ total: 0, success: 0, error: 0, pending: 0, disabled: 0, avgDurationMs: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [connected, setConnected] = useState(false);
  const [, setTick] = useState(0);
  const refreshTimerRef = useRef(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!guild?.id) return;
    if (!silent) setRefreshing(true);
    setLoadError('');
    try {
      const data = await api.get(`/api/guild/${guild.id}/command-logs?limit=200`);
      const nextLogs = Array.isArray(data?.logs) ? data.logs : [];
      const seenIds = new Set(nextLogs.map((row) => row.id));
      const now = Date.now();
      setLogs((prev) => {
        const activePending = prev.filter(
          (row) => row.status === 'pending' && !seenIds.has(row.id) && now - Number(row.timestamp || 0) < 15000
        );
        return [...activePending, ...nextLogs].slice(0, 200);
      });
      if (data?.summary) {
        setSummary({
          total: Number(data.summary.total) || nextLogs.length,
          success: Number(data.summary.success) || 0,
          error: Number(data.summary.error) || 0,
          pending: Number(data.summary.pending) || 0,
          disabled: Number(data.summary.disabled) || 0,
          avgDurationMs: Number(data.summary.avgDurationMs) || 0,
        });
      }
    } catch (e) {
      setLoadError(e?.message || t('cmdlog.loadFailed', 'Could not load command logs.'));
    }
    setRefreshing(false);
    setLoading(false);
  }, [guild?.id, t]);

  useEffect(() => {
    setLoading(true);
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

    es.addEventListener('command', (event) => {
      let parsed = null;
      try { parsed = JSON.parse(event.data); } catch { return; }
      const entry = normalizeSseCommand(parsed);
      if (!entry) return;
      setLogs((prev) => {
        if (prev.some((row) => row.id === entry.id)) return prev;
        return [entry, ...prev].slice(0, 200);
      });
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        load({ silent: true });
      }, 650);
    });

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      es.close();
      setConnected(false);
    };
  }, [guild?.id, load]);

  const counts = useMemo(() => {
    let success = 0;
    let error = 0;
    let pending = 0;
    let disabled = 0;
    for (const row of logs) {
      if (row.status === 'success') success += 1;
      else if (row.status === 'error') error += 1;
      else if (row.status === 'pending') pending += 1;
      else if (row.status === 'disabled' || row.status === 'denied') disabled += 1;
    }
    return {
      all: logs.length,
      success,
      error,
      pending,
      disabled,
    };
  }, [logs]);

  const filtered = useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    const q = rawQ.startsWith('/') ? rawQ.slice(1) : rawQ;
    return logs.filter((row) => {
      if (statusFilter === 'disabled') {
        if (row.status !== 'disabled' && row.status !== 'denied') return false;
      } else if (statusFilter !== 'all' && row.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const fullCmd = row.subcommand ? `${row.command || ''} ${row.subcommand}` : (row.command || '');
      const hay = `${fullCmd} ${row.username || ''} ${row.userId || ''} ${row.channelName || ''} ${row.errorCode || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [logs, query, statusFilter]);

  const hasActiveFilters = query.trim().length > 0 || statusFilter !== 'all';

  const exportCsv = () => {
    const escapeCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [
      ['timestamp', 'command', 'subcommand', 'user', 'user_id', 'channel', 'status', 'duration_ms', 'error_code'],
      ...filtered.map((row) => [
        new Date(row.timestamp).toISOString(),
        `/${row.command}`,
        row.subcommand || '',
        row.username || '',
        row.userId || '',
        row.channelName ? `#${row.channelName}` : '',
        row.status || '',
        row.durationMs ?? '',
        row.errorCode || '',
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.map(escapeCell).join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `command-logs-${guild.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!guild) {
    return (
      <div className="page-shell">
        <div className="glass-panel">
          <EmptyState
            icon={Terminal}
            title={t('cmdlog.selectServer', 'Select a server first')}
            subtitle={t('cmdlog.selectServerSub', 'Choose a Discord server in the sidebar to inspect recent slash commands.')}
          />
        </div>
      </div>
    );
  }

  const filterTabs = [
    { id: 'all', label: t('cmd.cat.all', 'All'), count: counts.all },
    { id: 'success', label: t('cmdlog.statusSuccess', 'Success'), count: counts.success },
    { id: 'error', label: t('cmdlog.statusError', 'Error'), count: counts.error },
    { id: 'pending', label: t('cmdlog.statusPending', 'Pending'), count: counts.pending },
    { id: 'disabled', label: t('cmdlog.statusDisabled', 'Disabled'), count: counts.disabled },
  ];

  const issueCount = (summary.error || counts.error) + (summary.disabled || counts.disabled);

  return (
    <div className="page-shell animate-fade-in">
      <PageHeader
        icon={Terminal}
        title={t('nav.commandlogs', 'Command Logs')}
        crumb={guild.name}
        subtitle={t('cmdlog.subtitle', 'Recent bot slash commands executed in {guild}.').replace('{guild}', guild.name)}
        badge={connected ? t('cmdlog.live', 'Live') : `${counts.all}`}
        badgeColor={connected ? 'green' : 'cyan'}
      >
        <button
          type="button"
          onClick={exportCsv}
          disabled={!filtered.length}
          className="cyber-button flex items-center gap-1.5 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download size={12} aria-hidden="true" /> {t('cmdlog.csv', 'CSV')}
        </button>
        <button
          type="button"
          onClick={() => load()}
          disabled={refreshing}
          className="cyber-button flex items-center gap-1.5 text-xs"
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
            <Terminal size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('cmdlog.statTotal', 'Recent Commands')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {Math.max(summary.total || 0, counts.all).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('cmdlog.statSuccess', 'Succeeded')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {Math.max(summary.success || 0, counts.success).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300">
            <AlertTriangle size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('cmdlog.statIssues', 'Blocked / Errors')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {issueCount.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="cyber-card p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 bg-cyan-500/12 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300">
            <Clock size={16} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 truncate">
              {t('cmdlog.statLatency', 'Avg Latency')}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.avgDurationMs > 0 ? `${summary.avgDurationMs} ms` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar + Command Logs Table */}
      <div className="glass-panel overflow-hidden">
        <div
          role="search"
          aria-label={t('cmdlog.filterBarAria', 'Filter command logs')}
          className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-900/[0.015] dark:bg-white/[0.015] space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('cmdlog.searchPlaceholder', 'Search command name, user, channel, error…')}
                aria-label={t('cmdlog.searchPlaceholder', 'Search command name, user, channel, error…')}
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

            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label={t('cmdlog.filterByStatus', 'Filter by command status')}>
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    aria-pressed={active}
                    className={`eb-filter-pill ${active ? 'is-active' : ''}`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[10px] opacity-75 tabular-nums">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
            <span className="tabular-nums">
              {t('cmdlog.showingOf', 'Showing {shown} of {total}')
                .replace('{shown}', String(filtered.length))
                .replace('{total}', String(logs.length))}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => { setQuery(''); setStatusFilter('all'); }}
                className="text-cyan-700 dark:text-cyan-300 hover:underline font-medium"
              >
                {t('cmd.reset', 'Reset')}
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3" role="status" aria-label={t('cmdlog.loading', 'Loading command logs')}>
            <div className="w-5 h-5 border-2 border-cyan-500/30 dark:border-cyan-300/30 border-t-cyan-600 dark:border-t-cyan-200 rounded-full animate-spin" aria-hidden="true" />
            <span className="text-sm text-slate-600 dark:text-zinc-400">{t('cmdlog.loading', 'Loading command logs…')}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse" aria-label={t('cmdlog.tableAria', 'Recent bot commands')}>
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-900/[0.025] dark:bg-white/[0.025] text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-zinc-400">
                  <th scope="col" className="py-3 px-4 sm:px-5 text-start whitespace-nowrap">{t('cmdlog.colCommand', 'Command')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap">{t('cmdlog.colUser', 'User')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap hidden md:table-cell">{t('cmdlog.colChannel', 'Channel')}</th>
                  <th scope="col" className="py-3 px-4 text-start whitespace-nowrap">{t('cmdlog.colStatus', 'Status')}</th>
                  <th scope="col" className="py-3 px-4 text-end whitespace-nowrap hidden sm:table-cell">{t('cmdlog.colLatency', 'Latency')}</th>
                  <th scope="col" className="py-3 px-4 sm:px-5 text-end whitespace-nowrap">{t('cmdlog.colTime', 'Time')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-0">
                      <div className="empty-state px-4 py-14" role="status">
                        <div className="empty-state-icon">
                          {hasActiveFilters
                            ? <Search size={22} className="text-cyan-700 dark:text-cyan-200/90" aria-hidden="true" />
                            : <Terminal size={22} className="text-cyan-700 dark:text-cyan-200/90" aria-hidden="true" />}
                        </div>
                        <p className="empty-state-title">
                          {logs.length === 0 && !hasActiveFilters
                            ? t('cmdlog.emptyTitle', 'No recent commands recorded yet')
                            : t('cmdlog.noMatchesTitle', 'No matching command logs')}
                        </p>
                        <p className="empty-state-sub !max-w-sm leading-relaxed">
                          {logs.length === 0 && !hasActiveFilters
                            ? t('cmdlog.emptySub', 'Slash commands executed in this server will appear here automatically.')
                            : t('cmdlog.noMatchesSub', 'Try clearing your search or switching status filters.')}
                        </p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={() => { setQuery(''); setStatusFilter('all'); }}
                            className="cyber-button text-xs mt-5"
                          >
                            {t('cmd.reset', 'Reset')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : filtered.map((row) => {
                  const meta = STATUS_META[row.status] || STATUS_META.success;
                  const StatusIcon = meta.icon;
                  return (
                    <tr key={row.id} className="eb-row text-xs">
                      <td className="py-3 px-4 sm:px-5 align-middle">
                        <div className="flex items-center gap-2 flex-wrap">
                          <code className="font-mono font-semibold text-slate-900 dark:text-white bg-slate-900/[0.04] dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] px-2 py-0.5 rounded-lg">
                            /{row.command}
                          </code>
                          {row.subcommand && (
                            <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-300">
                              {row.subcommand}
                            </span>
                          )}
                          {row.errorCode && (
                            <span className="font-mono text-[10px] text-red-600 dark:text-red-300">
                              {row.errorCode}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.avatar ? (
                            <img src={row.avatar} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0 ring-1 ring-slate-200 dark:ring-white/10" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-cyan-500/12 border border-cyan-500/25 flex items-center justify-center text-[11px] font-bold text-cyan-700 dark:text-cyan-300 flex-shrink-0" aria-hidden="true">
                              {row.username?.[0]?.toUpperCase() || '?'}
                            </div>
                          )}
                          <span className="font-medium text-slate-800 dark:text-zinc-100 truncate max-w-[140px] sm:max-w-[180px]">
                            {row.username || 'Unknown'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle hidden md:table-cell text-slate-600 dark:text-zinc-400">
                        {row.channelName ? (
                          <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                            <Hash size={11} className="text-slate-400 dark:text-zinc-500 flex-shrink-0" aria-hidden="true" />
                            <span className="truncate">{row.channelName}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-zinc-600">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <span className={`${meta.badgeClass} inline-flex items-center gap-1`}>
                          <StatusIcon size={11} className={meta.spin ? 'animate-spin' : undefined} aria-hidden="true" />
                          {t(meta.labelKey, meta.fallback)}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-middle text-end hidden sm:table-cell font-mono text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                        {typeof row.durationMs === 'number' ? `${row.durationMs} ms` : '—'}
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
