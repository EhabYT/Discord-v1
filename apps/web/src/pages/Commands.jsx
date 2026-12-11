import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Command,
  Copy,
  Hash,
  Power,
  Radio,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import LanguageMenu from '../components/LanguageMenu.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ProfileMenu from '../components/ProfileMenu.jsx';
import { useToast } from '../components/Toast.jsx';
import { useI18n } from '../i18n.jsx';
import api from '../api.js';
import {
  COMMANDS_CATALOG,
  COMMAND_CATEGORIES,
  FEATURED_PACKS,
  groupOfCommand,
} from '../data/commandsCatalog.js';

const CATEGORY_LABELS = Object.fromEntries(COMMAND_CATEGORIES.map((c) => [c.id, c.label]));

function allSubs(c) {
  return [...(c.subs || []), ...(c.groups || []).flatMap((g) => g.subs || [])];
}

function formatParamToken(p) {
  return p.required ? `<${p.name}>` : `[${p.name}]`;
}

function buildUsage(commandName, groupName, sub) {
  const parts = [`/${commandName}`];
  if (groupName) parts.push(groupName);
  if (sub?.name) parts.push(sub.name);
  const params = sub ? sub.params || [] : [];
  for (const p of params) parts.push(formatParamToken(p));
  return parts.join(' ');
}

function buildCommandUsage(cmd) {
  if (allSubs(cmd).length > 0) return `/${cmd.name} <subcommand>`;
  const params = cmd.params || [];
  if (!params.length) return `/${cmd.name}`;
  return [`/${cmd.name}`, ...params.map(formatParamToken)].join(' ');
}

function copyText(text) {
  return navigator.clipboard?.writeText(text).catch(() => {});
}

function readInitialFilters() {
  if (typeof window === 'undefined') return { cmd: '', cat: 'all', q: '', packs: false };
  try {
    const params = new window.URLSearchParams(window.location.search);
    const cmd = (params.get('cmd') || '').replace(/^\//, '').trim().toLowerCase();
    const cat = (params.get('cat') || 'all').trim().toLowerCase();
    const q = (params.get('q') || '').trim();
    const packs = params.get('packs') === '1';
    const validCat = COMMAND_CATEGORIES.some((c) => c.id === cat) ? cat : 'all';
    return { cmd, cat: validCat, q, packs };
  } catch {
    return { cmd: '', cat: 'all', q: '', packs: false };
  }
}

export default function Commands({
  guild,
  permLevel = 0,
  publicView = false,
  auth,
  onNavigate,
}) {
  const { t } = useI18n();
  const toast = useToast();
  const initial = useMemo(readInitialFilters, []);
  const [liveCommands, setLiveCommands] = useState(null);
  const [query, setQuery] = useState(initial.q);
  const [tab, setTab] = useState(initial.cat);
  const [packsOnly, setPacksOnly] = useState(initial.packs);
  const [focusedCmd, setFocusedCmd] = useState(initial.cmd);
  const [open, setOpen] = useState(initial.cmd || null);
  const [copiedSyntax, setCopiedSyntax] = useState('');
  const canToggle = Boolean(guild?.id) && permLevel >= 3;

  useEffect(() => {
    if (!guild?.id) {
      setLiveCommands(null);
      return;
    }
    let active = true;
    api.get(`/api/guild/${guild.id}/commands`)
      .then((d) => {
        if (!active) return;
        const fetched = Array.isArray(d?.commands) ? d.commands : null;
        setLiveCommands(fetched);
      })
      .catch(() => {
        if (active) setLiveCommands(null);
      });
    return () => { active = false; };
  }, [guild?.id]);

  // Merge live guild state (enabled/disabled + any runtime additions) over the
  // complete 100-command static catalog so the directory always works even
  // before a server is selected or when browsing publicly.
  const commands = useMemo(() => {
    if (!liveCommands?.length) return COMMANDS_CATALOG;
    const liveByName = new Map(liveCommands.map((c) => [c.name, c]));
    const merged = COMMANDS_CATALOG.map((cat) => {
      const live = liveByName.get(cat.name);
      return live
        ? {
            ...cat,
            enabled: live.enabled !== false,
            description: live.description || cat.description,
          }
        : cat;
    });
    for (const live of liveCommands) {
      if (!COMMANDS_CATALOG.some((c) => c.name === live.name)) {
        merged.push({
          ...live,
          category: groupOfCommand(live.name),
          enabled: live.enabled !== false,
        });
      }
    }
    return merged;
  }, [liveCommands]);

  const categoryCounts = useMemo(() => {
    const counts = { all: commands.length };
    for (const cat of COMMAND_CATEGORIES) {
      if (cat.id !== 'all') counts[cat.id] = 0;
    }
    for (const c of commands) {
      const cat = c.category || groupOfCommand(c.name);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [commands]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\//, '');
    return commands.filter((c) => {
      if (focusedCmd && c.name !== focusedCmd) return false;
      if (packsOnly && allSubs(c).length === 0) return false;
      if (tab !== 'all' && (c.category || groupOfCommand(c.name)) !== tab) return false;
      if (!q) return true;
      const paramText = (c.params || []).map((p) => `${p.name} ${p.description || ''}`).join(' ');
      const subText = allSubs(c)
        .map((s) => `${s.name} ${s.description || ''} ${(s.params || []).map((p) => `${p.name} ${p.description || ''}`).join(' ')}`)
        .join(' ');
      const blob = `${c.name} ${c.description || ''} ${paramText} ${subText}`.toLowerCase();
      return blob.includes(q);
    });
  }, [commands, query, tab, focusedCmd, packsOnly]);

  const syncUrlParams = (nextCmd, nextCat, nextQ, nextPacks = packsOnly) => {
    if (!publicView || typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (nextCmd) url.searchParams.set('cmd', nextCmd);
      else url.searchParams.delete('cmd');
      if (nextCat && nextCat !== 'all') url.searchParams.set('cat', nextCat);
      else url.searchParams.delete('cat');
      if (nextQ) url.searchParams.set('q', nextQ);
      else url.searchParams.delete('q');
      if (nextPacks) url.searchParams.set('packs', '1');
      else url.searchParams.delete('packs');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      /* ignore */
    }
  };

  const selectCommandFocus = (name) => {
    setFocusedCmd(name);
    setTab('all');
    setPacksOnly(false);
    setQuery('');
    setOpen(name);
    syncUrlParams(name, 'all', '', false);
    document.getElementById('commands-directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const clearFilters = () => {
    setFocusedCmd('');
    setTab('all');
    setPacksOnly(false);
    setQuery('');
    setOpen(null);
    syncUrlParams('', 'all', '', false);
  };

  const handleCopy = (syntax) => {
    copyText(syntax);
    setCopiedSyntax(syntax);
    toast.success(t('cmd.copied', 'Copied {syntax}').replace('{syntax}', syntax));
    window.setTimeout(() => {
      setCopiedSyntax((cur) => (cur === syntax ? '' : cur));
    }, 1800);
  };

  const toggle = async (name, enabled) => {
    if (!canToggle) return;
    setLiveCommands((prev) => {
      const base = prev && prev.length ? prev : COMMANDS_CATALOG;
      return base.map((c) => (c.name === name ? { ...c, enabled } : c));
    });
    try {
      await api.post(`/api/guild/${guild.id}/commands/toggle`, { commandName: name, enabled });
    } catch {
      setLiveCommands((prev) => {
        const base = prev && prev.length ? prev : COMMANDS_CATALOG;
        return base.map((c) => (c.name === name ? { ...c, enabled: !enabled } : c));
      });
      toast.error('Toggle failed.');
    }
  };

  const goDashboard = (target = 'commands') => {
    if (auth?.loggedIn || auth?.authRequired === false) {
      if (onNavigate) onNavigate(target);
      else window.location.assign(`/#${target}`);
      return;
    }
    window.location.assign(`/login?return=${window.encodeURIComponent(`#${target}`)}`);
  };

  const goHome = () => {
    if (onNavigate) {
      try {
        window.history.replaceState({}, '', '/');
      } catch {
        /* ignore */
      }
      onNavigate('home');
      return;
    }
    window.location.assign('/');
  };

  const disabled = commands.filter((c) => c.enabled === false).length;
  const subCount = commands.reduce((n, c) => n + allSubs(c).length, 0);
  const packCount = commands.filter((c) => allSubs(c).length > 0).length;
  const subsShortLabel = t('cmd.subsShort', 'subs');
  const subsSuffixLabel = t('cmd.subsSuffix', 'subcommands');
  const requiredLabel = t('cmd.required', 'required');
  const optionalLabel = t('cmd.optional', 'optional');

  const renderParamDetails = (paramList) => {
    if (!paramList?.length) return null;
    return (
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
        {paramList.map((p) => (
          <div key={p.name} className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
            <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">{formatParamToken(p)}</span>
            <span className="text-slate-400 dark:text-zinc-500"> · {p.type} · {p.required ? requiredLabel : optionalLabel}</span>
            {p.description ? <span> — {p.description}</span> : null}
          </div>
        ))}
      </div>
    );
  };

  const content = (
    <div className={publicView ? 'max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6' : 'page-shell animate-fade-in'}>
      {publicView ? (
        <section className="cyber-card-accent p-6 sm:p-8 animate-fade-in">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 mb-2.5 text-cyan-700 dark:text-cyan-300">
                <Hash size={14} aria-hidden="true" />
                <span className="text-[11px] font-bold uppercase tracking-[0.14em]">{t('cmd.eyebrow', 'In Discord')}</span>
              </div>
              <h1 className="text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold text-slate-900 dark:text-white tracking-tight leading-[1.08] [text-wrap:balance]">
                {t('home.commandsTitle', '100 slash commands. One bot.')}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-300 mt-2.5 leading-relaxed">
                {t('home.commandsSub', 'Full commands with extra features in subcommands.')}{' '}
                {t('cmd.heroHint', 'Inspect every slash command, parameter, and subcommand pack before inviting EB BOT to your server.')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={goHome}
                className="cyber-button inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
                {t('nav.home', 'Home')}
              </button>
              <button
                type="button"
                onClick={() => goDashboard('commands')}
                className="cyber-button-solid inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {t('home.openDashboard', 'Open dashboard')}
                <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-200/80 dark:border-white/[0.08]">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-[#080C12]/80 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{t('cmd.statCommands', 'Slash Commands')}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{commands.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-[#080C12]/80 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{t('cmd.statSubcommands', 'Subcommands')}</p>
              <p className="text-2xl font-bold text-cyan-700 dark:text-cyan-300 mt-0.5 tabular-nums">{subCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-[#080C12]/80 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{t('cmd.statPacks', 'Command Packs')}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{packCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-[#080C12]/80 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{t('cmd.statCategories', 'Categories')}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{COMMAND_CATEGORIES.length - 1}</p>
            </div>
          </div>
        </section>
      ) : (
        <>
          <PageHeader
            icon={Command}
            title={t('nav.commands', 'Commands')}
            subtitle={
              guild?.id
                ? `${commands.length} ${t('cmd.statCommands', 'slash commands')} · ${subCount} ${subsSuffixLabel}`
                : `${commands.length} ${t('cmd.statCommands', 'slash commands')} · ${subCount} ${subsSuffixLabel} · ${t('cmd.selectServerSub', 'Select a server to toggle availability')}`
            }
            badge={
              guild?.id
                ? (disabled ? t('cmd.offCount', '{n} off').replace('{n}', String(disabled)) : t('cmd.allOn', 'all on'))
                : t('cmd.catalogBadge', 'Catalog')
            }
            badgeColor={guild?.id ? (disabled ? 'yellow' : 'green') : 'cyan'}
          />
          <div className="grid grid-cols-3 gap-3">
            <div className="cyber-card p-3.5 text-center">
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">{commands.length}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">{t('cmd.topLevel', 'Top-level')}</p>
            </div>
            <div className="cyber-card p-3.5 text-center">
              <p className="text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">{subCount}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">{t('cmd.statSubcommands', 'Subcommands')}</p>
            </div>
            <div className="cyber-card p-3.5 text-center">
              <p className="text-xl font-bold text-amber-600 dark:text-yellow-300 tabular-nums">{guild?.id ? disabled : packCount}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {guild?.id ? t('cmd.disabledHere', 'Disabled here') : t('cmd.statPacks', 'Command Packs')}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Featured Subcommand Packs */}
      <section aria-labelledby="featured-packs-heading">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className="text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            <h2 id="featured-packs-heading" className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              {t('cmd.packsTitle', 'Featured subcommand packs')}
            </h2>
          </div>
          {focusedCmd ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:underline whitespace-nowrap"
            >
              {t('cmd.showAll', 'Show all {n} commands').replace('{n}', String(commands.length))}
            </button>
          ) : null}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FEATURED_PACKS.map((pack) => {
            const active = focusedCmd === pack.name;
            const entry = commands.find((c) => c.name === pack.name);
            const count = entry ? allSubs(entry).length : 0;
            return (
              <button
                key={pack.name}
                type="button"
                onClick={() => (active ? clearFilters() : selectCommandFocus(pack.name))}
                aria-pressed={active}
                className={`text-start rounded-2xl border p-4 transition-all ${
                  active
                    ? 'border-cyan-500/60 dark:border-cyan-300/50 bg-cyan-500/[0.09] dark:bg-cyan-400/[0.08] shadow-sm'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#0B1018]/90 hover:border-cyan-500/40 dark:hover:border-cyan-300/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-cyan-700 dark:text-cyan-200">{pack.label}</span>
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">{count} {subsShortLabel}</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-zinc-300 mt-1.5 leading-relaxed">{pack.summary}</p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                  {t(`cmd.packDesc.${pack.name}`, pack.description)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Directory Search & Filter Bar */}
      <section id="commands-directory" className="cyber-card p-4 sm:p-5 space-y-3.5 scroll-mt-20">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1">
            <Search size={14} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => {
                const nextQ = e.target.value;
                setQuery(nextQ);
                if (focusedCmd) setFocusedCmd('');
                syncUrlParams('', tab, nextQ, packsOnly);
              }}
              placeholder={t('cmd.searchPlaceholder', 'Search /fun meme, weather, blackjack, timeout…')}
              aria-label={t('cmd.searchPlaceholder', 'Search slash commands')}
              className="cyber-input ps-10 pe-9 text-xs sm:text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  syncUrlParams(focusedCmd, tab, '', packsOnly);
                }}
                aria-label={t('cmd.reset', 'Clear search')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-slate-600 dark:text-zinc-400 tabular-nums whitespace-nowrap">
            <span>
              {t('cmd.showingOf', 'Showing {shown} of {total}')
                .replace('{shown}', String(filtered.length))
                .replace('{total}', String(commands.length))}
            </span>
            {(focusedCmd || query || tab !== 'all' || packsOnly) && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-cyan-700 dark:text-cyan-300 hover:underline font-medium whitespace-nowrap"
              >
                {t('cmd.reset', 'Reset')}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('cmd.statCategories', 'Command categories')}>
          {COMMAND_CATEGORIES.map((g) => {
            const active = tab === g.id && !focusedCmd;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setFocusedCmd('');
                  setTab(g.id);
                  syncUrlParams('', g.id, query, packsOnly);
                }}
                aria-pressed={active}
                className={`text-xs font-medium px-3 py-1.5 min-h-[34px] rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-cyan-500/45 dark:border-cyan-300/45 bg-cyan-500/12 dark:bg-cyan-400/12 text-cyan-800 dark:text-cyan-100'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                {t(`cmd.cat.${g.id}`, g.label)} <span className="opacity-70 ms-0.5">{categoryCounts[g.id] ?? 0}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const nextPacks = !packsOnly;
              setFocusedCmd('');
              setPacksOnly(nextPacks);
              syncUrlParams('', tab, query, nextPacks);
            }}
            aria-pressed={packsOnly}
            className={`text-xs font-medium px-3 py-1.5 min-h-[34px] rounded-lg border transition-colors whitespace-nowrap shrink-0 tabular-nums ms-auto ${
              packsOnly
                ? 'border-cyan-500/45 dark:border-cyan-300/45 bg-cyan-500/12 dark:bg-cyan-400/12 text-cyan-800 dark:text-cyan-100'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:border-slate-300 dark:hover:border-white/20'
            }`}
          >
            {t('cmd.packsOnly', 'Packs only')} <span className="opacity-70 ms-0.5">{packCount}</span>
          </button>
        </div>

        {focusedCmd && (
          <div className="flex items-center justify-between gap-3 pt-1 text-xs text-slate-600 dark:text-zinc-300">
            <span>
              {t('cmd.focusedPrefix', 'Showing command')}{' '}
              <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">/{focusedCmd}</span>
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-cyan-700 dark:text-cyan-300 font-medium hover:underline whitespace-nowrap"
            >
              {t('cmd.showAll', 'Show all {n} commands').replace('{n}', String(commands.length))}
            </button>
          </div>
        )}
      </section>

      {/* Command List */}
      <div className="space-y-2">
        {filtered.map((c) => {
          const subs = allSubs(c);
          const hasSubs = subs.length > 0;
          const params = c.params || [];
          const expanded = open === c.name || filtered.length === 1;
          const catId = c.category || groupOfCommand(c.name);
          const catLabel = t(`cmd.cat.${catId}`, CATEGORY_LABELS[catId] || 'Tools & Info');
          const usageSyntax = buildCommandUsage(c);
          const hasDetails = hasSubs || params.length > 0;
          const optWord = params.length === 1 ? t('cmd.optionSingular', 'option') : t('cmd.optionPlural', 'options');

          return (
            <div key={c.name} id={`cmd-${c.name}`} className="cyber-card px-4 py-3 transition-colors">
              <div className="flex items-start sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(open === c.name ? null : c.name)}
                  aria-expanded={expanded}
                  aria-label={`/${c.name}`}
                  className="flex-1 min-w-0 text-start group"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-mono text-sm font-semibold text-cyan-700 dark:text-cyan-300 group-hover:underline">
                      /{c.name}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {catLabel}
                      {hasSubs ? ` · ${subs.length} ${subsSuffixLabel}` : ''}
                      {!hasSubs && params.length > 0 ? ` · ${params.length} ${optWord}` : ''}
                      {typeof c.cooldown === 'number' ? ` · ${c.cooldown}s ${t('cmd.cooldown', 'cooldown')}` : ''}
                    </span>
                  </div>
                  {c.description && (
                    <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 leading-relaxed">
                      {c.description}
                    </p>
                  )}
                </button>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(usageSyntax)}
                    className="cyber-icon-button"
                    title={usageSyntax}
                    aria-label={`Copy /${c.name}`}
                  >
                    {copiedSyntax === usageSyntax ? (
                      <Check size={13} className="text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                  </button>

                  {guild?.id && (
                    <button
                      type="button"
                      disabled={!canToggle}
                      onClick={() => toggle(c.name, !c.enabled)}
                      aria-pressed={c.enabled !== false}
                      aria-label={`/${c.name}`}
                      className={`text-xs font-medium px-3 py-1.5 min-h-[34px] rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                        c.enabled !== false
                          ? 'border-emerald-500/35 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-500/35 dark:border-yellow-500/25 text-amber-700 dark:text-yellow-300'
                      }`}
                    >
                      <Power size={11} className="inline me-1" aria-hidden="true" />
                      {c.enabled !== false ? 'On' : 'Off'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setOpen(open === c.name ? null : c.name)}
                    aria-expanded={expanded}
                    aria-label={`/${c.name}`}
                    className="cyber-icon-button"
                  >
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              {expanded && (
                <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.025] border border-slate-200/80 dark:border-white/[0.07] px-3 py-2">
                    <code className="font-mono text-xs text-slate-800 dark:text-cyan-100 break-all">
                      {usageSyntax}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(`/${c.name}`)}
                      className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300 hover:underline whitespace-nowrap shrink-0"
                    >
                      /{c.name}
                    </button>
                  </div>

                  {!hasDetails && (
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {t('cmd.noParams', 'Run /{name} directly in Discord without extra parameters.').replace('{name}', c.name)}
                    </p>
                  )}

                  {params.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-zinc-400">
                        {t('cmd.optionsLabel', 'Options')}
                      </p>
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-white/[0.015]">
                        {params.map((p) => (
                          <div key={p.name} className="px-3 py-2 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{formatParamToken(p)}</span>
                              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                                {p.type} · {p.required ? requiredLabel : optionalLabel}
                              </span>
                            </div>
                            {p.description && (
                              <span className="text-xs text-slate-600 dark:text-zinc-400">{p.description}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(c.groups || []).map((g) => (
                    <div key={`g-${g.name}`} className="space-y-1.5">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          /{c.name} {g.name}
                        </span>
                        {g.description && (
                          <span className="text-[11px] text-slate-500 dark:text-zinc-400">{g.description}</span>
                        )}
                      </div>
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-white/[0.015]">
                        {(g.subs || []).map((s) => {
                          const subCmd = buildUsage(c.name, g.name, s);
                          return (
                            <div key={s.name} className="px-3 py-2.5 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-200 break-all">
                                  {subCmd}
                                </p>
                                {s.description && (
                                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{s.description}</p>
                                )}
                                {renderParamDetails(s.params)}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopy(subCmd)}
                                className="cyber-icon-button flex-shrink-0"
                                title={subCmd}
                                aria-label={`Copy /${c.name} ${g.name} ${s.name}`}
                              >
                                <Copy size={12} aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {(c.subs || []).length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-zinc-400">
                        {t('cmd.subcommandsLabel', 'Subcommands')}
                      </p>
                      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-white/[0.015]">
                        {(c.subs || []).map((s) => {
                          const subCmd = buildUsage(c.name, null, s);
                          return (
                            <div key={s.name} className="px-3 py-2.5 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-200 break-all">
                                  {subCmd}
                                </p>
                                {s.description && (
                                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{s.description}</p>
                                )}
                                {renderParamDetails(s.params)}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopy(subCmd)}
                                className="cyber-icon-button flex-shrink-0"
                                title={subCmd}
                                aria-label={`Copy /${c.name} ${s.name}`}
                              >
                                <Copy size={12} aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="cyber-card py-12 px-4 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('cmd.emptyTitle', 'No matching commands')}</p>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
              {t('cmd.emptySub', 'Try another keyword or clear your active filters to browse all {n} commands.').replace('{n}', String(commands.length))}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="cyber-button mt-4 text-xs"
            >
              {t('cmd.showAllBtn', 'Show all commands')}
            </button>
          </div>
        )}
      </div>

      {publicView && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-slate-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <Radio size={12} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" />
            {t('home.liveNote', 'Live feed and logs stay in the dashboard.')}
          </span>
          <button
            type="button"
            onClick={() => goDashboard('commands')}
            className="text-cyan-700 dark:text-cyan-300 font-medium inline-flex items-center gap-1 hover:underline"
          >
            {t('cmd.manageDashboard', 'Manage server command toggles in the dashboard')}
            <ArrowRight size={12} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  if (!publicView) return content;

  return (
    <div id="commands-top" className="app-dvh overflow-y-auto overscroll-contain">
      <header className="sticky top-0 z-30 glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                goHome();
              }
            }}
            className="flex items-center gap-2.5 min-w-0 flex-shrink-0"
          >
            <img src="/eb_logo.svg" alt="EB BOT" className="w-9 h-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15" />
            <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight whitespace-nowrap shrink-0">EB BOT</span>
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-zinc-300">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  goHome();
                }
              }}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t('nav.home', 'Home')}
            </a>
            <button
              type="button"
              onClick={clearFilters}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t('cmd.allShort', 'All 100 Commands')}
            </button>
            <button
              type="button"
              onClick={() => selectCommandFocus('fun')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              /fun
            </button>
            <button
              type="button"
              onClick={() => selectCommandFocus('ticket')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              /ticket
            </button>
          </nav>

          <div className="flex items-center gap-2 flex-shrink-0">
            <ThemeToggle />
            <LanguageMenu />
            {auth?.loggedIn && <ProfileMenu onNavigate={goDashboard} />}
            <button
              type="button"
              onClick={() => goDashboard('commands')}
              className="cyber-button-solid text-xs px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {t('home.openDashboard', 'Open dashboard')}
              <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        {content}
      </main>

      <footer className="border-t border-slate-200 dark:border-white/[0.07] mt-4">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-zinc-400">
          <span>EB BOT · {t('cmd.allShort', '100 Slash Commands')}</span>
          <div className="flex items-center gap-4">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  goHome();
                }
              }}
              className="min-h-[36px] inline-flex items-center px-2 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            >
              {t('nav.home', 'Home')}
            </a>
            <button
              type="button"
              onClick={() => goDashboard('commands')}
              className="min-h-[36px] inline-flex items-center gap-1 px-2 text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 font-medium"
            >
              {t('home.openDashboard', 'Open dashboard')} <ArrowRight size={12} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
