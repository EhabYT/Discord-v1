import React, { useEffect, useMemo, useState } from 'react';
import { Command, Search, Power, Copy, ChevronDown } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

const GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'mod', label: 'Mod' },
  { id: 'music', label: 'Music' },
  { id: 'fun', label: 'Fun' },
  { id: 'tools', label: 'Tools' },
  { id: 'xp', label: 'XP' },
  { id: 'server', label: 'Server' },
];

const MOD = new Set(['ban','softban','kick','timeout','untimeout','warn','warnings','removewarn','note','role','lock','unlock','lockdown','slowmode','clear','snipe','editsnipe','automod','whitelist','vmute','unvmute','unban','setnick','move','announce','say']);
const MUSIC = new Set(['play','skip','stop','leave','pause','resume','queue','remove','seek','replay','nowplaying','volume','shuffle','loop','autoplay','lyrics','filters']);
const FUN = new Set(['fun','games','coinflip','roll','ship','wouldyourather','truthordare','slots','work','pay','points','daily','streak','badges','rep','credits']);
const TOOLS = new Set(['tools','define','math','qr','afk','remind','reminders','tag','jumbo','firstmessage','ping','help','info','avatar','banner','userinfo','roleinfo','channelinfo','invites','poll','suggest','confess']);
const XP = new Set(['rank','leaderboard','givexp','setlevel','resetxp','levelsettings','stats','serverstats','membercount']);
const SERVER = new Set(['ticket','giveaway','welcome','logging','reactionrole','setupverification','birthday','birthdaysettings','serverinfo']);

function groupOf(name) {
  if (MOD.has(name)) return 'mod';
  if (MUSIC.has(name)) return 'music';
  if (FUN.has(name)) return 'fun';
  if (TOOLS.has(name)) return 'tools';
  if (XP.has(name)) return 'xp';
  if (SERVER.has(name)) return 'server';
  return 'tools';
}

function allSubs(c) {
  // Backend shape (guilds.js): { subs: [...], groups: [{ subs: [...] }] }.
  // Option groups hold the real subcommands for complex commands.
  return [...(c.subs || []), ...(c.groups || []).flatMap((g) => g.subs || [])];
}

function copyText(text) {
  return navigator.clipboard?.writeText(text).catch(() => {});
}

export default function Commands({ guild, permLevel = 0 }) {
  const toast = useToast();
  const [commands, setCommands] = useState([]);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState(null);
  const canToggle = permLevel >= 3;

  const load = () => {
    if (!guild?.id) return;
    api.get(`/api/guild/${guild.id}/commands`)
      .then((d) => setCommands(d.commands || []))
      .catch(() => setCommands([]));
  };

  useEffect(load, [guild?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((c) => {
      if (tab !== 'all' && groupOf(c.name) !== tab) return false;
      if (!q) return true;
      const blob = [
        c.name, c.description,
        ...allSubs(c).map((s) => `${s.name} ${s.description}`),
      ].join(' ').toLowerCase();
      return blob.includes(q);
    });
  }, [commands, query, tab]);

  const toggle = async (name, enabled) => {
    if (!canToggle) return;
    setCommands((prev) => prev.map((c) => (c.name === name ? { ...c, enabled } : c)));
    try {
      await api.post(`/api/guild/${guild.id}/commands/toggle`, { commandName: name, enabled });
    } catch {
      setCommands((prev) => prev.map((c) => (c.name === name ? { ...c, enabled: !enabled } : c)));
      toast.error('Toggle failed.');
    }
  };

  const disabled = commands.filter((c) => !c.enabled).length;
  const subCount = commands.reduce((n, c) => n + allSubs(c).length, 0);

  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader
        icon={Command}
        title="Commands"
        subtitle={`${commands.length} slash commands · ${subCount} subcommands`}
        badge={disabled ? `${disabled} off` : 'all on'}
        badgeColor={disabled ? 'yellow' : 'green'}
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-slate-900 dark:text-white">{commands.length}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-600">Top-level</p>
        </div>
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-cyan-700 dark:text-cyan-300">{subCount}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-600">Subcommands</p>
        </div>
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-amber-600 dark:text-yellow-300">{disabled}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-600">Disabled here</p>
        </div>
      </div>

      <div className="cyber-card p-4 space-y-3">
        <div className="relative">
          <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search /fun meme, weather, blackjack…"
            aria-label="Search slash commands"
            className="cyber-input ps-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Command categories">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              onClick={() => setTab(g.id)}
              aria-pressed={tab === g.id}
              className={`text-[11px] font-medium px-3 py-2 min-h-[32px] rounded-lg border transition-all ${
                tab === g.id
                  ? 'border-cyan-500/40 dark:border-cyan-300/40 bg-cyan-500/10 dark:bg-cyan-400/10 text-cyan-700 dark:text-cyan-200'
                  : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:border-slate-300 dark:hover:border-white/20'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {filtered.map((c) => {
          const subs = allSubs(c);
          const hasSubs = subs.length > 0;
          const expanded = open === c.name;
          return (
            <div key={c.name} className="cyber-card px-3 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : c.name)}
                  aria-expanded={expanded}
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} /${c.name} details`}
                  className="flex-1 min-w-0 text-start"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-cyan-700 dark:text-cyan-300">/{c.name}</span>
                    {hasSubs ? (
                      <span className="text-[10px] text-slate-500 dark:text-zinc-500 tabular-nums">{subs.length} subs</span>
                    ) : null}
                    <ChevronDown size={12} className={`text-slate-500 dark:text-zinc-500 transition ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </div>
                  {c.description && <p className="text-[11px] text-slate-600 dark:text-zinc-400 truncate mt-0.5">{c.description}</p>}
                </button>
                <button
                  type="button"
                  onClick={() => { copyText(`/${c.name}`); toast.success(`Copied /${c.name}`); }}
                  className="cyber-icon-button"
                  title={`Copy /${c.name}`}
                  aria-label={`Copy /${c.name}`}
                >
                  <Copy size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canToggle}
                  onClick={() => toggle(c.name, !c.enabled)}
                  aria-pressed={c.enabled}
                  aria-label={`Turn /${c.name} ${c.enabled ? 'off' : 'on'} in this server`}
                  className={`text-[11px] font-medium px-3 py-2 min-h-[32px] rounded-lg border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                    c.enabled
                      ? 'border-emerald-500/35 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/35 dark:border-yellow-500/25 text-amber-700 dark:text-yellow-300'
                  }`}
                  title={canToggle ? 'Toggle in this server' : 'Admin only'}
                >
                  <Power size={11} className="inline me-1" aria-hidden="true" />
                  {c.enabled ? 'On' : 'Off'}
                </button>
              </div>
              {expanded && hasSubs && (
                <div className="mt-2 ps-2 border-s border-slate-200 dark:border-white/10 space-y-1">
                  {(c.groups || []).map((g) => (
                    <div key={`g-${g.name}`}>
                      <p className="font-mono text-[11px] text-indigo-700 dark:text-indigo-300/90">{g.name}</p>
                      <div className="ms-2 space-y-1">
                        {(g.subs || []).map((s) => (
                          <div key={s.name} className="flex items-baseline gap-2">
                            <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-200/80">{s.name}</span>
                            <span className="text-[11px] text-slate-500 dark:text-zinc-500 truncate">{s.description}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {(c.subs || []).map((s) => (
                    <div key={s.name} className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-200/80">{s.name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-500 truncate">{s.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-xs text-slate-600 dark:text-zinc-400 text-center py-8">No commands match.</p>
        )}
      </div>
    </div>
  );
}
