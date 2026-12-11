import React from 'react';
import { useI18n } from '../i18n.jsx';
import LanguageMenu from '../components/LanguageMenu.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ProfileMenu from '../components/ProfileMenu.jsx';
import OAuthButtons from '../auth/OAuthButtons.jsx';
import ArchitectureStack from '../components/ArchitectureStack.jsx';
import api from '../api.js';
import {
  AlertTriangle, ArrowRight, BarChart3, ChevronRight, Gift, LayoutDashboard, Music, Shield, Ticket,
  Trophy, Users, Zap, Command, Radio, MessageSquare, SlidersHorizontal, Play, Hash, Lock, Lightbulb,
  Vote, Ghost, Megaphone,
} from 'lucide-react';

const FEATURES = [
  { id: 'members', icon: Shield, title: 'Moderation', text: 'Warnings, notes, timeouts and bans in one staff workspace.' },
  { id: 'music', icon: Music, title: 'Music', text: 'Queue, filters, lyrics, autoplay and voice controls.' },
  { id: 'progression', icon: Trophy, title: 'XP & Levels', text: 'Ranks, role rewards and configurable multipliers.' },
  { id: 'tickets', icon: Ticket, title: 'Tickets', text: 'Support panels, transcripts, claims and inbox.' },
  { id: 'reactionroles', icon: Hash, title: 'Reaction Roles', text: 'Button or emoji self-roles with exclusive groups.' },
  { id: 'birthdays', icon: Gift, title: 'Birthdays', text: 'Dates, announcement channels and celebration roles.' },
  { id: 'suggestions', icon: Lightbulb, title: 'Suggestions', text: 'Community inbox, approval, denial and staff notes.' },
  { id: 'polls', icon: Vote, title: 'Polls', text: 'Publish votes, inspect results and close automatically.' },
  { id: 'tags', icon: Hash, title: 'Tags', text: 'Reusable FAQ snippets managed from the dashboard.' },
  { id: 'confessions', icon: Ghost, title: 'Confessions', text: 'Anonymous channels, cooldowns and optional staff logs.' },
  { id: 'board', icon: Megaphone, title: 'Staff Board', text: 'Announcements, AFK lists and reminders in one place.' },
  { id: 'giveaways', icon: Gift, title: 'Giveaways', text: 'Start, reroll and track winners.' },
  { id: 'analytics', icon: BarChart3, title: 'Analytics', text: '24-hour charts, command usage and live activity.' },
  { id: 'commands', icon: Command, title: 'Commands', text: 'One hundred slash commands across twelve categories.' },
  { id: 'verification', icon: Lock, title: 'Verification', text: 'Member gates, captcha, pending kicks and verify logs.' },
  { id: 'security', icon: Zap, title: 'Automation', text: 'Welcome flows, AutoMod, anti-raid and keyword replies.' },
];

const STEPS = [
  { n: '01', title: 'Invite EB', text: 'Add the bot to your Discord server with slash commands.' },
  { n: '02', title: 'Open the dashboard', text: 'Check status, staff tools, music and tickets.' },
  { n: '03', title: 'Run your community', text: 'Moderate, play, level and support from one place.' },
];

const PACKS = [
  { name: '/fun', items: '8ball · meme · roast · cat · fox · rate' },
  { name: '/games', items: 'trivia · hangman · blackjack · wordle · tictactoe' },
  { name: '/tools', items: 'weather · wiki · crypto · translate · hash' },
  { name: '/ticket', items: 'setup · panel · claim · rename · transcript' },
];

const COMMANDS = ['/ping', '/play', '/warn', '/ticket', '/suggest', '/poll', '/fun', '/games', '/tools', '/help'];

const PREVIEW = [
  { id: 'members', icon: Users, label: 'Members', hint: 'Staff-Desk' },
  { id: 'music', icon: Play, label: 'Music', hint: 'Queue live' },
  { id: 'tickets', icon: Ticket, label: 'Tickets', hint: 'Inbox' },
  { id: 'analytics', icon: BarChart3, label: 'Analytics', hint: '24h' },
  { id: 'welcome', icon: MessageSquare, label: 'Welcome', hint: 'Join cards' },
  { id: 'verification', icon: Lock, label: 'Verify', hint: 'Member gate' },
  { id: 'botcontrols', icon: SlidersHorizontal, label: 'Controls', hint: 'Presence' },
];

function formatUptime(ms) {
  if (!ms) return '—';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function Home({ health, auth, onEnter }) {
  const { t } = useI18n();
  const [v2Status, setV2Status] = React.useState(null);

  React.useEffect(() => {
    let active = true;
    api.get('/api/v2/status')
      .then((data) => { if (active && data) setV2Status(data); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const authError = String(auth?.oauthError || '');
  const databaseUnavailable = authError.includes('Supabase PostgreSQL is unreachable');
  const authErrorTitle = databaseUnavailable
    ? t('home.loginTemporarilyUnavailable', 'Discord login temporarily unavailable')
    : t('home.loginNotConfigured', 'Discord login is not configured');
  const authErrorGuidance = databaseUnavailable
    ? t('home.loginDatabaseHelp', 'Check that the Supabase project is active and Render DATABASE_URL uses its Session Pooler URI.')
    : t('home.loginConfigHelp', 'Update the Render environment and redeploy.');
  const online = !!health?.botOnline;
  const openCommands = (cmdName = '') => {
    const clean = String(cmdName || '').replace(/^\//, '').trim().toLowerCase();
    const targetUrl = clean ? `/commands?cmd=${window.encodeURIComponent(clean)}` : '/commands';
    if (typeof window !== 'undefined' && typeof onEnter === 'function') {
      try {
        window.history.pushState({}, '', targetUrl);
        onEnter('commandsCatalog');
        return;
      } catch {
        /* fall back to full navigation */
      }
    }
    window.location.assign(targetUrl);
  };
  const openArchitecture = (layerId = '') => {
    const cleanLayer = String(layerId || '').trim().toLowerCase();
    const targetUrl = cleanLayer ? `/architecture?layer=${window.encodeURIComponent(cleanLayer)}` : '/architecture';
    if (typeof window !== 'undefined' && typeof onEnter === 'function') {
      try {
        window.history.pushState({}, '', targetUrl);
        onEnter('architecture');
        return;
      } catch {
        /* fall back to full navigation */
      }
    }
    window.location.assign(targetUrl);
  };
  const go = (id) => {
    if (id === 'commands') {
      openCommands('');
      return;
    }
    const target = id || 'overview';
    if (auth?.loggedIn || auth?.authRequired === false) {
      onEnter(target);
      return;
    }
    window.location.assign(`/login?return=${window.encodeURIComponent(`#${target}`)}`);
  };
  const inviteUrl = auth?.clientId
    ? `https://discord.com/oauth2/authorize?client_id=${window.encodeURIComponent(auth.clientId)}&permissions=8&scope=bot%20applications.commands`
    : null;

  return (
    <div id="home-top" className="app-dvh overflow-y-auto overscroll-contain">
      <header className="sticky top-0 z-30 glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#home-top" className="flex items-center gap-2.5 min-w-0 flex-shrink-0">
            <img src="/eb_logo.svg" alt="EB BOT" className="w-9 h-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15" />
            <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight whitespace-nowrap">EB BOT</span>
          </a>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href="/architecture"
              onClick={(e) => {
                e.preventDefault();
                openArchitecture();
              }}
              className="hidden md:inline-flex items-center min-h-[40px] px-3 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              {t('nav.architecture', 'Architecture')}
            </a>
            <a
              href="/commands"
              onClick={(e) => {
                e.preventDefault();
                openCommands('');
              }}
              className="hidden sm:inline-flex items-center min-h-[40px] px-3 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              {t('nav.commands', 'Commands')}
            </a>
            <ThemeToggle />
            <LanguageMenu />
            {auth?.loggedIn ? (
              <ProfileMenu onNavigate={go} />
            ) : (
              <a href="/login" className="hidden sm:inline-flex items-center min-h-[40px] px-3 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
                {t('home.login', 'Log in')}
              </a>
            )}
            {inviteUrl && (
              <a href={inviteUrl} target="_blank" rel="noreferrer" className="hidden md:inline-flex items-center cyber-button text-xs px-3.5 py-2 whitespace-nowrap">
                {t('home.invite', 'Invite')}
              </a>
            )}
            <button type="button" onClick={() => go('overview')} className="cyber-button-solid text-xs px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap">
              {t('home.openDashboard', 'Open dashboard')} <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {auth?.authRequired && auth?.oauthError && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5" role="alert">
          <div className="cyber-warning text-sm">
            <AlertTriangle size={17} className="text-amber-700 dark:text-amber-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-950 dark:text-amber-100">{authErrorTitle}</p>
              <p className="text-xs text-amber-800 dark:text-amber-200/80 mt-0.5">{authError} {authErrorGuidance}</p>
            </div>
          </div>
        </div>
      )}

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-10">
        <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-8 lg:gap-10 items-start">
          <div className="animate-fade-in">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-300 mb-3">
              {t('home.kicker', 'Discord All-in-One')}
            </p>
            <h1 className="text-[clamp(2.25rem,4.5vw,3.75rem)] font-bold text-slate-900 dark:text-white tracking-tight leading-[1.04] mb-5 [text-wrap:balance]">
              {t('home.titleA', 'Your server.')}<br />
              <span className="text-cyan-600 dark:text-cyan-200">{t('home.titleB', 'One desk.')}</span>
            </h1>
            <p className="text-slate-600 dark:text-zinc-300 text-base sm:text-lg max-w-xl leading-relaxed mb-5">
              {t('home.subtitle', 'Moderation, music, XP, tickets and live analytics — everything your staff needs, in one fast dashboard.')}
            </p>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-zinc-400 mb-7" aria-label={t('home.trustLabel', 'Highlights')}>
              <li>{t('home.trustCommands', '100 slash commands')}</li>
              <li aria-hidden="true" className="text-slate-400 dark:text-zinc-700">/</li>
              <li>{t('home.trustLanguages', '6 languages')}</li>
              <li aria-hidden="true" className="text-slate-400 dark:text-zinc-700">/</li>
              <li>{t('home.trustLive', 'Live analytics')}</li>
            </ul>
            <div className="flex flex-wrap items-center gap-3 [&>a]:min-h-[44px] [&>button]:min-h-[44px]">
              <button onClick={() => go('overview')} className="cyber-button-solid px-5 py-2.5 inline-flex items-center gap-2 whitespace-nowrap">
                {t('home.openDashboard', 'Open dashboard')} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
              </button>
              {inviteUrl && (
                <a href={inviteUrl} target="_blank" rel="noreferrer" className="cyber-button px-5 py-2.5 inline-flex items-center whitespace-nowrap">
                  {t('home.invite', 'Invite to Discord')}
                </a>
              )}
            </div>

            {!auth?.loggedIn && (
              <div className="mt-6 max-w-md rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#0B1018]/90 p-4 shadow-sm dark:shadow-none">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-600 dark:text-zinc-400 mb-3">
                  {t('home.newHere', 'New here?')}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <a href="/register" className="cyber-button-solid flex-1 min-w-[140px] min-h-[42px] flex items-center justify-center px-4 py-2">
                    {t('home.signup', 'Sign up')}
                  </a>
                  <a href="/login" className="cyber-button flex-1 min-w-[140px] min-h-[42px] flex items-center justify-center px-4 py-2">
                    {t('home.login', 'Log in')}
                  </a>
                </div>
                <div className="mt-3">
                  <OAuthButtons auth={auth} returnParam="#overview" />
                </div>
              </div>
            )}
          </div>

          {/* Interactive Workspace Desk Preview */}
          <div className="glass-panel p-5 animate-slide-up">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/[0.07]">
              <div className="flex items-center gap-3 min-w-0">
                <img src="/eb_logo.svg" alt="" className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">EB Dashboard V2</p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 truncate">
                    {online ? t('home.botOnline', 'EB online') : t('common.offline', 'Offline')}
                    {health?.uptime ? ` · ${formatUptime(health.uptime * 1000)}` : ''}
                  </p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${online ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>
                <span className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-red-500 dark:bg-red-400'}`} aria-hidden="true" />
                {online ? t('common.online', 'Online') : t('common.offline', 'Offline')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 py-4 border-b border-slate-200 dark:border-white/[0.07]">
              {[
                { label: t('home.statStatus', 'Status'), value: online ? t('common.online', 'Online') : t('common.offline', 'Offline'), sub: health?.uptime ? formatUptime(health.uptime * 1000) : (online ? t('home.statOnlineNow', 'online now') : '—') },
                { label: t('home.statServers', 'Servers'), value: health?.guilds ?? '—', sub: health?.guilds != null ? t('home.statServersSub', 'connected') : t('home.statServersLogin', 'log in for live count') },
                { label: t('home.statCommands', 'Commands'), value: '100', sub: t('home.statCommandsSub', 'slash ready'), onClick: () => openCommands('') },
                { label: t('home.statDashboard', 'Dashboard'), value: 'V2', sub: health?.maintenance ? t('home.statMaintenance', 'maintenance') : t('home.statLive', 'live control') },
              ].map((s, i) => (
                s.onClick ? (
                  <button
                    key={`stat-${i}`}
                    type="button"
                    onClick={s.onClick}
                    className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-white/[0.02] hover:border-cyan-500/40 dark:hover:border-cyan-300/35 px-3.5 py-3 text-start transition-colors"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{s.label}</p>
                    <p className="text-xl font-bold text-cyan-700 dark:text-cyan-300 mt-0.5 tabular-nums tracking-tight">{s.value}</p>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 truncate">{s.sub}</p>
                  </button>
                ) : (
                  <div key={`stat-${i}`} className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-white/[0.02] px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">{s.label}</p>
                    <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums tracking-tight">{s.value}</p>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 truncate">{s.sub}</p>
                  </div>
                )
              ))}
            </div>

            <div className="pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-zinc-400 mb-2.5">
                {t('home.previewTitle', 'Jump directly into the tools.')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {PREVIEW.map(({ id, icon: Icon, label, hint }) => (
                  <button
                    key={id}
                    onClick={() => go(id)}
                    className="flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/80 dark:bg-white/[0.02] hover:bg-slate-100/90 dark:hover:bg-white/[0.05] hover:border-cyan-500/40 dark:hover:border-cyan-300/30 text-start transition-colors group"
                  >
                    <Icon size={15} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate">{t(`nav.${id}`, label)}</span>
                      <span className="block text-[10px] text-slate-600 dark:text-zinc-400 truncate">{t(`home.ph.${id}`, hint)}</span>
                    </span>
                    <ChevronRight size={13} className="text-slate-400 dark:text-zinc-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-200 rtl:rotate-180 flex-shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="mb-5">
          <p className="cyber-label mb-1.5">{t('home.how', 'How it works')}</p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white [text-wrap:balance]">{t('home.howTitle', 'Three steps to get started.')}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {STEPS.map((s) => (
            <div key={s.n} className="glass-panel p-5">
              <p className="text-xs font-mono font-bold text-cyan-700 dark:text-cyan-300 tabular-nums mb-2">{s.n}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t(`step.${s.n}.title`, s.title)}</p>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1.5 leading-relaxed">{t(`step.${s.n}.text`, s.text)}</p>
            </div>
          ))}
        </div>
      </section>

      <ArchitectureStack health={health} snapshot={v2Status} onNavigate={go} onExplore={openArchitecture} />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="mb-5 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="cyber-label mb-1.5">{t('home.toolkit', 'Toolkit')}</p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white [text-wrap:balance]">{t('home.toolkitTitle', 'Everything your staff needs')}</h2>
          </div>
          <button onClick={() => go('overview')} className="text-xs text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 inline-flex items-center gap-1.5 min-h-[36px] px-2 font-medium">
            <LayoutDashboard size={13} aria-hidden="true" /> {t('home.openDashboard', 'Open dashboard')}
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FEATURES.map(({ id, icon: Icon, title, text }) => (
            <button key={id} onClick={() => go(id)} className="cyber-card-hover p-4 text-start group">
              <div className="flex items-center gap-3 mb-2">
                <span className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/25 dark:border-cyan-300/20 flex items-center justify-center text-cyan-700 dark:text-cyan-200 flex-shrink-0">
                  <Icon size={16} aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t(`nav.${id}`, title)}</p>
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{t(`feature.${id}`, text)}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <div className="cyber-card-accent p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Hash size={14} className="text-cyan-700 dark:text-cyan-300" aria-hidden="true" />
                <p className="cyber-label !text-cyan-700 dark:!text-cyan-200">{t('cmd.eyebrow', 'In Discord')}</p>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1.5">{t('home.commandsTitle', '100 slash commands. One bot.')}</h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">{t('home.commandsSub', 'Full commands with extra features in subcommands.')}</p>
            </div>
            <a
              href="/commands"
              onClick={(e) => {
                e.preventDefault();
                openCommands('');
              }}
              className="cyber-button text-xs px-3.5 py-2 inline-flex items-center gap-1.5 self-start whitespace-nowrap shrink-0"
            >
              {t('nav.commands', 'Commands')} <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
            </a>
          </div>
          <div className="flex flex-wrap gap-2 mb-5">
            {COMMANDS.map((c) => {
              const clean = c.replace(/^\//, '');
              return (
                <a
                  key={c}
                  href={`/commands?cmd=${encodeURIComponent(clean)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    openCommands(clean);
                  }}
                  className="font-mono text-xs px-3 py-1.5 rounded-lg bg-slate-900/[0.04] dark:bg-[#080C12] border border-slate-200 dark:border-white/10 text-cyan-800 dark:text-cyan-100 hover:border-cyan-500/45 dark:hover:border-cyan-300/45 hover:bg-cyan-500/[0.08] transition-colors"
                >
                  {c}
                </a>
              );
            })}
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {PACKS.map((p) => {
              const clean = p.name.replace(/^\//, '');
              return (
                <a
                  key={p.name}
                  href={`/commands?cmd=${encodeURIComponent(clean)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    openCommands(clean);
                  }}
                  className="block rounded-xl bg-white/80 dark:bg-[#080C12]/80 border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500/45 dark:hover:border-cyan-300/40 px-3.5 py-3 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-200 group-hover:underline">{p.name}</p>
                    <ChevronRight size={13} className="text-slate-400 dark:text-zinc-500 group-hover:text-cyan-600 dark:group-hover:text-cyan-200 rtl:rotate-180" aria-hidden="true" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{p.items}</p>
                </a>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
              <Radio size={12} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" /> {t('home.liveNote', 'Live feed and logs stay in the dashboard.')}
            </p>
            <a
              href="/commands"
              onClick={(e) => {
                e.preventDefault();
                openCommands('');
              }}
              className="text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              100 · {t('nav.commands', 'Commands')} <ArrowRight size={12} className="rtl:rotate-180" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <div className="glass-panel p-7 sm:p-10 text-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{t('home.ready', 'Ready when you are.')}</h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mb-6 max-w-md mx-auto leading-relaxed">
            {t('home.readyText', 'Run your community from one fast, secure dashboard.')}
          </p>
          <div className="flex flex-wrap justify-center gap-3 [&>a]:min-h-[44px] [&>button]:min-h-[44px]">
            <button onClick={() => go('overview')} className="cyber-button-solid px-5 py-2.5 inline-flex items-center gap-2 whitespace-nowrap">
              {t('home.openDashboard', 'Open dashboard')} <ArrowRight size={16} className="rtl:rotate-180" aria-hidden="true" />
            </button>
            {inviteUrl && (
              <a href={inviteUrl} target="_blank" rel="noreferrer" className="cyber-button px-5 py-2.5 inline-flex items-center whitespace-nowrap">
                {t('home.invite', 'Invite')}
              </a>
            )}
          </div>
          {health?.maintenance && (
            <p className="mt-5 text-xs text-fuchsia-700 dark:text-fuchsia-300 inline-flex items-center gap-1.5">
              <Lock size={12} aria-hidden="true" /> {t('shell.maintenance', 'Maintenance mode is active — slash commands are owner-only.')}
            </p>
          )}
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-zinc-400">
          <span>EB BOT · Dashboard V2</span>
          <div className="flex items-center gap-4">
            <a href="#home-top" className="min-h-[36px] inline-flex items-center px-2 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200">{t('nav.home', 'Home')}</a>
            <a
              href="/architecture"
              onClick={(e) => {
                e.preventDefault();
                openArchitecture();
              }}
              className="min-h-[36px] inline-flex items-center px-2 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            >
              {t('nav.architecture', 'Architecture')}
            </a>
            <a
              href="/commands"
              onClick={(e) => {
                e.preventDefault();
                openCommands('');
              }}
              className="min-h-[36px] inline-flex items-center px-2 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            >
              {t('nav.commands', 'Commands')}
            </a>
            <a
              href="/developer"
              onClick={(e) => {
                e.preventDefault();
                go('developer');
              }}
              className="min-h-[36px] inline-flex items-center px-2 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            >
              {t('dev.title', 'Developer')}
            </a>
            <button onClick={() => go('overview')} className="min-h-[36px] inline-flex items-center gap-1 px-2 text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 font-medium">
              {t('home.openDashboard', 'Open dashboard')} <ArrowRight size={12} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
