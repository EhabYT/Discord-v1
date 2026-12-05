import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Radio, MessageSquare, UserPlus, UserMinus, Terminal, ShieldX, ShieldOff, Mic, MicOff, Trash2, Filter } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import { timeAgo } from '../lib/time.js';

const EVENT_META = {
  message:        { label: 'Message',        color: 'text-blue-700 dark:text-blue-400',     bg: 'bg-blue-500/10',   border: 'border-blue-500/20',   icon: MessageSquare },
  member_join:    { label: 'Join',            color: 'text-emerald-700 dark:text-green-400', bg: 'bg-green-500/10',  border: 'border-green-500/20',  icon: UserPlus },
  member_leave:   { label: 'Leave',           color: 'text-orange-700 dark:text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20', icon: UserMinus },
  command:        { label: 'Command',         color: 'text-purple-700 dark:text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', icon: Terminal },
  ban:            { label: 'Ban',             color: 'text-red-700 dark:text-red-400',       bg: 'bg-red-500/10',    border: 'border-red-500/20',    icon: ShieldX },
  unban:          { label: 'Unban',           color: 'text-cyan-700 dark:text-cyan-400',     bg: 'bg-cyan-500/10',   border: 'border-cyan-500/20',   icon: ShieldOff },
  voice_join:     { label: 'Voice Join',      color: 'text-teal-700 dark:text-teal-400',     bg: 'bg-teal-500/10',   border: 'border-teal-500/20',   icon: Mic },
  voice_leave:    { label: 'Voice Leave',     color: 'text-amber-700 dark:text-yellow-400',  bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', icon: MicOff },
  message_delete: { label: 'Deleted',         color: 'text-rose-700 dark:text-rose-400',     bg: 'bg-rose-500/10',   border: 'border-rose-500/20',   icon: Trash2 },
};

const ALL_TYPES = Object.keys(EVENT_META);
const MAX_EVENTS = 200;

function EventRow({ event }) {
  const { t } = useI18n();
  const meta = EVENT_META[event.type] || { label: event.type, color: 'text-slate-600 dark:text-gray-400', bg: 'bg-slate-900/[0.04] dark:bg-white/5', border: 'border-slate-200 dark:border-white/10', icon: Radio };
  const Icon = meta.icon;

  return (
    <div className={`flex items-start gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.04] hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.02] transition-colors animate-[fadeIn_0.3s_ease]`}>
      {/* Type badge */}
      <div className={`flex-shrink-0 w-7 h-7 rounded-lg ${meta.bg} border ${meta.border} flex items-center justify-center mt-0.5`}>
        <Icon size={13} className={meta.color} />
      </div>

      {/* Avatar */}
      {event.avatar
        ? <img src={event.avatar} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0 mt-0.5" />
        : <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-white/10 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-gray-400 flex-shrink-0 mt-0.5">
            {event.user?.[0]?.toUpperCase() || '?'}
          </div>
      }

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-sm font-semibold text-slate-900 dark:text-white">{event.user || 'Unknown'}</span>
          <span className={`text-xs font-medium ${meta.color}`}>{meta.label}</span>
          {event.guildName && (
            <span className="text-[10px] text-slate-500 dark:text-zinc-500 truncate">in {event.guildName}</span>
          )}
        </div>
        {event.description && (
          <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 truncate">{event.description}</p>
        )}
        {event.channel && (
          <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-0.5">#{event.channel}</p>
        )}
      </div>

      {/* Time */}
      <span className="text-[10px] text-slate-500 dark:text-zinc-500 flex-shrink-0 mt-1 tabular-nums" title={event.ts ? new Date(event.ts).toLocaleString() : undefined}>{timeAgo(event.ts, t)}</span>
    </div>
  );
}

export default function LiveFeed({ guild }) {
  const [events, setEvents] = useState([]);
  const [filter, setFilter] = useState(new Set(ALL_TYPES));
  const [connected, setConnected] = useState(false);
  const [totalCommands, setTotalCommands] = useState(0);
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState('');
  const [, setTick] = useState(0);
  const pausedRef = useRef(false);
  const esRef = useRef(null);
  const topRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);

  pausedRef.current = paused;

  const addEvent = useCallback((type, data) => {
    if (pausedRef.current) return;
    setEvents(prev => {
      const next = [{ ...data, type, id: `${Date.now()}-${Math.random()}` }, ...prev];
      return next.slice(0, MAX_EVENTS);
    });
  }, []);

  // Malformed SSE payloads must not throw inside the listener (uncaught
  // exception kills that listener on some browsers).
  const safeParse = (raw) => {
    try { return JSON.parse(raw); } catch { return null; }
  };

  useEffect(() => {
    if (!guild?.id) return undefined;
    const es = new EventSource(`/api/events/stream?guildId=${window.encodeURIComponent(guild.id)}`);
    esRef.current = es;

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('connected', (e) => {
      const d = safeParse(e.data);
      if (!d) return;
      setTotalCommands(d.totalCommands || 0);
      setConnected(true);
    });

    es.addEventListener('stats_update', (e) => {
      const d = safeParse(e.data);
      if (!d) return;
      setTotalCommands(d.totalCommands || 0);
    });

    ALL_TYPES.forEach(type => {
      if (type === 'stats_update') return;
      es.addEventListener(type, (e) => {
        const d = safeParse(e.data);
        if (!d) return;
        addEvent(type, d);
      });
    });

    return () => { es.close(); setConnected(false); };
  }, [addEvent, guild?.id]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (autoScroll && topRef.current) {
      topRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [events, autoScroll]);

  const toggleType = (type) => {
    setFilter(prev => {
      const next = new Set(prev);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  };

  const q = query.trim().toLowerCase();
  const visible = events.filter((e) => {
    if (!filter.has(e.type)) return false;
    if (guild?.id) {
      const gid = e.guildId || e.guild || e.guild_id;
      if (gid && gid !== guild.id) return false;
    }
    if (q) {
      const hay = `${e.user || ''} ${e.description || ''} ${e.channel || ''} ${e.guildName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full p-0 pb-14 md:pb-0">
      {/* Header */}
      <div className="flex-shrink-0 px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-white/[0.06] bg-white/70 dark:bg-[#070A0F]/40">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Radio size={20} className="text-cyan-600 dark:text-cyan-400" />
              {connected && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-400 rounded-full shadow-[0_0_6px_rgba(74,222,128,0.8)]" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">Live Activity Feed</h1>
              <p className="text-xs text-slate-500 dark:text-gray-500">
                {connected ? (
                  <span className="text-emerald-700 dark:text-green-400">Connected · {totalCommands.toLocaleString()} total commands</span>
                ) : (
                  <span className="text-red-600 dark:text-red-400">Reconnecting...</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="px-3 py-1.5 text-xs font-medium rounded-lg border bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300 max-w-40 truncate"
              title="Live feed is securely scoped to this server"
            >
              {guild?.name || 'This server'}
            </span>
            <button
              onClick={() => setPaused(p => !p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                paused
                  ? 'bg-yellow-500/15 dark:bg-yellow-500/20 border-yellow-500/40 text-amber-800 dark:text-yellow-300'
                  : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-400 hover:border-cyan-500/30 hover:text-cyan-700 dark:hover:text-cyan-400'
              }`}
            >
              {paused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button
              onClick={() => setEvents([])}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-400 hover:border-red-500/30 hover:text-red-600 dark:hover:text-red-400 transition-all"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Type Filters */}
        <div className="flex flex-wrap items-center gap-1.5 mt-3" role="group" aria-label="Filter event types">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
            <Filter size={10} /> Filter:
          </div>
          {ALL_TYPES.map(type => {
            const meta = EVENT_META[type];
            if (!meta) return null;
            const active = filter.has(type);
            return (
              <button
                key={type}
                onClick={() => toggleType(type)}
                aria-pressed={active}
                className={`eb-filter-pill !rounded-full !py-1 ${active ? 'is-active' : ''}`}
                style={active ? { '--bar': meta.color } : undefined}
              >
                {meta.label}
              </button>
            );
          })}
          <button
            onClick={() => setFilter(new Set(ALL_TYPES))}
            className="eb-filter-pill !rounded-full !py-1"
          >
            All
          </button>
          <button
            onClick={() => setFilter(new Set())}
            className="eb-filter-pill !rounded-full !py-1"
          >
            None
          </button>
        </div>
      </div>

      <div className="flex-shrink-0 px-4 sm:px-6 py-2 border-b border-slate-200/80 dark:border-white/[0.04] flex items-center justify-between gap-3 flex-wrap">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search user, message, channel…"
          aria-label="Search live events"
          className="cyber-input text-xs max-w-xs min-h-[40px]"
        />
        <p className="text-[11px] text-slate-500 dark:text-zinc-500 tabular-nums">
          Showing {visible.length} of {events.length} events (max {MAX_EVENTS})
        </p>
        <label className="flex items-center gap-2 min-h-[40px] text-[11px] text-slate-600 dark:text-zinc-400 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={e => setAutoScroll(e.target.checked)}
            className="accent-cyan-500 w-4 h-4"
          />
          Auto-scroll
        </label>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-500 dark:text-zinc-500 p-6 text-center">
            <Radio size={40} className="opacity-30" aria-hidden="true" />
            <p className="text-sm">
              {connected ? 'Waiting for activity...' : 'Connecting to event stream...'}
            </p>
            {!connected && (
              <div className="w-5 h-5 border-2 border-cyan-500/20 border-t-cyan-400/40 rounded-full animate-spin" />
            )}
          </div>
        ) : (
          <>
            <div ref={topRef} />
            {visible.map(event => <EventRow key={event.id} event={event} />)}
          </>
        )}
      </div>

      {paused && (
        <div className="flex-shrink-0 px-4 py-2 bg-yellow-500/10 border-t border-yellow-500/20 text-center">
          <p className="text-xs text-amber-800 dark:text-yellow-400">Feed paused — new events are being discarded</p>
        </div>
      )}
    </div>
  );
}
