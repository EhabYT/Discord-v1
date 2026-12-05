import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, RefreshCw, Search, Terminal, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import {
  clearApiRequestHistory,
  formatApiHistoryExport,
  getApiRequestHistory,
  MAX_API_HISTORY_ENTRIES,
  subscribeApiHistory,
} from '../services/apiLogger.js';
import { isApiDebugLoggingEnabled, setApiDebugLogging } from '../services/api.js';
import { copyText } from '../lib/clipboard.js';
import { useNotification } from '../hooks/useNotification.js';
import { useI18n } from '../i18n.jsx';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'error', label: 'Errors' },
  { id: 'success', label: 'Success' },
  { id: 'cache', label: 'Cached' },
];

function formatClockTime(isoTimestamp) {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return date.toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoTimestamp.slice(11, 19) || '—';
  }
}

function getStatusMeta(entry) {
  if (entry.outcome === 'cache' || entry.cached) {
    return {
      text: `${entry.status ?? 200} CACHE`,
      cls: 'text-cyan-700 dark:text-cyan-200',
    };
  }
  if (entry.outcome === 'error') {
    return {
      text: entry.status != null ? `${entry.status} ERR` : 'NET ERR',
      cls: 'text-red-600 dark:text-red-300',
    };
  }
  return {
    text: `${entry.status ?? 200} OK`,
    cls: 'text-emerald-700 dark:text-emerald-300',
  };
}

export default function ApiDebugMenu({ open, onClose }) {
  const { t } = useI18n();
  const notify = useNotification();
  const [entries, setEntries] = useState(() => getApiRequestHistory());
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState(() => isApiDebugLoggingEnabled());

  const dialogRef = useRef(null);
  const filterInputRef = useRef(null);
  const previousFocusRef = useRef(null);

  const refreshHistory = useCallback(() => {
    setEntries(getApiRequestHistory());
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    refreshHistory();
    setConsoleLogs(isApiDebugLoggingEnabled());
    const unsubscribe = subscribeApiHistory((next) => {
      setEntries(Array.isArray(next) ? next : getApiRequestHistory());
    });
    return unsubscribe;
  }, [open, refreshHistory]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target?.isConnected && target !== document.body) target.focus();
      return undefined;
    }

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => filterInputRef.current?.focus(), 20);

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []).filter((el) => el.getClientRects().length > 0);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  const stats = useMemo(() => {
    const total = entries.length;
    const errors = entries.filter((e) => e.outcome === 'error').length;
    const cached = entries.filter((e) => e.outcome === 'cache' || e.cached).length;
    const latencies = entries.map((e) => e.latencyMs).filter((ms) => typeof ms === 'number');
    const avgLatency = latencies.length
      ? Math.round(latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length)
      : 0;
    return { total, errors, cached, avgLatency };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter === 'error' && entry.outcome !== 'error') return false;
      if (filter === 'success' && entry.outcome !== 'success') return false;
      if (filter === 'cache' && entry.outcome !== 'cache' && !entry.cached) return false;
      if (!q) return true;
      const haystack = [
        entry.method,
        entry.path,
        entry.status != null ? String(entry.status) : 'network',
        entry.errorCode || '',
        entry.errorMessage || '',
        entry.source || '',
      ].join(' ').toLowerCase();
      return q.split(/\s+/).every((token) => haystack.includes(token));
    });
  }, [entries, filter, query]);

  const handleToggleConsoleLogs = () => {
    const next = setApiDebugLogging(!consoleLogs);
    setConsoleLogs(next);
    notify.info(next ? 'Console API metrics enabled' : 'Console API metrics disabled');
  };

  const handleCopyAll = async () => {
    const ok = await copyText(formatApiHistoryExport(filteredEntries));
    if (!ok) {
      notify.error('Could not copy request history');
      return;
    }
    setCopiedAll(true);
    notify.success('API request history copied to clipboard');
    setTimeout(() => setCopiedAll(false), 1600);
  };

  const handleCopyEntry = async (entry) => {
    const ok = await copyText(JSON.stringify(entry, null, 2));
    if (!ok) {
      notify.error('Could not copy request entry');
      return;
    }
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1600);
  };

  const handleClear = () => {
    clearApiRequestHistory();
    setExpandedId(null);
    notify.info('API request history cleared');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-start justify-center px-3 sm:px-6 pt-[6vh] sm:pt-[8vh] pb-6">
      <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/75 backdrop-blur-md animate-fade-in" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('debug.title', 'API Debug Menu')}
        className="palette-glass gradient-border relative w-full max-w-4xl overflow-hidden rounded-3xl animate-palette-in flex flex-col max-h-[86vh]"
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-500/60 dark:via-cyan-300/60 to-transparent pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/30 dark:border-cyan-300/25 text-cyan-700 dark:text-cyan-200 flex-shrink-0">
              <Terminal size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {t('debug.title', 'API Debug Menu')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 truncate">
                {t('debug.subtitle', 'Last 20 requests persisted in session storage')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleConsoleLogs}
              aria-pressed={consoleLogs}
              className={clsx(
                'h-9 px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                consoleLogs
                  ? 'border-cyan-500/35 dark:border-cyan-300/35 bg-cyan-500/15 dark:bg-cyan-400/15 text-cyan-800 dark:text-cyan-100'
                  : 'border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]'
              )}
            >
              Console Logs: {consoleLogs ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={refreshHistory}
              aria-label="Refresh history"
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw size={13} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={filteredEntries.length === 0}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {copiedAll ? <Check size={13} className="text-emerald-600 dark:text-emerald-300" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span>{copiedAll ? 'Copied' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={entries.length === 0}
              className="h-9 px-3 rounded-xl border border-red-500/30 dark:border-red-500/25 bg-red-500/[0.08] hover:bg-red-500/[0.15] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-red-700 dark:text-red-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close debug menu"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center flex-shrink-0 transition-colors"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-900/[0.02] dark:bg-white/[0.015]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-zinc-400 tabular-nums">
            <span>Recorded: <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{stats.total} / {MAX_API_HISTORY_ENTRIES}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Errors: <strong className={stats.errors > 0 ? 'text-red-600 dark:text-red-300 font-semibold' : 'text-slate-900 dark:text-zinc-100 font-semibold'}>{stats.errors}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Cached: <strong className="text-cyan-700 dark:text-cyan-200 font-semibold">{stats.cached}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Avg latency: <strong className="text-slate-900 dark:text-zinc-100 font-semibold">{stats.avgLatency} ms</strong></span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.07]" role="tablist" aria-label="Filter requests">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={clsx(
                    'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                    filter === tab.id
                      ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-100'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
              <input
                ref={filterInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter path, status, method…"
                aria-label="Filter API request history"
                className="w-full h-9 ps-8 pe-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 outline-none focus:border-cyan-500/60 dark:focus:border-cyan-300/50"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto min-h-[240px]">
          {filteredEntries.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-zinc-400">
                <Terminal size={20} aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                {entries.length === 0 ? 'No API requests recorded yet' : 'No matching requests'}
              </p>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                {entries.length === 0
                  ? 'API requests made during this browser session are automatically captured here for troubleshooting.'
                  : 'Try adjusting your status tab or search query to inspect stored requests.'}
              </p>
              {(filter !== 'all' || query.trim()) && (
                <button
                  type="button"
                  onClick={() => { setFilter('all'); setQuery(''); }}
                  className="mt-4 h-9 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.05] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.09] text-xs font-medium text-slate-800 dark:text-zinc-100 transition-colors"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]" role="list" aria-label="Recorded API requests">
              {filteredEntries.map((entry) => {
                const statusMeta = getStatusMeta(entry);
                const isExpanded = expandedId === entry.id;
                return (
                  <div key={entry.id} role="listitem" className="eb-row">
                    <button
                      type="button"
                      onClick={() => setExpandedId((prev) => (prev === entry.id ? null : entry.id))}
                      aria-expanded={isExpanded}
                      className="w-full px-4 sm:px-6 py-2.5 min-h-[42px] flex items-center gap-3 text-start hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-zinc-200 w-14 flex-shrink-0">
                        {entry.method}
                      </span>
                      <span className={clsx('font-mono text-[11px] font-semibold w-20 flex-shrink-0 tabular-nums', statusMeta.cls)}>
                        {statusMeta.text}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-xs text-slate-900 dark:text-zinc-100 truncate">
                          {entry.path}
                        </span>
                        {entry.errorMessage && (
                          <span className="block text-[11px] text-red-600 dark:text-red-300/90 truncate mt-0.5">
                            {entry.errorMessage}
                          </span>
                        )}
                      </span>
                      <span className="hidden sm:inline-block font-mono text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums w-16 text-end flex-shrink-0">
                        {entry.latencyMs} ms
                      </span>
                      <span className="hidden md:inline-block font-mono text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums w-20 text-end flex-shrink-0">
                        {formatClockTime(entry.timestamp)}
                      </span>
                      <ChevronDown
                        size={14}
                        aria-hidden="true"
                        className={clsx('text-slate-500 dark:text-zinc-400 transition-transform duration-150 flex-shrink-0', isExpanded && 'rotate-180 text-cyan-700 dark:text-cyan-200')}
                      />
                    </button>

                    {isExpanded && (
                      <div className="px-4 sm:px-6 py-3 bg-slate-900/[0.025] dark:bg-white/[0.025] border-t border-slate-200 dark:border-white/[0.05] text-xs space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-slate-700 dark:text-zinc-300">
                          <div>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Timestamp</span>
                            <span className="font-mono text-[11px] tabular-nums">{entry.timestamp}</span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Client · Latency</span>
                            <span className="font-mono text-[11px] tabular-nums">
                              {entry.source} · {entry.latencyMs} ms{entry.retried ? ' · retried' : ''}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Status · Outcome</span>
                            <span className={clsx('font-mono text-[11px] font-semibold', statusMeta.cls)}>
                              {statusMeta.text}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Request ID</span>
                            <span className="font-mono text-[11px] break-all">{entry.requestId || '—'}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="text-[11px] text-slate-600 dark:text-zinc-400 space-y-1 min-w-0">
                            <div>
                              <span>Endpoint: </span>
                              <code className="font-mono text-slate-800 dark:text-zinc-200 break-all">
                                {entry.origin ? `${entry.origin}${entry.path}` : entry.path}
                              </code>
                            </div>
                            {entry.queryKeys?.length > 0 && (
                              <div>
                                <span>Query keys (values redacted): </span>
                                <code className="font-mono text-slate-800 dark:text-zinc-200">{entry.queryKeys.join(', ')}</code>
                              </div>
                            )}
                            {(entry.errorCode || entry.errorMessage) && (
                              <div className="text-red-600 dark:text-red-300">
                                <span>Error: </span>
                                <span className="font-mono">
                                  {entry.errorCode ? `[${entry.errorCode}] ` : ''}
                                  {entry.errorMessage}
                                </span>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyEntry(entry)}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] text-[11px] font-medium text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                          >
                            {copiedId === entry.id
                              ? <Check size={12} className="text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                              : <Copy size={12} aria-hidden="true" />}
                            <span>{copiedId === entry.id ? 'Copied' : 'Copy entry'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-t border-slate-200 dark:border-white/[0.07] bg-slate-900/[0.02] dark:bg-white/[0.015] text-[11px] text-slate-600 dark:text-zinc-400">
          <span>Authorization headers, tokens, query values, and request bodies are omitted from storage.</span>
          <span className="flex items-center gap-2 shrink-0">
            <kbd className="kbd">Alt+Shift+D</kbd> toggle
            <kbd className="kbd">ESC</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}
