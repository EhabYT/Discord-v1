import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Crown, LogIn, LogOut, Menu, RefreshCw, Search, UserRound, X } from 'lucide-react';
import clsx from 'clsx';
import { LEVEL_LABELS, LEVEL_COLORS, NAV, GROUP_ORDER, SHORTCUT_BY_ID, isNavItemVisible, visibleNavNodes } from '../nav.js';
import { readRecentPages } from '../lib/clipboard.js';
import { useI18n } from '../i18n.jsx';
import { SEARCH_SHORTCUT } from '../lib/shortcuts.js';

function readCollapsedGroups() {
  try {
    const raw = JSON.parse(localStorage.getItem('eb.navCollapsed') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

export default function Sidebar({
  page, setPage, guilds, guildsLoading = false, guildsError = '', onRetryGuilds,
  selectedGuild, setSelectedGuild, me, account,
  permLevel = 0, auth = {}, developerAccess = {}, mobileOpen, setMobileOpen, collapsed, onToggleCollapsed,
  guildPickerOpen, onGuildPickerOpenChange,
}) {
  const { t } = useI18n();
  const [localGuildOpen, setLocalGuildOpen] = useState(false);
  const guildOpen = guildPickerOpen ?? localGuildOpen;
  const setGuildOpen = onGuildPickerOpenChange || setLocalGuildOpen;
  const guildOpenRef = useRef(guildOpen);
  guildOpenRef.current = guildOpen;
  const [guildQuery, setGuildQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState(readCollapsedGroups);
  const [recents, setRecents] = useState([]);
  const guildPopRef = useRef(null);
  const guildTriggerRef = useRef(null);
  const guildSearchRef = useRef(null);
  const navRef = useRef(null);
  const mobilePanelRef = useRef(null);
  const mobileTriggerRef = useRef(null);
  const canSeeDeveloper = developerAccess.baseRole !== 'NONE'
    || developerAccess.role !== 'NONE'
    || developerAccess.canUnlock === true;
  // The Music desk is developer-only: unlike the Developer Area above,
  // SUPPORT identities are excluded here to mirror the backend gate.
  const canSeeMusicDesk = ['DEVELOPER', 'SUPER_ADMIN'].includes(developerAccess.baseRole)
    || ['DEVELOPER', 'SUPER_ADMIN'].includes(developerAccess.role);

  const visibility = useMemo(
    () => ({ permLevel, canSeeDeveloper, canSeeMusicDesk }),
    [permLevel, canSeeDeveloper, canSeeMusicDesk]
  );

  // Treat the mobile navigation as a real modal drawer: keep keyboard focus
  // inside it, prevent the page behind it from scrolling, and return focus to
  // the menu trigger when it closes.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const panel = mobilePanelRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusable = () => Array.from(panel?.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) || []).filter((el) => el.getClientRects().length > 0);
    const first = getFocusable()[0];
    (first || panel)?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (guildOpenRef.current) {
          event.stopPropagation();
          setGuildOpen(false);
          setGuildQuery('');
          requestAnimationFrame(() => guildTriggerRef.current?.focus());
          return;
        }
        setMobileOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        panel?.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || !panel?.contains(document.activeElement))) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && (document.activeElement === lastItem || !panel?.contains(document.activeElement))) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body) previousFocus.focus();
      else if (mobileTriggerRef.current?.getClientRects().length) mobileTriggerRef.current.focus();
    };
  }, [mobileOpen, setMobileOpen]);

  const filteredGuilds = useMemo(() => {
    const q = guildQuery.trim().toLowerCase();
    if (!q) return guilds;
    return guilds.filter((g) => (g.name || '').toLowerCase().includes(q) || String(g.id || '').includes(q));
  }, [guilds, guildQuery]);

  useEffect(() => {
    try { localStorage.setItem('eb.navCollapsed', JSON.stringify(collapsedGroups)); } catch { /* ignore */ }
  }, [collapsedGroups]);

  // Refresh recents whenever the active page changes (palette writes eb.recent).
  useEffect(() => {
    try { setRecents(readRecentPages().slice(0, 4)); } catch { setRecents([]); }
  }, [page, mobileOpen]);

  // Keep the active page visible: when navigation lands inside a collapsed
  // group (palette, dock, shortcuts), expand that group again. User-collapsed
  // groups without the active page are never touched.
  useEffect(() => {
    setCollapsedGroups((prev) => {
      if (prev.length === 0) return prev;
      const activeGroups = new Set();
      NAV.forEach((entry) => {
        if (entry.id === page && entry.group) {
          const section = [...NAV].slice(0, NAV.indexOf(entry)).reverse().find((n) => n.section);
          if (section) activeGroups.add(`${section.section}:${entry.group}`);
        }
      });
      if (activeGroups.size === 0) return prev;
      const next = prev.filter((g) => !activeGroups.has(g));
      return next.length === prev.length ? prev : next;
    });
  }, [page]);

  // Restore the nav scroll position across remounts (mobile drawer, collapse).
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    let saved = 0;
    try { saved = Number(sessionStorage.getItem('eb.navScroll') || 0); } catch { /* ignore */ }
    if (saved > 0) el.scrollTop = saved;
    const onScroll = () => {
      try { sessionStorage.setItem('eb.navScroll', String(el.scrollTop)); } catch { /* ignore */ }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [mobileOpen, collapsed]);

  // Autofocus the picker search for keyboard/mouse users, but not touch users
  // (where opening the keyboard would obscure the server list).
  useEffect(() => {
    if (!guildOpen || !window.matchMedia?.('(pointer: fine)').matches) return undefined;
    const frame = requestAnimationFrame(() => guildSearchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [guildOpen]);

  // Close the guild popover on Escape / outside click.
  useEffect(() => {
    if (!guildOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setGuildOpen(false);
        setGuildQuery('');
        requestAnimationFrame(() => guildTriggerRef.current?.focus());
      }
    };
    const onPointer = (e) => {
      if (guildPopRef.current && !guildPopRef.current.contains(e.target)) {
        setGuildOpen(false);
        setGuildQuery('');
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [guildOpen]);

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => (prev.includes(key) ? prev.filter((g) => g !== key) : [...prev, key]));
  };

  const go = (id) => {
    setPage(id);
    setMobileOpen(false);
    setGuildOpen(false);
  };

  // Keep these as render helpers, not nested component types: Sidebar updates
  // while typing/searching, and remounting the tree would lose focus and scroll.
  const renderGuildButton = (compact, context) => {
    const pickerId = `guild-picker-${context}-${compact ? 'compact' : 'full'}`;
    const isActiveContext = context === (mobileOpen ? 'mobile' : 'desktop');
    return (
      <div className="relative" ref={isActiveContext ? guildPopRef : undefined}>
        <button
          ref={isActiveContext ? guildTriggerRef : undefined}
          onClick={() => setGuildOpen(!guildOpen)}
          type="button"
          title={selectedGuild?.name || t('side.selectServer', 'Select server')}
          aria-expanded={guildOpen}
          aria-haspopup="dialog"
          aria-controls={pickerId}
          className={clsx(
            'w-full flex items-center rounded-2xl border transition-all duration-200',
            'bg-gradient-to-b from-slate-900/[0.03] to-slate-900/[0.01] dark:from-white/[0.06] dark:to-white/[0.02] border-slate-200 dark:border-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-300/30 hover:shadow-[0_0_24px_rgba(34,211,238,0.1)]',
            compact ? 'justify-center p-2' : 'gap-2.5 px-3 py-2.5'
          )}
        >
          {selectedGuild?.icon
            ? <img src={selectedGuild.icon} alt="" className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-white/15" />
            : <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-400/25 to-indigo-400/25 border border-cyan-500/25 dark:border-cyan-300/20 flex items-center justify-center text-xs text-cyan-700 dark:text-cyan-200 font-bold">
                {selectedGuild?.name?.[0] || '?'}
              </div>
          }
          {!compact && (
            <>
              <span className="min-w-0 flex-1 text-start">
                <span className="block text-xs text-slate-900 dark:text-zinc-100 truncate font-semibold leading-tight">
                  {selectedGuild?.name || t('side.selectServer', 'Select server')}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                  {guildsLoading
                    ? t('side.loadingServers', 'Loading servers…')
                    : guildsError
                      ? t('side.serversFailed', 'Couldn’t load servers')
                      : guilds.length > 0
                        ? `${guilds.length} ${guilds.length === 1 ? t('side.server', 'server') : t('side.servers', 'servers')}`
                        : t('side.noServers', 'No servers yet')}
                </span>
              </span>
              <ChevronDown size={14} className={clsx('text-slate-500 dark:text-zinc-400 transition-transform duration-200 flex-shrink-0', guildOpen && 'rotate-180')} />
            </>
          )}
        </button>
        {guildOpen && (
          <div
            id={pickerId}
            role="dialog"
            aria-modal="false"
            aria-label={t('side.selectServer', 'Select server')}
            className={clsx(
              'glass-popover overflow-hidden z-50 animate-palette-in',
              compact ? 'absolute start-16 top-0 w-72' : 'absolute inset-x-0 top-full mt-2 z-50'
            )}
          >
            <div className="p-2 border-b border-slate-200 dark:border-white/[0.06]">
              <div className="relative">
                <Search size={12} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                <input
                  ref={isActiveContext ? guildSearchRef : undefined}
                  value={guildQuery}
                  onChange={(e) => setGuildQuery(e.target.value)}
                  placeholder={t('side.findServer', 'Find a server… (name or id)')}
                  aria-label={t('side.findServer', 'Find a server… (name or id)')}
                  className="cyber-input ps-7 py-2 min-h-[40px] text-xs"
                />
              </div>
            </div>
            <div
              className="max-h-64 overflow-y-auto p-1"
              role="group"
              aria-label={t('side.selectServer', 'Available servers')}
            >
              {guildsLoading ? (
                <div className="space-y-1 p-1" aria-label={t('side.loadingServers', 'Loading servers…')} role="status">
                  {[0, 1, 2].map((n) => (
                    <div key={n} className="flex items-center gap-2.5 px-2.5 py-2.5">
                      <div className="skeleton h-6 w-6 !rounded-full flex-shrink-0" aria-hidden="true" />
                      <div className="space-y-1.5 flex-1">
                        <div className="skeleton h-3 w-2/3" aria-hidden="true" />
                        <div className="skeleton h-2 w-1/3" aria-hidden="true" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : guildsError ? (
                <div className="px-3 py-4 text-center" role="alert">
                  <p className="text-xs text-red-600 dark:text-red-300 leading-relaxed">{guildsError}</p>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-500 mt-1 leading-relaxed">
                    {t('side.serversFailedHint', 'The bot may be starting, or the connection dropped.')}
                  </p>
                  <button
                    onClick={() => onRetryGuilds?.()}
                    className="cyber-button-solid inline-flex items-center gap-1.5 mt-3 text-xs px-3 py-1.5"
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    {t('common.retry', 'Retry')}
                  </button>
                </div>
              ) : filteredGuilds.length === 0 ? (
                guilds.length === 0 && !auth?.loggedIn ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                      {auth?.oauthEnabled
                        ? t('shell.loginToSee', 'Sign in with Discord to see the servers you can manage.')
                        : t('side.oauthUnavailable', 'Discord login is unavailable — the backend has OAuth or its database unconfigured.')}
                    </p>
                    {auth?.oauthEnabled && (
                      <a href="/api/auth/discord" className="cyber-button-solid inline-flex items-center gap-1.5 mt-3 text-xs px-3 py-1.5">
                        <LogIn size={12} />
                        {t('common.loginDiscord', 'Login with Discord')}
                      </a>
                    )}
                  </div>
                ) : auth?.loggedIn && !auth?.discordLinked ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-xs text-slate-800 dark:text-zinc-300 font-medium">
                      {t('side.linkDiscordTitle', 'Link Discord to manage servers')}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-500 mt-1 leading-relaxed">
                      {t('side.linkDiscordHint', 'Your EB account is signed in, but server administration needs a linked Discord identity.')}
                    </p>
                    <a href="/api/auth/discord" className="cyber-button-solid inline-flex items-center gap-1.5 mt-3 text-xs px-3 py-1.5">
                      <LogIn size={12} aria-hidden="true" />
                      {t('common.loginDiscord', 'Login with Discord')}
                    </a>
                  </div>
                ) : guilds.length === 0 ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-xs text-slate-800 dark:text-zinc-300 font-medium">
                      {t('side.noSharedServers', 'No shared servers found')}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-500 mt-1 leading-relaxed">
                      {t('side.noSharedHint', 'Invite the bot to a server you manage, then try again.')}
                    </p>
                    <button
                      onClick={() => onRetryGuilds?.()}
                      className="cyber-button inline-flex items-center gap-1.5 mt-3 text-xs px-3 py-1.5"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      {t('common.retry', 'Retry')}
                    </button>
                  </div>
                ) : (
                  <p className="px-3 py-4 text-xs text-slate-600 dark:text-zinc-400 text-center">{t('side.noMatch', 'No servers match')} “{guildQuery}”</p>
                )
              ) : filteredGuilds.map((g) => {
                const selected = selectedGuild?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => { setSelectedGuild(g); setGuildOpen(false); setGuildQuery(''); setMobileOpen(false); }}
                    className={clsx(
                      'w-full flex items-center gap-2.5 px-2.5 py-2.5 min-h-[44px] text-xs rounded-xl transition-all text-start border border-transparent',
                      selected
                        ? 'text-cyan-700 dark:text-cyan-200 bg-cyan-500/10 dark:bg-cyan-400/[0.09] border-cyan-500/30 dark:border-cyan-300/20'
                        : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:border-slate-200 dark:hover:border-white/[0.06]'
                    )}
                  >
                    {g.icon
                      ? <img src={g.icon} alt="" className="w-6 h-6 rounded-full ring-1 ring-slate-200 dark:ring-white/10" />
                      : <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400/25 to-indigo-400/25 border border-slate-200 dark:border-white/10 flex items-center justify-center text-[10px] text-cyan-700 dark:text-cyan-200 font-bold">{(g.name || '?')[0]}</div>
                    }
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{g.name}</span>
                      <span className="block text-[10px] text-slate-500 dark:text-zinc-400 tabular-nums truncate">{g.id}{g.memberCount ? ` · ${Number(g.memberCount).toLocaleString()} ${t('ov.members', 'members')}` : ''}</span>
                    </span>
                    {selected && <Check size={13} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderNavItem = ({ id, icon: Icon, label, compact }) => {
    const isActive = page === id;
    const shortcut = SHORTCUT_BY_ID[id];
    return (
      <button
        key={id}
        title={t(`nav.${id}`, label)}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => go(id)}
        className={clsx(
          'w-full group',
          isActive ? 'sidebar-item-active' : 'sidebar-item',
          compact && 'justify-center px-0'
        )}
      >
        <Icon size={15} className={clsx('flex-shrink-0', isActive ? 'text-cyan-700 dark:text-cyan-200' : 'text-slate-500 dark:text-zinc-400 group-hover:text-slate-900 dark:group-hover:text-zinc-100 transition-colors')} aria-hidden="true" />
        {!compact && <span className="truncate flex-1 text-start">{t(`nav.${id}`, label)}</span>}
        {!compact && shortcut && (
          <kbd className="kbd hidden xl:inline-flex opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">{shortcut}</kbd>
        )}
      </button>
    );
  };

  const renderContent = (compact, context) => {
    const nodes = visibleNavNodes({ compact, ...visibility });
    const isActiveContext = context === (mobileOpen ? 'mobile' : 'desktop');

    if (compact) {
      return (
        <div className="flex flex-col h-full">
          <div className="px-2 py-3.5 border-b border-slate-200 dark:border-white/[0.07]">
            <div className="flex items-center justify-center">
              <button type="button" onClick={() => go('home')} className="flex-shrink-0 rounded-xl" title={t('side.homepage', 'Homepage')}>
                <img src="/eb_logo.svg" alt="EB BOT" className="w-9 h-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15" />
              </button>
            </div>
          </div>

          <div className="px-2 py-3 border-b border-slate-200 dark:border-white/[0.07]">
            {renderGuildButton(true, context)}
          </div>

          <nav ref={isActiveContext ? navRef : undefined} aria-label={t('side.nav', 'Dashboard navigation')} className="flex-1 py-3 space-y-0.5 overflow-y-auto px-2">
            {nodes.map((node) => {
              if (node.type === 'divider') return <div key={node.key} className="my-2 mx-2 h-px bg-slate-200 dark:bg-white/[0.08]" />;
              if (node.type !== 'page') return null;
              const { id, icon, label, hint } = node.item;
              return renderNavItem({ id, icon, label, hint, compact: true });
            })}
          </nav>

          <div className="px-2 py-3 border-t border-slate-200 dark:border-white/[0.07] space-y-1.5">
            {(me || account || auth?.loggedIn) && (
              <button
                type="button"
                onClick={() => go('profile')}
                aria-label={t('nav.profile', 'Profile')}
                aria-current={page === 'profile' ? 'page' : undefined}
                title={`${me?.username || account?.displayName || t('nav.profile', 'Profile')} — ${t('nav.profile', 'Profile')}`}
                className={clsx(
                  'w-full flex justify-center p-1.5 rounded-xl border transition-colors',
                  page === 'profile'
                    ? 'bg-cyan-500/15 dark:bg-cyan-400/15 border-cyan-500/35 dark:border-cyan-300/30'
                    : 'bg-slate-900/[0.03] dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.06] hover:border-cyan-500/35 dark:hover:border-cyan-300/30'
                )}
              >
                {(me?.avatar || me?.avatar_url || account?.avatarUrl)
                  ? <img src={me?.avatar || me?.avatar_url || account?.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover ring-1 ring-cyan-500/40 dark:ring-cyan-300/40" />
                  : <div className="w-8 h-8 rounded-full bg-cyan-500/15 dark:bg-cyan-400/15 flex items-center justify-center text-xs text-cyan-700 dark:text-cyan-300 font-bold">{(me?.username || account?.displayName || account?.username || 'A')[0]?.toUpperCase()}</div>
                }
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="hidden md:flex w-full min-h-[36px] items-center justify-center py-1.5 rounded-lg text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] transition-all"
              title={t('side.expand', 'Expand sidebar')}
              aria-label={t('side.expand', 'Expand sidebar')}
            >
              <ChevronRight size={15} className="rtl:rotate-180" />
            </button>
          </div>
        </div>
      );
    }

    // Full mode: section → collapsible group → pages, with recents on top.
    const sections = [];
    let current = null;
    NAV.forEach((entry) => {
      if (entry.section) {
        if (!isNavItemVisible(entry, visibility)) { current = null; return; }
        current = { meta: entry, groups: [] };
        sections.push(current);
        return;
      }
      if (!current) return;
      if (!isNavItemVisible(entry, visibility)) return;
      let g = current.groups.find((x) => x.name === (entry.group || 'Other'));
      if (!g) { g = { name: entry.group || 'Other', items: [] }; current.groups.push(g); }
      g.items.push(entry);
    });
    // Order groups by GROUP_ORDER for a stable IA.
    const order = new Map(GROUP_ORDER.map((g, i) => [g, i]));
    sections.forEach((s) => s.groups.sort((a, b) => (order.get(a.name) ?? 99) - (order.get(b.name) ?? 99)));

    const recentItems = recents
      .map((id) => NAV.find((n) => n.id === id))
      .filter((n) => n && isNavItemVisible(n, visibility));

    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/[0.07]">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go('home')} className="flex-shrink-0 rounded-xl" title={t('side.homepage', 'Homepage')}>
              <img src="/eb_logo.svg" alt="EB BOT" className="w-9 h-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-none tracking-tight">EB Bot</p>
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 tracking-[0.14em] uppercase mt-1">Dashboard V2</p>
            </div>
          </div>
        </div>

        <div className="px-3 py-3 border-b border-slate-200 dark:border-white/[0.07]">
          {renderGuildButton(false, context)}
        </div>

        <nav ref={isActiveContext ? navRef : undefined} aria-label={t('side.nav', 'Dashboard navigation')} className="flex-1 py-2 overflow-y-auto px-3 space-y-1">
          {recentItems.length > 0 && (
            <div className="mb-1 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-900/[0.025] dark:bg-white/[0.02] p-1.5">
              <p className="flex items-center gap-1.5 px-2 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-zinc-400">
                <Clock3 size={10} /> {t('common.recent', 'Recent')}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {recentItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = page === item.id;
                  return (
                    <button
                      key={`recent-${item.id}`}
                      onClick={() => go(item.id)}
                      title={item.hint || item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={clsx(
                        'flex items-center gap-1.5 px-2 py-1.5 min-h-[34px] rounded-lg text-[11px] font-medium border transition-all truncate',
                        isActive
                          ? 'bg-cyan-500/10 dark:bg-cyan-400/10 border-cyan-500/30 dark:border-cyan-300/25 text-cyan-800 dark:text-cyan-100'
                          : 'border-transparent text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:border-slate-200 dark:hover:border-white/[0.06]'
                      )}
                    >
                      <Icon size={12} className="flex-shrink-0" />
                      <span className="truncate">{t(`nav.${item.id}`, item.label)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sections.map((section, si) => (
            <div key={`section-${si}`}>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] px-3 pt-3 pb-1 flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
                {section.meta.minLevel && <Crown size={9} className="text-amber-500" />}
                {t(`section.${section.meta.section}`, section.meta.section)}
                <span className="ms-auto text-[10px] font-semibold tabular-nums text-slate-500 dark:text-zinc-500">
                  {section.groups.reduce((n, g) => n + g.items.length, 0)}
                </span>
              </p>
              {section.groups.map((group) => {
                const key = `${section.meta.section}:${group.name}`;
                const isCollapsed = collapsedGroups.includes(key);
                const hasActive = group.items.some((i) => i.id === page);
                return (
                  <div key={key} className={clsx('rounded-xl', hasActive && 'bg-slate-900/[0.025] dark:bg-white/[0.015]')}>
                    <button
                      onClick={() => toggleGroup(key)}
                      aria-expanded={!isCollapsed}
                      className="nav-group-toggle min-h-[34px]"
                    >
                      <ChevronDown size={11} className={clsx('transition-transform duration-200 text-slate-500 dark:text-zinc-400 flex-shrink-0', isCollapsed && '-rotate-90')} />
                      <span className="flex-1 text-start truncate">{t(`group.${group.name}`, group.name)}</span>
                      <span className={clsx(
                        'text-[10px] font-semibold tabular-nums',
                        hasActive ? 'text-cyan-700 dark:text-cyan-300' : 'text-slate-500 dark:text-zinc-500'
                      )}>
                        {group.items.length}
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div className="space-y-0.5 pb-1 animate-fade-in">
                        {group.items.map((item) => renderNavItem({
                          id: item.id,
                          icon: item.icon,
                          label: item.label,
                          hint: item.hint,
                          compact: false,
                        }))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="px-3 py-3 border-t border-slate-200 dark:border-white/[0.07] space-y-2 bg-slate-50/90 dark:bg-[#070B11]/80">
          {(me || account || auth?.loggedIn) && (
            <>
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06]">
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 uppercase tracking-[0.12em] font-semibold">{t('common.access', 'Access')}</span>
                <span className={`text-[11px] font-bold ${LEVEL_COLORS[Math.min(permLevel, 3)]}`}>
                  {LEVEL_LABELS[Math.min(permLevel, 3)] || 'Admin'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => go('profile')}
                aria-current={page === 'profile' ? 'page' : undefined}
                className={clsx(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors text-start group',
                  page === 'profile'
                    ? 'bg-cyan-500/10 dark:bg-cyan-400/10 border-cyan-500/30 dark:border-cyan-300/25'
                    : 'bg-slate-900/[0.03] dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.06] hover:border-cyan-500/35 dark:hover:border-cyan-300/25'
                )}
              >
                {(me?.avatar || me?.avatar_url || account?.avatarUrl)
                  ? <img src={me?.avatar || me?.avatar_url || account?.avatarUrl} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover ring-1 ring-cyan-500/35 dark:ring-cyan-300/30 flex-shrink-0" />
                  : <div className="w-8 h-8 rounded-full bg-cyan-500/15 dark:bg-cyan-400/15 border border-slate-200 dark:border-white/10 flex items-center justify-center text-xs text-cyan-700 dark:text-cyan-200 font-bold flex-shrink-0">
                      {(me?.username || account?.displayName || account?.username || 'A')[0]?.toUpperCase()}
                    </div>
                }
                <div className="flex-1 min-w-0 text-start">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{me?.username || account?.displayName || account?.username}</p>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{me?.tag || (account?.username ? `@${account.username}` : t('side.defaultRole', 'Bot Admin'))}</p>
                </div>
                <ChevronRight size={13} className="text-slate-400 dark:text-zinc-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-200 rtl:rotate-180 flex-shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => go('profile')}
                aria-current={page === 'profile' ? 'page' : undefined}
                className={clsx(
                  'w-full min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-all',
                  page === 'profile'
                    ? 'text-cyan-800 dark:text-cyan-100 bg-cyan-500/12 dark:bg-cyan-400/12 border-cyan-500/30 dark:border-cyan-300/25 font-semibold'
                    : 'text-slate-700 dark:text-zinc-300 hover:text-cyan-700 dark:hover:text-cyan-200 hover:bg-cyan-500/10 dark:hover:bg-cyan-400/10 border-transparent hover:border-cyan-500/25 dark:hover:border-cyan-300/20'
                )}
              >
                <UserRound size={13} aria-hidden="true" /> {t('nav.profile', 'Profile')}
              </button>
              {me?.loggedIn || auth?.loggedIn ? (
                <button
                  type="button"
                  onClick={async () => { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); window.location.reload(); }}
                  className="w-full min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-slate-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 border border-transparent hover:border-red-400/25 transition-all"
                >
                  <LogOut size={13} aria-hidden="true" /> {t('common.signOut', 'Sign out')}
                </button>
              ) : auth.oauthEnabled ? (
                <a
                  href="/api/auth/discord"
                  className="w-full min-h-[38px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-cyan-800 dark:text-cyan-100 bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/30 dark:border-cyan-300/25 hover:bg-cyan-500/25 dark:hover:bg-cyan-400/25 transition-all"
                >
                  <LogIn size={13} aria-hidden="true" /> {t('common.loginDiscord', 'Login with Discord')}
                </a>
              ) : null}
            </>
          )}

          <p className="hidden md:flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400">
            <kbd className="kbd">{SEARCH_SHORTCUT}</kbd> {t('side.or', 'or')} <kbd className="kbd">/</kbd> {t('side.toJump', 'to jump')}
          </p>

          <button
            onClick={onToggleCollapsed}
            className="hidden md:flex w-full min-h-[34px] items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] transition-all"
            title={t('side.collapse', 'Collapse')}
          >
            <ChevronLeft size={14} className="rtl:rotate-180" /> {t('side.collapse', 'Collapse')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <button
        ref={mobileTriggerRef}
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        className={clsx('mobile-menu-button md:hidden fixed top-3 start-3 z-50 w-10 h-10 dock-glass rounded-xl flex items-center justify-center text-cyan-700 dark:text-cyan-200', mobileOpen && 'invisible')}
        aria-label={mobileOpen ? t('side.closeMenu', 'Close menu') : t('side.openMenu', 'Open menu')}
        aria-expanded={mobileOpen}
        aria-controls="mobile-sidebar"
        aria-hidden={mobileOpen || undefined}
        tabIndex={mobileOpen ? -1 : 0}
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      <aside aria-label={t('side.nav', 'Dashboard navigation')} className={clsx(
        'dashboard-sidebar hidden md:flex flex-col app-dvh sticky top-0 flex-shrink-0 border-e border-slate-200 dark:border-white/[0.08] transition-[width] duration-300',
        'bg-slate-50/95 dark:bg-[#070B12]/95 backdrop-blur-xl',
        collapsed ? 'w-[76px]' : 'w-64'
      )}>
        {renderContent(collapsed, 'desktop')}
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-slate-950/50 dark:bg-black/70 backdrop-blur-md animate-fade-in" onClick={() => setMobileOpen(false)} />
          <aside
            ref={mobilePanelRef}
            id="mobile-sidebar"
            role="dialog"
            aria-modal="true"
            aria-label={t('side.nav', 'Dashboard navigation')}
            tabIndex={-1}
            className="mobile-sidebar-panel relative z-10 w-[19rem] max-w-[86vw] h-full flex flex-col animate-slide-in border-e border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0F17]"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('side.closeMenu', 'Close menu')}
              className="absolute top-3 end-3 z-20 w-10 h-10 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.1] flex items-center justify-center"
            >
              <X size={16} aria-hidden="true" />
            </button>
            {renderContent(false, 'mobile')}
          </aside>
        </div>
      )}
    </>
  );
}
