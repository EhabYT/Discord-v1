import React, { useState, useEffect, useRef } from 'react';
import { ScrollText, Circle, Filter, Trash2, WifiOff, Save, Pause, Play, Loader, Download, Search } from 'lucide-react';
import { getSocket, joinGuild, leaveGuild } from '../socket.js';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

const CATEGORIES = [
  { id: 'all',      label: 'All',      color: 'text-cyan-400',   border: 'border-cyan-400',   bg: 'bg-cyan-500/15'   },
  { id: 'messages', label: 'Messages', color: 'text-blue-400',   border: 'border-blue-400',   bg: 'bg-blue-500/15'   },
  { id: 'members',  label: 'Members',  color: 'text-green-400',  border: 'border-green-400',  bg: 'bg-green-500/15'  },
  { id: 'voice',    label: 'Voice',    color: 'text-purple-400', border: 'border-purple-400', bg: 'bg-purple-500/15' },
  { id: 'roles',    label: 'Roles',    color: 'text-yellow-400', border: 'border-yellow-400', bg: 'bg-yellow-500/15' },
  { id: 'server',   label: 'Server',   color: 'text-orange-400', border: 'border-orange-400', bg: 'bg-orange-500/15' },
  { id: 'security', label: 'Security', color: 'text-red-400',    border: 'border-red-400',    bg: 'bg-red-500/15'    },
];

const LOG_TYPES = [
  { key: 'messages',      label: 'Message Edit/Delete' },
  { key: 'msg_delete',    label: 'Message Delete' },
  { key: 'bulk_delete',   label: 'Bulk Delete' },
  { key: 'members',       label: 'Member Join/Leave' },
  { key: 'voice',         label: 'Voice Events' },
  { key: 'role_update',   label: 'Role Updates' },
  { key: 'moderation',    label: 'Moderation Actions' },
  { key: 'channels',      label: 'Channel Changes' },
  { key: 'server_update', label: 'Server Updates' },
  { key: 'ban',           label: 'Bans' },
  { key: 'kick',          label: 'Kicks' },
  { key: 'unban',         label: 'Unbans' },
  { key: 'invites',       label: 'Invites' },
  { key: 'member_leave',  label: 'Leaves' },
  { key: 'channel_delete',label: 'Channel Deletes' },
  { key: 'role_delete',   label: 'Role Deletes' },
];

const CAT_DOT = {
  messages: 'bg-blue-500 dark:bg-blue-400',
  members:  'bg-emerald-500 dark:bg-green-400',
  voice:    'bg-purple-500 dark:bg-purple-400',
  roles:    'bg-amber-500 dark:bg-yellow-400',
  server:   'bg-orange-500 dark:bg-orange-400',
  security: 'bg-red-500 dark:bg-red-400',
};

function LogEntry({ log }) {
  const dotColor = CAT_DOT[log.category] || 'bg-cyan-500 dark:bg-cyan-400';
  return (
    <div className="flex gap-3 p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] animate-fade-in">
      <span className="text-base flex-shrink-0 leading-none mt-0.5" aria-hidden="true">{log.icon || '📋'}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotColor}`} aria-hidden="true" />
          <p className="text-xs font-semibold text-slate-900 dark:text-white">{log.title}</p>
          {log.channel && (
            <span className="text-[10px] text-slate-500 dark:text-zinc-400">#{log.channel.name}</span>
          )}
        </div>
        {log.description && (
          <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 truncate">{log.description}</p>
        )}
        {log.before && (
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div className="bg-red-500/[0.08] border border-red-500/20 rounded-lg p-1.5">
              <p className="text-[10px] text-red-700 dark:text-red-300 font-semibold mb-0.5">Before</p>
              <p className="text-[10px] text-slate-700 dark:text-zinc-300 truncate">{log.before}</p>
            </div>
            <div className="bg-green-500/[0.08] border border-green-500/20 rounded-lg p-1.5">
              <p className="text-[10px] text-emerald-700 dark:text-green-300 font-semibold mb-0.5">After</p>
              <p className="text-[10px] text-slate-700 dark:text-zinc-300 truncate">{log.after}</p>
            </div>
          </div>
        )}
        {log.author && (
          <div className="flex items-center gap-1.5 mt-1">
            {log.author.avatar && <img src={log.author.avatar} alt="" className="w-4 h-4 rounded-full" />}
            <span className="text-[10px] text-slate-500 dark:text-zinc-400">{log.author.tag}</span>
          </div>
        )}
      </div>
      <span className="text-[10px] text-slate-500 dark:text-zinc-400 flex-shrink-0 tabular-nums" title={log.timestamp ? new Date(log.timestamp).toLocaleString() : undefined}>
        {new Date(log.timestamp).toLocaleTimeString()}
      </span>
    </div>
  );
}

export default function Logs({ guild, guildData, permLevel = 0 }) {
  const toast = useToast();
  // POST /logs (channel mapping) requires Mod (2) backend-side; the live
  // stream itself stays readable for every level.
  const canEdit = permLevel >= 2;
  const [logs, setLogs]           = useState([]);
  const [filter, setFilter]       = useState('all');
  const [connected, setConnected] = useState(false);
  const [logConfig, setLogConfig] = useState({});
  const [configOpen, setConfigOpen] = useState(false);
  const [paused, setPaused]       = useState(false);
  const [saving, setSaving]       = useState(false);
  const [query, setQuery]         = useState('');
  const bottomRef  = useRef(null);
  const pausedRef  = useRef(false);

  const channels = guildData?.guild?.channels?.filter(c => c.type === 0) || [];

  useEffect(() => {
    if (guildData?.logging) setLogConfig(guildData.logging);
  }, [guildData]);

  useEffect(() => {
    if (!guild?.id) return;
    api.get(`/api/guild/${guild.id}/logs`)
      .then((cfg) => { if (cfg && typeof cfg === 'object') setLogConfig(cfg); })
      .catch((e) => toast.error(e.message || 'Failed to load log channels.'));
  }, [guild?.id]);

  useEffect(() => {
    if (!guild?.id) return;
    const socket = getSocket();
    joinGuild(guild.id);
    setConnected(socket.connected);

    const onConnect    = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onLog = (event) => {
      if (!pausedRef.current) {
        setLogs(prev => [event, ...prev].slice(0, 300));
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('log:event', onLog);

    return () => {
      leaveGuild(guild.id);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('log:event', onLog);
    };
  }, [guild?.id]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    pausedRef.current = next;
  };

  const filtered = logs.filter((l) => {
    if (filter !== 'all' && l.category !== filter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    const hay = `${l.title || ''} ${l.description || ''} ${l.channel?.name || ''} ${l.author?.tag || ''} ${l.before || ''} ${l.after || ''}`.toLowerCase();
    return hay.includes(q);
  });

  const saveLogConfig = async () => {
    if (!canEdit) { toast.error('Mod access required.'); return; }
    setSaving(true);
    try {
      for (const [type, channelId] of Object.entries(logConfig)) {
        await api.post(`/api/guild/${guild.id}/logs`, { type, channelId: channelId || null });
      }
      toast.success('Log channels saved!');
      setConfigOpen(false);
    } catch (e) {
      toast.error(e.message || 'Failed to save log channels.');
    }
    setSaving(false);
  };

  if (!guild) {return (
    <div className="p-6 flex items-center justify-center h-64">
      <p className="text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</p>
    </div>
  );}

  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader icon={ScrollText} title="Live Logs" subtitle={`Real-time event stream for ${guild.name}`}>
        <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 min-h-[36px] rounded-full border font-medium
          ${connected ? 'text-emerald-700 dark:text-green-300 border-emerald-500/35 dark:border-green-500/30 bg-emerald-500/[0.08] dark:bg-green-500/[0.08]' : 'text-red-700 dark:text-red-300 border-red-500/35 dark:border-red-500/30 bg-red-500/[0.08]'}`}>
          {connected
            ? <><Circle size={7} className="fill-emerald-500 text-emerald-500 dark:fill-green-400 dark:text-green-400" aria-hidden="true" /> Live</>
            : <><WifiOff size={11} aria-hidden="true" /> Offline</>}
        </div>
        <button
          type="button"
          onClick={togglePause}
          aria-pressed={paused}
          aria-label={paused ? 'Resume event stream' : 'Pause event stream'}
          className={paused ? 'cyber-button-success flex items-center gap-1.5 text-xs py-1.5' : 'cyber-button flex items-center gap-1.5 text-xs py-1.5'}
        >
          {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" onClick={() => setConfigOpen(o => !o)} aria-expanded={configOpen} className="cyber-button flex items-center gap-1.5 text-xs py-1.5">
          <Filter size={12} aria-hidden="true" /> Log Channels
        </button>
        {logs.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => {
                const rows = [['time', 'category', 'title', 'description', 'channel', 'author'],
                  ...filtered.map((l) => [
                    new Date(l.timestamp).toISOString(),
                    l.category || '',
                    l.title || '',
                    (l.description || '').replaceAll(',', ' '),
                    l.channel?.name || '',
                    l.author?.tag || '',
                  ])];
                const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `logs-${guild.id}.csv`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="cyber-button flex items-center gap-1.5 text-xs py-1.5"
            >
              <Download size={12} aria-hidden="true" /> CSV
            </button>
            <button type="button" onClick={() => setLogs([])} aria-label="Clear displayed logs" className="cyber-button flex items-center gap-1.5 text-xs py-1.5 text-red-600 dark:text-red-300 hover:text-red-700 dark:hover:text-red-200 border-red-500/25 hover:border-red-500/40">
              <Trash2 size={12} aria-hidden="true" /> Clear
            </button>
          </>
        )}
      </PageHeader>

      {!canEdit && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300/80 flex items-center gap-1.5" role="note">Read-only access — Mod level or higher is required to change log channels.</p>
      )}

      {/* Log channel config panel */}
      {configOpen && (
        <div className="cyber-card p-5 mb-4 animate-fade-in">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Log Channel Configuration</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-500">Map event types to Discord channels</p>
          </div>
          <div className="grid md:grid-cols-2 gap-3 mb-4">
            {LOG_TYPES.map(({ key, label }) => (
              <div key={key}>
                <label className="text-xs text-slate-600 dark:text-zinc-400 block mb-1">{label}</label>
                <select
                  value={logConfig[key] || ''}
                  onChange={e => setLogConfig(c => ({ ...c, [key]: e.target.value || null }))}
                  className="cyber-select text-xs"
                >
                  <option value="">— Disabled —</option>
                  {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
              </div>
            ))}
          </div>
          <button onClick={saveLogConfig} disabled={saving || !canEdit} title={canEdit ? undefined : 'Mod access required'} className="cyber-button-solid flex items-center gap-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed">
            {saving ? <Loader size={12} className="animate-spin" aria-hidden="true" /> : <Save size={12} aria-hidden="true" />}
            {saving ? 'Saving…' : 'Save Log Channels'}
          </button>
        </div>
      )}

      <div className="relative mb-3">
        <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, users, channels…" aria-label="Search log events" className="cyber-input ps-9 text-xs" />
      </div>

      {/* Category filter pills */}
      <div className="flex gap-1.5 mb-4 flex-wrap" role="group" aria-label="Filter log categories">
        {CATEGORIES.map(cat => {
          const count = cat.id === 'all' ? logs.length : logs.filter(l => l.category === cat.id).length;
          const isActive = filter === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setFilter(cat.id)}
              aria-pressed={isActive}
              className={`eb-filter-pill ${isActive ? 'is-active' : ''}`}
            >
              {cat.label}
              {count > 0 && (
                <span className="text-[10px] tabular-nums opacity-70">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Log stream */}
      <div className="glass-panel p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="eb-panel-icon !w-7 !h-7"><ScrollText size={14} aria-hidden="true" /></span>
          <span className="text-xs font-bold text-slate-900 dark:text-white">Event Stream</span>
          {paused && (
            <span className="cyber-badge-yellow ms-1">Paused</span>
          )}
          <span className="text-xs text-slate-500 dark:text-zinc-400 ms-auto tabular-nums">{filtered.length} / 300</span>
          {connected && !paused && (
            <div className="flex items-center gap-1" role="status" aria-label="Live stream connected">
              <Circle size={6} className="text-emerald-600 dark:text-green-400 fill-emerald-500 dark:fill-green-400" aria-hidden="true" />
              <span className="text-[10px] text-emerald-700 dark:text-green-300">Live</span>
            </div>
          )}
        </div>

        <div className="space-y-1.5 max-h-[560px] overflow-y-auto pe-1">
          {filtered.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title="Waiting for events…"
              subtitle={connected ? `Events will appear here as they happen in ${guild.name}` : 'Reconnecting to live stream…'}
            />
          ) : (
            filtered.map((log, i) => (
              <LogEntry key={`${log.timestamp}-${i}`} log={log} />
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
