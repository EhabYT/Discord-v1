import React, { useState, useEffect, useCallback } from 'react';
import {
  Gift, Plus, RotateCcw, Square, Clock, Users, Hash,
  RefreshCw, X, Trophy, ChevronDown, ChevronUp,
  Trash2, Copy, Shield, Star, SlidersHorizontal
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

/* ── Countdown hook ─────────────────────────────────────────────── */
function useCountdown(endsAt) {
  const [left, setLeft] = useState('');
  const [pct,  setPct]  = useState(100);

  useEffect(() => {
    const WINDOW = 7 * 24 * 3600 * 1000;
    const tick = () => {
      const diff = endsAt - Date.now();
      if (diff <= 0) { setLeft('Ended'); setPct(0); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLeft(h > 0 ? `${h}h ${m}m ${s}s` : m > 0 ? `${m}m ${s}s` : `${s}s`);
      setPct(Math.max(2, Math.min(100, (diff / WINDOW) * 100)));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  return { left, pct };
}

/* ── Color presets for giveaways ────────────────────────────────── */
const COLORS = [
  { label: 'Pink',    hex: '#FF69B4' },
  { label: 'Cyan',    hex: '#00FFFF' },
  { label: 'Gold',    hex: '#FFD700' },
  { label: 'Purple',  hex: '#9B59B6' },
  { label: 'Green',   hex: '#2ECC71' },
  { label: 'Orange',  hex: '#E67E22' },
  { label: 'Red',     hex: '#E74C3C' },
  { label: 'Blue',    hex: '#3498DB' },
];

/* ── Durations ─────────────────────────────────────────────────── */
const DURATIONS = [
  { label: '5 min',    ms: 5 * 60 * 1000 },
  { label: '10 min',   ms: 10 * 60 * 1000 },
  { label: '15 min',   ms: 15 * 60 * 1000 },
  { label: '30 min',   ms: 30 * 60 * 1000 },
  { label: '1 hour',   ms: 60 * 60 * 1000 },
  { label: '2 hours',  ms: 2 * 60 * 60 * 1000 },
  { label: '6 hours',  ms: 6 * 60 * 60 * 1000 },
  { label: '12 hours', ms: 12 * 60 * 60 * 1000 },
  { label: '1 day',    ms: 24 * 60 * 60 * 1000 },
  { label: '2 days',   ms: 2 * 24 * 60 * 60 * 1000 },
  { label: '3 days',   ms: 3 * 24 * 60 * 60 * 1000 },
  { label: '7 days',   ms: 7 * 24 * 60 * 60 * 1000 },
];

const DEFAULT_FORM = {
  prize: '', description: '', duration: DURATIONS[4].ms,
  winners: 1, channelId: '', requiredRoleId: '',
  color: '#FF69B4', dmWinner: true, host: '',
};

const TIME_UNITS = [
  { label: 'Minutes', ms: 60 * 1000 },
  { label: 'Hours',   ms: 60 * 60 * 1000 },
  { label: 'Days',    ms: 24 * 60 * 60 * 1000 },
];

const MAX_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

/* ── Duration picker: presets plus a custom value/unit pair ───────── */
function DurationInput({ value, onChange }) {
  const [amount, setAmount] = useState(2);
  const [unitMs, setUnitMs] = useState(60 * 60 * 1000);
  const applyCustom = (a, u) => {
    const ms = Math.round(Math.max(1, Number(a) || 1) * u);
    onChange(Math.min(MAX_DURATION_MS, Math.max(60 * 1000, ms)));
  };
  if (!DURATIONS.some(d => d.ms === value)) {
    return (
      <div className="flex gap-2">
        <input type="number" min="1" value={amount} aria-label="Custom duration value"
          onChange={e => { setAmount(e.target.value); applyCustom(e.target.value, unitMs); }}
          className="cyber-input" />
        <select value={unitMs} aria-label="Custom duration unit"
          onChange={e => { setUnitMs(Number(e.target.value)); applyCustom(amount, Number(e.target.value)); }}
          className="cyber-select">
          {TIME_UNITS.map(u => <option key={u.ms} value={u.ms}>{u.label}</option>)}
        </select>
        <button onClick={() => onChange(DURATIONS[4].ms)} title="Back to presets" aria-label="Back to duration presets"
          className="px-3 min-h-[40px] text-[11px] font-medium text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors flex-shrink-0">
          Presets
        </button>
      </div>
    );
  }
  return (
    <select value={value} onChange={e => {
        if (e.target.value === 'custom') applyCustom(amount, unitMs);
        else onChange(Number(e.target.value));
      }} className="cyber-select">
      {DURATIONS.map(d => <option key={d.ms} value={d.ms}>{d.label}</option>)}
      <option value="custom">Custom…</option>
    </select>
  );
}

const fmtDuration = (ms) => DURATIONS.find(d => d.ms === ms)?.label
  || (ms >= 24 * 60 * 60 * 1000 ? `${Math.round(ms / (24 * 60 * 60 * 1000))}d`
    : ms >= 60 * 60 * 1000 ? `${Math.round(ms / (60 * 60 * 1000))}h`
    : `${Math.round(ms / (60 * 1000))}m`);

/* ── GiveawayCard ───────────────────────────────────────────────── */
function GiveawayCard({ g, channels, roles, onEnd, onReroll, onDelete, onDuplicate, actionPending, canAct = true }) {
  const [expanded, setExpanded] = useState(false);
  const { left, pct } = useCountdown(g.endsAt);
  const isActive   = g.active && g.endsAt > Date.now();
  const chanName   = channels.find(c => c.id === g.channelId)?.name || g.channelId;
  const reqRole    = g.requiredRoleId ? roles.find(r => r.id === g.requiredRoleId) : null;
  const endingId   = g.id + 'end';
  const rerollId   = g.id + 'reroll';
  const deleteId   = g.id + 'delete';

  return (
    <div className={`cyber-card transition-all ${isActive ? 'border-cyan-500/25 hover:border-cyan-500/40' : 'opacity-70 hover:opacity-90'}`}>
      {/* Main row */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Icon with color accent */}
          <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border relative overflow-hidden"
            style={{
              background: `${g.color || '#FF69B4'}18`,
              borderColor: `${g.color || '#FF69B4'}40`,
            }}>
            <Gift size={20} style={{ color: g.color || '#FF69B4' }} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{g.prize}</h3>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                isActive
                  ? 'bg-green-500/[0.12] text-emerald-700 dark:text-green-400 border-green-500/25'
                  : 'bg-slate-500/10 dark:bg-gray-500/10 text-slate-600 dark:text-gray-400 border-slate-300 dark:border-gray-500/20'
              }`}>
                {isActive ? 'Active' : 'Ended'}
              </span>
              {reqRole && (
                <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
                  <Shield size={9} /> {reqRole.name}
                </span>
              )}
            </div>

            {g.description && (
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5 line-clamp-1">{g.description}</p>
            )}

            <div className="flex items-center gap-4 mt-2 flex-wrap">
              <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400 tabular-nums">
                <Trophy size={10} className="text-amber-600/80 dark:text-yellow-500/70 flex-shrink-0" aria-hidden="true" />
                {g.winners} {g.winners === 1 ? 'winner' : 'winners'}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400">
                <Hash size={10} className="text-slate-500 dark:text-zinc-500 flex-shrink-0" aria-hidden="true" />
                #{chanName}
              </span>
              <span className="flex items-center gap-1.5 text-xs">
                <Clock size={10} className={isActive ? 'text-cyan-600 dark:text-cyan-500/60' : 'text-slate-500 dark:text-zinc-500'} aria-hidden="true" />
                <span className={isActive ? 'text-cyan-700 dark:text-cyan-300 font-mono text-[11px] tabular-nums' : 'text-slate-500 dark:text-zinc-400'} title={g.endsAt ? new Date(g.endsAt).toLocaleString() : undefined}>
                  {isActive ? left : `Ended ${new Date(g.endsAt).toLocaleDateString()}`}
                </span>
              </span>
              {typeof g.entries === 'number' && (
                <span className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-400 tabular-nums">
                  <Users size={10} className="text-slate-500 dark:text-zinc-500 flex-shrink-0" aria-hidden="true" />
                  {g.entries} {g.entries === 1 ? 'entry' : 'entries'}
                </span>
              )}
            </div>

            {/* Winners display for ended */}
            {!isActive && g.winnerIds?.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <Star size={10} className="text-amber-600 dark:text-yellow-300 flex-shrink-0" aria-hidden="true" />
                <span className="text-[10px] text-slate-500 dark:text-zinc-500">Winners:</span>
                {g.winnerIds.map(id => (
                    <span key={id} className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/15 dark:bg-yellow-500/10 border border-yellow-500/30 dark:border-yellow-500/20 text-amber-700 dark:text-yellow-300 font-mono">
                      {`<@${id}>`}
                    </span>
                ))}
              </div>
            )}
          </div>

          {/* Action buttons — end/reroll/delete all require Mod (level 2)
              backend-side; read-only viewers keep the expand toggle. */}
          <div className="flex flex-col gap-1.5 flex-shrink-0">
            {canAct && (
            <button
              onClick={() => onReroll(g.id)}
              disabled={actionPending === rerollId}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 min-h-[36px] rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-700 dark:text-purple-300 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
              <RotateCcw size={11} className={actionPending === rerollId ? 'animate-spin' : ''} aria-hidden="true" />
              {actionPending === rerollId ? 'Rolling…' : 'Reroll'}
            </button>
            )}
            {canAct && isActive && (
              <button
                onClick={() => onEnd(g.id)}
                disabled={actionPending === endingId}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 min-h-[36px] rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-700 dark:text-red-300 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                <Square size={11} aria-hidden="true" />
                {actionPending === endingId ? 'Ending…' : 'End Early'}
              </button>
            )}
            <button
              onClick={() => setExpanded(v => !v)}
              aria-expanded={expanded}
              className="flex items-center gap-1 text-xs px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.07] border border-slate-200 dark:border-white/[0.07] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-all">
              {expanded ? <ChevronUp size={11} aria-hidden="true" /> : <ChevronDown size={11} aria-hidden="true" />}
              {expanded ? 'Less' : 'More'}
            </button>
          </div>
        </div>

        {/* Progress bar for active */}
        {isActive && (
          <div className="mt-4 space-y-1">
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.05] overflow-hidden">
              <div className="h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${g.color || '#FF69B4'}80, ${g.color || '#FF69B4'})`,
                  boxShadow: `0 0 8px ${g.color || '#FF69B4'}60`,
                }} />
            </div>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400 text-right">{Math.round(pct)}% time remaining</p>
          </div>
        )}
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="border-t border-slate-200 dark:border-white/[0.05] px-5 py-4 bg-slate-900/[0.02] dark:bg-white/[0.01] space-y-3 animate-fade-in">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-slate-500 dark:text-zinc-500 text-[10px] uppercase tracking-wide mb-1">Message ID</p>
              <p className="text-slate-700 dark:text-zinc-300 font-mono text-[11px] truncate">{g.id}</p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-zinc-500 text-[10px] uppercase tracking-wide mb-1">Hosted By</p>
              <p className="text-slate-700 dark:text-zinc-300 text-[11px]">{g.host ? g.host : (g.hostId === 'Dashboard' ? '🖥 Dashboard' : `<@${g.hostId}>`)}</p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-zinc-500 text-[10px] uppercase tracking-wide mb-1">End Time</p>
              <p className="text-slate-700 dark:text-zinc-300 text-[11px] tabular-nums">{new Date(g.endsAt).toLocaleString()}</p>
            </div>
            {g.description && (
              <div>
                <p className="text-slate-500 dark:text-zinc-500 text-[10px] uppercase tracking-wide mb-1">Description</p>
                <p className="text-slate-700 dark:text-zinc-300 text-[11px]">{g.description}</p>
              </div>
            )}
          </div>
          {canAct && (
          <div className="flex gap-2 pt-1">
            <button onClick={() => onDuplicate(g)} aria-label={`Duplicate giveaway ${g.prize || ''}`}
              className="flex items-center gap-1.5 text-[11px] font-medium px-3 py-2 min-h-[36px] rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 dark:border-cyan-500/20 text-cyan-700 dark:text-cyan-300 transition-all">
              <Copy size={10} aria-hidden="true" /> Duplicate
            </button>
            <button onClick={() => onDelete(g.id)}
              disabled={actionPending === deleteId}
              aria-label={`Delete giveaway ${g.prize || ''}`}
              className="flex items-center gap-1.5 text-[11px] font-medium px-3 py-2 min-h-[36px] rounded-lg bg-red-500/[0.08] hover:bg-red-500/15 border border-red-500/25 dark:border-red-500/20 text-red-700 dark:text-red-300 transition-all disabled:opacity-40 disabled:cursor-not-allowed ml-auto">
              <Trash2 size={10} aria-hidden="true" />
              {actionPending === deleteId ? 'Deleting…' : 'Delete'}
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Main page ──────────────────────────────────────────────────── */
export default function Giveaways({ guild, guildData, permLevel }) {
  const toast = useToast();
  const [giveaways,     setGiveaways]     = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [showForm,      setShowForm]      = useState(false);
  const [form,          setForm]          = useState(DEFAULT_FORM);
  const [creating,      setCreating]      = useState(false);
  const [actionPending, setActionPending] = useState('');
  const [query, setQuery] = useState('');
  const [settings, setSettings] = useState({});
  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const channels = guildData?.guild?.channels?.filter(c => c.type === 0) || [];
  const roles    = guildData?.guild?.roles || [];

  const load = useCallback(async () => {
    if (!guild?.id) return;
    setLoading(true);
    try {
      setGiveaways(await api.get(`/api/guild/${guild.id}/giveaways`) || []);
    } catch {}
    try {
      setSettings(await api.get(`/api/guild/${guild.id}/giveaways/settings`) || {});
    } catch {}
    setLoading(false);
  }, [guild?.id]);

  useEffect(() => { load(); }, [load]);

  const validDuration = (ms) => DURATIONS.some(d => d.ms === ms) ? ms : DEFAULT_FORM.duration;

  const openNew = () => {
    setForm({
      ...DEFAULT_FORM,
      channelId: settings.channelId || '',
      duration: validDuration(settings.duration),
      winners: settings.winners || 1,
      requiredRoleId: settings.requiredRoleId || '',
      color: settings.color || DEFAULT_FORM.color,
      dmWinner: settings.dmWinner !== false,
      host: settings.host || '',
    });
    setShowForm(true);
  };

  const openSettings = () => {
    setDraft({
      channelId: settings.channelId || '',
      duration: validDuration(settings.duration),
      winners: settings.winners || 1,
      requiredRoleId: settings.requiredRoleId || '',
      color: settings.color || DEFAULT_FORM.color,
      dmWinner: settings.dmWinner !== false,
      host: settings.host || '',
    });
    setShowSettings(true);
  };

  const saveSettings = async () => {
    if (!draft) return;
    setSavingSettings(true);
    try {
      const saved = await api.post(`/api/guild/${guild.id}/giveaways/settings`, draft);
      setSettings(saved || draft);
      setShowSettings(false);
      toast.success('Giveaway defaults saved — new forms are pre-filled!');
    } catch (e) {
      toast.error(e.message || 'Failed to save defaults.');
    }
    setSavingSettings(false);
  };

  const create = async () => {
    if (!form.prize.trim()) { toast.error('Prize name is required.'); return; }
    if (!form.channelId)    { toast.error('Please select a channel.'); return; }
    setCreating(true);
    try {
      await api.post(`/api/guild/${guild.id}/giveaways/create`, {
        ...form,
        duration: Number(form.duration),
        winners:  Number(form.winners),
      });
      setShowForm(false);
      setForm(DEFAULT_FORM);
      toast.success(`🎉 "${form.prize}" giveaway launched!`);
      await load();
    } catch (e) {
      toast.error(e.message || 'Failed to create giveaway.');
    }
    setCreating(false);
  };

  const endGiveaway = async (id) => {
    setActionPending(id + 'end');
    try {
      await api.post(`/api/guild/${guild.id}/giveaways/${id}/end`, {});
      toast.success('Giveaway ended — winners picked!');
      await load();
    } catch (e) { toast.error(e.message || 'Failed to end giveaway.'); }
    setActionPending('');
  };

  const reroll = async (id) => {
    setActionPending(id + 'reroll');
    try {
      await api.post(`/api/guild/${guild.id}/giveaways/${id}/reroll`, {});
      toast.success('New winner selected! 🎉');
      await load();
    } catch (e) { toast.error(e.message || 'Failed to reroll.'); }
    setActionPending('');
  };

  const deleteGiveaway = async (id) => {
    setActionPending(id + 'delete');
    try {
      await api.delete(`/api/guild/${guild.id}/giveaways/${id}`);
      toast.success('Giveaway removed.');
      setGiveaways(gs => gs.filter(g => g.id !== id));
    } catch (e) { toast.error(e.message || 'Failed to delete giveaway.'); }
    setActionPending('');
  };

  const duplicate = (g) => {
    setForm({
      prize:          g.prize,
      description:    g.description || '',
      duration:       DURATIONS[4].ms,
      winners:        g.winners,
      channelId:      g.channelId,
      requiredRoleId: g.requiredRoleId || '',
      color:          g.color || '#FF69B4',
      dmWinner:       g.dmWinner ?? true,
      host:           g.host || '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.success('Form pre-filled — adjust and launch!');
  };

  if (!guild) return <div className="p-6 text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</div>;

  const canCreate = permLevel >= 2;
  const q = query.trim().toLowerCase();
  const matches = (g) => !q || `${g.prize || ''} ${g.description || ''} ${g.channelId || ''}`.toLowerCase().includes(q);
  const active    = giveaways.filter(g => g.active && g.endsAt > Date.now() && matches(g));
  const ended     = giveaways.filter(g => (!g.active || g.endsAt <= Date.now()) && matches(g));

  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader icon={Gift} title="Giveaways" subtitle={`${guild.name} · ${active.length} active`}>
        <button onClick={load} disabled={loading} aria-label="Refresh giveaways"
          className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:border-cyan-500/35 transition-all">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
        </button>
        {canCreate && (
          <button onClick={() => setShowSettings(v => { if (!v) openSettings(); return !v; })} aria-expanded={showSettings}
            className={`flex items-center gap-2 px-3 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-all ${
              showSettings
                ? 'bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-300 dark:border-white/10 text-slate-800 dark:text-zinc-300'
                : 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:border-cyan-500/35'
            }`}>
            <SlidersHorizontal size={13} aria-hidden="true" />
            Defaults
          </button>
        )}
        {canCreate && (
          <button onClick={() => (showForm ? setShowForm(false) : openNew())}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              showForm
                ? 'bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-400'
                : 'cyber-button-solid'
            }`}>
            {showForm ? <X size={13} /> : <Plus size={13} />}
            {showForm ? 'Cancel' : 'New Giveaway'}
          </button>
        )}
      </PageHeader>

      {/* Defaults settings */}
      {showSettings && draft && (
        <div className="glass-panel p-5 !border-purple-400/30 dark:!border-purple-300/25 animate-slide-up">
          <div className="eb-section-head mb-1">
            <span className="eb-section-icon !border-purple-400/30 dark:!border-purple-300/25"><SlidersHorizontal size={14} className="text-purple-600 dark:text-purple-200" /></span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">Default Settings</h2>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 mb-4 ml-10">Pre-fill every new giveaway form. Existing giveaways are untouched.</p>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cyber-label mb-1.5">Default Channel</label>
                <select value={draft.channelId}
                  onChange={e => setDraft(d => ({ ...d, channelId: e.target.value }))}
                  className="cyber-select">
                  <option value="">— None —</option>
                  {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="cyber-label mb-1.5">Default Duration</label>
                <DurationInput value={draft.duration}
                  onChange={v => setDraft(d => ({ ...d, duration: v }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cyber-label mb-1.5">Default Winners (1–20)</label>
                <input type="number" min="1" max="20" value={draft.winners}
                  onChange={e => setDraft(d => ({ ...d, winners: Math.min(20, Math.max(1, Number(e.target.value))) }))}
                  className="cyber-input" />
              </div>
              <div>
                <label className="cyber-label mb-1.5">Default Required Role</label>
                <select value={draft.requiredRoleId}
                  onChange={e => setDraft(d => ({ ...d, requiredRoleId: e.target.value }))}
                  className="cyber-select">
                  <option value="">— Anyone can enter —</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="cyber-label mb-1.5">Default Host <span className="text-zinc-500">(optional)</span></label>
              <input type="text" placeholder="e.g. EB Team" maxLength={32} aria-label="Default host"
                value={draft.host || ''}
                onChange={e => setDraft(d => ({ ...d, host: e.target.value }))}
                className="cyber-input" />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="cyber-label mb-1.5">Default Color</label>
                <div className="flex gap-2 items-center">
                  <input type="color" value={draft.color} aria-label="Default embed color"
                    onChange={e => setDraft(d => ({ ...d, color: e.target.value }))}
                    className="h-10 w-14 rounded-lg border border-cyan-500/20 cursor-pointer p-1 bg-transparent" />
                  <input type="text" value={draft.color} maxLength={7} aria-label="Default embed color hex"
                    onChange={e => setDraft(d => ({ ...d, color: e.target.value }))}
                    className="cyber-input font-mono text-xs w-24" />
                </div>
              </div>
              <label className="flex items-center gap-3 cursor-pointer group pb-1 min-h-[44px] select-none">
                <input
                  type="checkbox"
                  checked={draft.dmWinner}
                  onChange={() => setDraft(d => ({ ...d, dmWinner: !d.dmWinner }))}
                  className="w-4 h-4 rounded accent-cyan-500 flex-shrink-0"
                />
                <p className="text-xs text-slate-700 dark:text-zinc-200">DM winners by default</p>
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={saveSettings} disabled={savingSettings} className="cyber-button-solid flex items-center gap-2">
                {savingSettings ? 'Saving…' : 'Save Defaults'}
              </button>
              <button onClick={() => { setShowSettings(false); setDraft(null); }}
                className="px-4 py-2 min-h-[40px] text-sm text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search prizes…" aria-label="Search giveaways by prize" className="cyber-input text-xs" />
      </div>

      {/* Stats row */}
      {giveaways.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total', value: giveaways.length, color: 'text-slate-900 dark:text-zinc-300' },
            { label: 'Active', value: active.length, color: 'text-emerald-600 dark:text-green-300' },
            { label: 'Ended', value: ended.length, color: 'text-slate-500 dark:text-zinc-400' },
          ].map(s => (
            <div key={s.label} className="cyber-card p-3 text-center">
              <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-slate-500 dark:text-zinc-500 uppercase tracking-wide mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Create Form */}
      {showForm && (
        <div className="glass-panel mesh-glow p-5 !border-cyan-500/30 dark:!border-cyan-300/25 animate-slide-up relative overflow-hidden">
          <div className="eb-section-head mb-4">
            <span className="eb-section-icon"><Gift size={14} /></span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">Launch a Giveaway</h2>
          </div>
          <div className="space-y-4">
            {/* Prize + Description */}
            <div>
              <label className="cyber-label mb-1.5">Prize <span className="text-red-400">*</span></label>
              <input type="text" placeholder="e.g. Nitro Classic, Steam Gift Card…"
                value={form.prize}
                onChange={e => setForm(f => ({ ...f, prize: e.target.value }))}
                className="cyber-input" />
            </div>
            <div>
              <label className="cyber-label mb-1.5">Description <span className="text-zinc-500">(optional)</span></label>
              <textarea rows={2} placeholder="Extra info about the giveaway…"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className="cyber-input resize-none" />
            </div>

            {/* Duration + Winners */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cyber-label mb-1.5">Duration</label>
                <DurationInput value={form.duration}
                  onChange={v => setForm(f => ({ ...f, duration: v }))} />
              </div>
              <div>
                <label className="cyber-label mb-1.5">Winners <span className="text-zinc-500">(1–20)</span></label>
                <input type="number" min="1" max="20" value={form.winners}
                  onChange={e => setForm(f => ({ ...f, winners: Math.min(20, Math.max(1, Number(e.target.value))) }))}
                  className="cyber-input" />
              </div>
            </div>

            {/* Channel + Required Role */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cyber-label mb-1.5">Channel <span className="text-red-400">*</span></label>
                <select value={form.channelId}
                  onChange={e => setForm(f => ({ ...f, channelId: e.target.value }))}
                  className="cyber-select">
                  <option value="">— Select channel —</option>
                  {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="cyber-label mb-1.5 flex items-center gap-1">
                  <Shield size={9} aria-hidden="true" /> Required Role <span className="text-zinc-500">(optional)</span>
                </label>
                <select value={form.requiredRoleId}
                  onChange={e => setForm(f => ({ ...f, requiredRoleId: e.target.value }))}
                  className="cyber-select">
                  <option value="">— Anyone can enter —</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
            </div>

            {/* Host */}
            <div>
              <label className="cyber-label mb-1.5">Host <span className="text-zinc-500">(optional, shown on card + panel)</span></label>
              <input type="text" placeholder="e.g. EB Team" maxLength={32} aria-label="Giveaway host"
                value={form.host}
                onChange={e => setForm(f => ({ ...f, host: e.target.value }))}
                className="cyber-input" />
            </div>

            {/* Color */}
            <div>
              <label className="cyber-label mb-2">Embed Color</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {COLORS.map(c => (
                  <button key={c.hex} type="button" title={c.label} aria-label={`Embed color ${c.label} ${c.hex}`} aria-pressed={form.color === c.hex} onClick={() => setForm(f => ({ ...f, color: c.hex }))}
                    className={`swatch-sm w-6 h-6 rounded-md border-2 transition-all hover:scale-110 flex-shrink-0 ${form.color === c.hex ? 'border-slate-900 dark:border-white' : 'border-transparent'}`}
                    style={{ background: c.hex }} />
                ))}
              </div>
              <div className="flex gap-2 items-center">
                <input type="color" value={form.color} aria-label="Custom embed color"
                  onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                  className="h-10 w-14 rounded-lg border border-cyan-500/20 cursor-pointer p-1 bg-transparent" />
                <input type="text" value={form.color} maxLength={7} aria-label="Custom embed color hex"
                  onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
                  className="cyber-input font-mono text-xs w-24" />
              </div>
            </div>

            {/* DM Winner toggle */}
            <label className="flex items-center gap-3 cursor-pointer group min-h-[44px]">
              <input
                type="checkbox"
                checked={form.dmWinner}
                onChange={() => setForm(f => ({ ...f, dmWinner: !f.dmWinner }))}
                className="w-4 h-4 rounded accent-cyan-500 flex-shrink-0"
              />
              <div>
                <p className="text-sm text-slate-800 dark:text-zinc-200">DM winners when giveaway ends</p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">Winners receive a direct message with the prize info</p>
              </div>
            </label>

            {/* Summary */}
            {form.prize && form.channelId && (
              <div className="px-3 py-2.5 rounded-xl border text-xs" role="status" aria-label="Giveaway summary"
                style={{ background: `${form.color}10`, borderColor: `${form.color}30` }}>
                <span style={{ color: form.color }}>🎉 <strong>{form.prize}</strong></span>
                <span className="text-slate-600 dark:text-zinc-400"> · {form.winners} winner{form.winners !== 1 ? 's' : ''}</span>
                <span className="text-slate-600 dark:text-zinc-400"> · #{channels.find(c => c.id === form.channelId)?.name}</span>
                <span className="text-slate-600 dark:text-zinc-400"> · ends in {fmtDuration(form.duration)}</span>
                {form.requiredRoleId && <span className="text-purple-700 dark:text-purple-300"> · 🛡 {roles.find(r => r.id === form.requiredRoleId)?.name}</span>}
                {form.host && <span className="text-cyan-700 dark:text-cyan-300"> · by {form.host}</span>}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button onClick={create} disabled={creating} className="cyber-button-solid flex items-center gap-2">
                <Gift size={14} className={creating ? 'animate-bounce' : ''} aria-hidden="true" />
                {creating ? 'Launching…' : 'Launch Giveaway'}
              </button>
              <button onClick={() => { setShowForm(false); setForm(DEFAULT_FORM); }}
                className="px-4 py-2 min-h-[40px] text-sm text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active */}
      <section aria-label="Active giveaways">
        <p className="text-[10px] font-bold text-slate-500 dark:text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 dark:bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.7)]" aria-hidden="true" />
          Active ({active.length})
        </p>
        {loading ? (
          <div className="space-y-3" role="status" aria-label="Loading giveaways">
            {[0, 1].map(i => <div key={i} className="cyber-card h-28 animate-pulse bg-slate-900/[0.03] dark:bg-white/[0.03]" />)}
          </div>
        ) : active.length === 0 ? (
          <EmptyState
            icon={Gift}
            title="No active giveaways"
            subtitle={canCreate ? 'Hit "New Giveaway" to launch one.' : 'Ask a moderator to start one.'}
          />
        ) : (
          <div className="space-y-3">
            {active.map((g, i) => (
              <div key={g.id} className="animate-slide-up" style={{ animationDelay: `${i * 60}ms` }}>
                <GiveawayCard g={g} channels={channels} roles={roles}
                  onEnd={endGiveaway} onReroll={reroll}
                  onDelete={deleteGiveaway} onDuplicate={duplicate}
                  actionPending={actionPending} canAct={canCreate} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ended */}
      {ended.length > 0 && (
        <section aria-label="Recently ended giveaways">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" aria-hidden="true" />
            Recently Ended ({ended.length})
          </p>
          <div className="space-y-3">
            {ended.map((g, i) => (
              <div key={g.id} className="animate-fade-in" style={{ animationDelay: `${i * 50}ms` }}>
                <GiveawayCard g={g} channels={channels} roles={roles}
                  onEnd={endGiveaway} onReroll={reroll}
                  onDelete={deleteGiveaway} onDuplicate={duplicate}
                  actionPending={actionPending} canAct={canCreate} />
              </div>
            ))}
          </div>
        </section>
      )}

      {!loading && giveaways.length === 0 && !showForm && (
        <EmptyState
          icon={Gift}
          title="No giveaways yet"
          subtitle={canCreate ? 'Launch your first giveaway to get started.' : 'A moderator can start giveaways here.'}
        />
      )}
    </div>
  );
}
