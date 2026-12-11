import React, { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import ApiDebugMenu from './components/ApiDebugMenu.jsx';
import LanguageMenu from './components/LanguageMenu.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import ProfileMenu from './components/ProfileMenu.jsx';
import { ToastProvider } from './components/Toast.jsx';
// Home is the public landing page, not the authenticated shell: loading it
// eagerly pulled ~22 kB of marketing UI plus 25 lucide icons into the initial
// bundle paid by every login. Lazy-load it like every other page.
const Home = lazy(() => import('./pages/Home.jsx'));
const ArchitecturePage = lazy(() => import('./pages/ArchitecturePage.jsx'));

// Load dashboard tools only when they are opened. The previous eager imports
// shipped every admin page in one 617 kB bundle, slowing down login and mobile
// navigation even when a user only needed Overview.
const Overview = lazy(() => import('./pages/Overview.jsx'));
const SystemStatus = lazy(() => import('./pages/SystemStatus.jsx'));
const MusicController = lazy(() => import('./pages/MusicController.jsx'));
const WelcomeAutoResponse = lazy(() => import('./pages/WelcomeAutoResponse.jsx'));
const TicketSystem = lazy(() => import('./pages/TicketSystem.jsx'));
const Progression = lazy(() => import('./pages/Progression.jsx'));
const Logs = lazy(() => import('./pages/Logs.jsx'));
const Security = lazy(() => import('./pages/Security.jsx'));
const Giveaways = lazy(() => import('./pages/Giveaways.jsx'));
const Members = lazy(() => import('./pages/Members.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const ServerSettings = lazy(() => import('./pages/ServerSettings.jsx'));
const BotControls = lazy(() => import('./pages/BotControls.jsx'));
const Permissions = lazy(() => import('./pages/Permissions.jsx'));
const Leaderboard = lazy(() => import('./pages/Leaderboard.jsx'));
const LiveFeed = lazy(() => import('./pages/LiveFeed.jsx'));
const EmbedBuilder = lazy(() => import('./pages/EmbedBuilder.jsx'));
const AutoResponder = lazy(() => import('./pages/AutoResponder.jsx'));
const Commands = lazy(() => import('./pages/Commands.jsx'));
const CommandLogs = lazy(() => import('./pages/CommandLogs.jsx'));
const AuditLogs = lazy(() => import('./pages/AuditLogs.jsx'));
const Developer = lazy(() => import('./pages/Developer.jsx'));
const Verification = lazy(() => import('./pages/Verification.jsx'));
const ReactionRoles = lazy(() => import('./pages/ReactionRoles.jsx'));
const Birthdays = lazy(() => import('./pages/Birthdays.jsx'));
const Suggestions = lazy(() => import('./pages/Suggestions.jsx'));
const Polls = lazy(() => import('./pages/Polls.jsx'));
const TagsPage = lazy(() => import('./pages/Tags.jsx'));
const Confessions = lazy(() => import('./pages/Confessions.jsx'));
const StaffBoard = lazy(() => import('./pages/StaffBoard.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail.jsx'));
const AccountSecurity = lazy(() => import('./pages/AccountSecurity.jsx'));
const AccountSettings = lazy(() => import('./pages/AccountSettings.jsx'));
import api from './api.js';
import { PATH_ROUTES, sanitizeReturn, consumeReturn, rememberReturn } from './lib/returnUrl.js';
import { useAuth } from './auth/AuthContext.jsx';
import { PAGE_TITLES, PAGE_HINTS, DOCK_PAGES, SEARCHABLE_PAGES } from './nav.js';
import { rememberRecentPage } from './lib/clipboard.js';
import { useI18n } from './i18n.jsx';
import { SEARCH_SHORTCUT } from './lib/shortcuts.js';
import { AlertTriangle, CheckCircle2, LoaderCircle, RefreshCw, Search, Server, Terminal, Wifi, WifiOff, X } from 'lucide-react';

const PAGES = {
  overview: Overview,
  system: SystemStatus,
  analytics: Analytics,
  leaderboard: Leaderboard,
  livefeed: LiveFeed,
  members: Members,
  music: MusicController,
  giveaways: Giveaways,
  progression: Progression,
  tickets: TicketSystem,
  reactionroles: ReactionRoles,
  birthdays: Birthdays,
  suggestions: Suggestions,
  polls: Polls,
  tags: TagsPage,
  confessions: Confessions,
  board: StaffBoard,
  welcome: WelcomeAutoResponse,
  verification: Verification,
  logs: Logs,
  auditlogs: AuditLogs,
  commandlogs: CommandLogs,
  security: Security,
  commands: Commands,
  commandsCatalog: Commands,
  architecture: ArchitecturePage,
  settings: ServerSettings,
  botcontrols: BotControls,
  permissions: Permissions,
  embedbuilder: EmbedBuilder,
  autoresponder: AutoResponder,
  developer: Developer,
  // Developer Area leaves from the product diagram. They share the single
  // role-scoped control center and open directly on the matching tab, so the
  // sidebar matches Bot Control / System / Logs / API / Database /
  // Monitoring / Security without duplicating backend routes.
  'dev-logs': Developer,
  'dev-api': Developer,
  'dev-database': Developer,
  'dev-monitoring': Developer,
  'dev-security': Developer,
  'dev-flags': Developer,
  profile: Profile,
  login: Login,
  register: Register,
  forgotPassword: ForgotPassword,
  resetPassword: ResetPassword,
  verifyEmail: VerifyEmail,
  accountSecurity: AccountSecurity,
  accountSettings: AccountSettings,
};

export const PermContext = React.createContext({ level: 0, levelName: 'Viewer' });

// Developer Area leaves from the product diagram. `developer` keeps its
// historic hash for backwards compatibility; the dev-* ids deep-link into the
// same control center on a specific tab. Module scope: the mapping is static
// and must not be rebuilt on every render.
const DEV_TAB_BY_PAGE = {
  developer: 'overview',
  'dev-flags': 'flags',
  'dev-logs': 'logs',
  // API leaf opens the command catalog; the bot-config tab stays one click away.
  'dev-api': 'commands',
  'dev-database': 'db',
  'dev-monitoring': 'performance',
  'dev-security': 'audit',
};

function developerInitialTab(page) {
  // hasOwnProperty (not `in` or startsWith): page comes from the URL hash, so
  // prototype names like "constructor" must never match.
  return Object.prototype.hasOwnProperty.call(DEV_TAB_BY_PAGE, page)
    ? DEV_TAB_BY_PAGE[page]
    : undefined;
}

function isDeveloperAreaPage(page) {
  return page === 'system' || developerInitialTab(page) !== undefined;
}

// Pages that never require authentication. Everything else (including the
// public landing `home` and public `/commands` catalog) is either public by
// design or behind the guard below.
const AUTH_PUBLIC_PAGES = new Set(['commandsCatalog', 'architecture', 'login', 'register', 'forgotPassword', 'resetPassword', 'verifyEmail']);

function getHashPage() {
  if (typeof window === 'undefined') return 'home';
  const pathRoutes = PATH_ROUTES;
  if (pathRoutes[window.location.pathname]) return pathRoutes[window.location.pathname];
  const h = window.location.hash.replace('#', '').trim();
  if (!h || h === 'home') return 'home';
  if (PAGES[h]) return h;
  // Unknown hash: fall back to Overview but normalize the URL so the address
  // bar never disagrees with the visible page (previously #typo silently
  // rendered Overview while the URL kept the invalid hash).
  try {
    const url = new URL(window.location.href);
    url.hash = 'overview';
    window.history.replaceState({}, '', url);
  } catch { window.location.hash = 'overview'; }
  return 'overview';
}

function rememberGuild(id) {
  try { if (id) localStorage.setItem('eb.guild', id); } catch { /* ignore */ }
}
function rememberedGuild() {
  try { return localStorage.getItem('eb.guild'); } catch { return null; }
}
function rememberedCollapsed() {
  try { return localStorage.getItem('eb.sidebar') === '1'; } catch { return false; }
}

function formatUptime(seconds) {
  if (!seconds) return '—';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function PageLoading() {
  const { t } = useI18n();
  return (
    <div className="page-shell" aria-label={t('shell.loadingPage', 'Loading page')} aria-busy="true" role="status">
      <div className="glass-panel p-5 flex items-center gap-4 mb-2">
        <div className="skeleton h-11 w-11 !rounded-xl flex-shrink-0" aria-hidden="true" />
        <div className="space-y-2 flex-1">
          <div className="skeleton h-5 w-52 max-w-full" aria-hidden="true" />
          <div className="skeleton h-3 w-80 max-w-full" aria-hidden="true" />
        </div>
        <div className="skeleton h-8 w-24 hidden sm:block" aria-hidden="true" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="cyber-card p-4 flex items-center gap-3">
            <div className="skeleton h-11 w-11 !rounded-xl flex-shrink-0" aria-hidden="true" />
            <div className="space-y-2 flex-1">
              <div className="skeleton h-3 w-16" aria-hidden="true" />
              <div className="skeleton h-5 w-20" aria-hidden="true" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="cyber-card p-5 space-y-4">
            <div className="skeleton h-10 w-10 !rounded-xl" aria-hidden="true" />
            <div className="skeleton h-4 w-2/3" aria-hidden="true" />
            <div className="skeleton h-3 w-full" aria-hidden="true" />
            <div className="skeleton h-3 w-4/5" aria-hidden="true" />
          </div>
        ))}
      </div>
      <span className="sr-only">{t('shell.loadingPage', 'Loading page')}</span>
    </div>
  );
}

function AuthLoading() {
  const { t } = useI18n();
  return (
    <div className="min-dvh flex items-center justify-center p-6" aria-label={t('shell.loadingPage', 'Loading page')} aria-busy="true" role="status">
      <div className="w-full max-w-sm space-y-4">
        <div className="skeleton h-12 w-12 !rounded-xl mx-auto" aria-hidden="true" />
        <div className="skeleton h-5 w-40 mx-auto" aria-hidden="true" />
        <div className="cyber-card p-6 space-y-3">
          <div className="skeleton h-4 w-24" aria-hidden="true" />
          <div className="skeleton h-10 w-full !rounded-xl" aria-hidden="true" />
          <div className="skeleton h-4 w-24" aria-hidden="true" />
          <div className="skeleton h-10 w-full !rounded-xl" aria-hidden="true" />
          <div className="skeleton h-10 w-full !rounded-xl" aria-hidden="true" />
        </div>
        <span className="sr-only">{t('shell.loadingPage', 'Loading page')}</span>
      </div>
    </div>
  );
}

function OAuthNotice() {
  const { t } = useI18n();
  const [result, setResult] = useState(() => {
    try { return new window.URLSearchParams(window.location.search).get('oauth'); }
    catch { return null; }
  });

  useEffect(() => {
    if (!result) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('oauth');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    const timer = setTimeout(() => setResult(null), result === 'success' ? 4500 : 7000);
    return () => clearTimeout(timer);
  }, [result]);

  if (!result) return null;
  const success = result === 'success';
  const message = success
    ? t('oauth.success', 'Signed in with Discord. Your servers and permissions are ready.')
    : result === 'session'
      ? t('oauth.sessionError', 'The login session could not be saved. Please try again.')
      : t('oauth.codeError', 'Discord did not return a login code. Please start the login again.');
  const Icon = success ? CheckCircle2 : AlertTriangle;

  return (
    <div className="fixed z-[100] top-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-xl animate-slide-up" role={success ? 'status' : 'alert'}>
      <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${
        success
          ? 'border-emerald-500/35 dark:border-emerald-400/30 bg-white/95 dark:bg-emerald-950/90 text-emerald-950 dark:text-emerald-100'
          : 'border-amber-500/35 dark:border-amber-400/30 bg-white/95 dark:bg-amber-950/90 text-amber-950 dark:text-amber-100'
      }`}>
        <Icon size={18} className={`mt-0.5 flex-shrink-0 ${success ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{success ? t('oauth.welcome', 'Welcome back') : t('oauth.attention', 'Login needs attention')}</p>
          <p className="text-xs opacity-80 mt-0.5 leading-relaxed">{message}</p>
        </div>
        <button type="button" onClick={() => setResult(null)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-900/[0.06] dark:hover:bg-white/10 flex-shrink-0" aria-label="Dismiss notification">
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function PageErrorCard({ onOverview }) {
  const { t } = useI18n();
  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <div className="cyber-card max-w-md w-full p-7 text-center animate-slide-up" role="alert">
        <div className="w-12 h-12 mx-auto mb-4 rounded-2xl flex items-center justify-center bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-300">
          <AlertTriangle size={22} aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t('err.title', 'This page could not load')}</h2>
        <p className="text-sm text-slate-600 dark:text-zinc-400 mt-2 leading-relaxed">
          {t('err.text', 'The dashboard may have been updated while it was open. Retry the page or return to Overview.')}
        </p>
        <div className="flex justify-center gap-2 mt-5">
          <button onClick={() => window.location.reload()} className="cyber-button-solid">{t('err.retry', 'Retry')}</button>
          <button onClick={onOverview} className="cyber-button">
            {t('nav.overview', 'Overview')}
          </button>
        </div>
      </div>
    </div>
  );
}

class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Dashboard page failed to render', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <PageErrorCard
        onOverview={() => { this.setState({ error: null }); window.location.hash = 'overview'; }}
      />
    );
  }
}

function MobileDock({ page, onNavigate, onSearch, canSeeMusicDesk }) {
  const { t } = useI18n();
  const dockIds = DOCK_PAGES.filter((id) => {
    const item = SEARCHABLE_PAGES.find((p) => p.id === id);
    if (!item) return false;
    if (item.devOnly && !canSeeMusicDesk) return false;
    return true;
  });
  return (
    <nav
      aria-label={t('shell.quickNav', 'Quick navigation')}
      className="md:hidden fixed bottom-2 inset-x-3 z-40 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="dock-glass rounded-2xl px-1.5 py-1 flex items-stretch justify-between gap-1">
        {dockIds.map((id) => {
          const item = SEARCHABLE_PAGES.find((p) => p.id === id);
          if (!item) return null;
          const Icon = item.icon;
          const active = page === id;
          const label = t(`nav.${id}`, item.label);
          return (
            <button
              type="button"
              key={id}
              onClick={() => onNavigate(id)}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              title={label}
              className={`flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl text-[10px] font-medium transition-colors active:scale-95 ${
                active
                  ? 'text-cyan-700 dark:text-cyan-100 bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/30 dark:border-cyan-300/25'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Icon size={16} className={active ? 'text-cyan-600 dark:text-cyan-200' : undefined} aria-hidden="true" />
              <span className="max-w-full truncate leading-none">{label}</span>
            </button>
          );
        })}
        <button
          onClick={onSearch}
          aria-label={t('common.search', 'Search')}
          className="flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] border border-transparent transition-colors active:scale-95"
        >
          <Search size={16} aria-hidden="true" />
          <span className="max-w-full truncate leading-none">{t('common.search', 'Search')}</span>
        </button>
      </div>
    </nav>
  );
}

function AppShell() {
  const { t } = useI18n();
  const { auth, account, discord, displayUser: me, loading: authLoading, refresh: refreshAuth } = useAuth();
  const [page, setPage] = useState(getHashPage);
  const [guilds, setGuilds] = useState([]);
  // Kept separate from the guild list itself: a failed /api/guilds call
  // (bot initializing → 503, transient network) must not look identical to
  // "no shared servers", or the picker dead-ends with no way to retry.
  const [guildsLoading, setGuildsLoading] = useState(true);
  const [guildsError, setGuildsError] = useState('');
  const [selectedGuild, setSelectedGuild] = useState(null);
  const [guildData, setGuildData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [permLevel, setPermLevel] = useState(0);
  const [permLevelName, setPermLevelName] = useState('Viewer');
  const [developerAccess, setDeveloperAccess] = useState({ role: 'NONE', baseRole: 'NONE', unlocked: false });
  const [health, setHealth] = useState(null);
  const [apiReachable, setApiReachable] = useState(null);
  const [browserOnline, setBrowserOnline] = useState(() => (
    typeof window !== 'undefined' && window.navigator ? window.navigator.onLine : true
  ));
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guildPickerOpen, setGuildPickerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(rememberedCollapsed);

  const navigate = useCallback((p) => {
    if (p === 'commandsCatalog' || p === 'architecture') {
      if (typeof window !== 'undefined') {
        const expectedPath = p === 'commandsCatalog' ? '/commands' : '/architecture';
        if (window.location.pathname !== expectedPath) {
          try {
            window.history.pushState({}, '', expectedPath);
          } catch {
            window.location.assign(expectedPath);
            return;
          }
        }
      }
      setPage(p);
      setMobileOpen(false);
      return;
    }
    if (p === 'home') {
      setPage('home');
      if (typeof window !== 'undefined' && (window.location.pathname !== '/' || window.location.hash || window.location.search)) {
        try {
          window.history.pushState({}, '', '/');
        } catch {
          window.location.assign('/');
        }
      }
      setMobileOpen(false);
      return;
    }
    setPage(p);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      try {
        window.history.replaceState({}, '', `/#${p}`);
      } catch {
        window.location.hash = p;
      }
    } else {
      window.location.hash = p;
    }
    setMobileOpen(false);
    rememberRecentPage(p);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      try { localStorage.setItem('eb.sidebar', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  useEffect(() => {
    const onHash = () => { setPage(getHashPage()); };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  // Reset the content scroll on navigation: the <main> element persists across
  // pages, so without this a long list (Members) leaves the next page
  // (Overview) starting mid-scroll. Instant jump respects reduced-motion.
  useEffect(() => {
    document.getElementById('main')?.scrollTo({ top: 0 });
  }, [page, selectedGuild]);

  useEffect(() => {
    const title = PAGE_TITLES[page] || (page === 'home' ? 'Home' : 'Dashboard');
    const guild = selectedGuild?.name ? ` · ${selectedGuild.name}` : '';
    document.title = `${title}${guild} — EB V2`;
  }, [page, selectedGuild]);

  useEffect(() => {
    const update = () => setBrowserOnline(window.navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = (event) => { if (event.matches) setMobileOpen(false); };
    media.addEventListener('change', closeOnDesktop);
    closeOnDesktop(media);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    const quickIds = ['overview', 'analytics', 'livefeed', 'members', 'tickets', 'music'];
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
      const tag = (e.target?.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDebugOpen(false);
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setPaletteOpen(false);
        setDebugOpen((v) => !v);
        return;
      }
      // Command/Ctrl+1…6 quick-switch between primary desks (palette stays
      // authoritative for permission gating: hidden pages are ignored).
      if ((e.metaKey || e.ctrlKey) && /^[1-6]$/.test(e.key)) {
        const target = quickIds[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          setPaletteOpen(false);
          navigate(target);
        }
        return;
      }
      if (!typing && e.key === '/' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  // Guild list loader, shared by the initial effect and the sidebar Retry
  // button. Never throws: failures land in guildsError so the picker can
  // tell "couldn't load" apart from "no shared servers".
  const loadGuilds = useCallback(async () => {
    if (authLoading) return;
    if (!auth.loggedIn) {
      setGuilds([]);
      setGuildsError('');
      setGuildsLoading(false);
      setSelectedGuild(null);
      return;
    }
    // Credential-only sessions have no Discord user, so every guild route
    // can only 401 — skip the call instead of flashing a bogus load error;
    // the picker prompts to link Discord instead.
    if (!auth.discordLinked) {
      setGuilds([]);
      setGuildsError('');
      setGuildsLoading(false);
      setSelectedGuild(null);
      return;
    }
    setGuildsLoading(true);
    try {
      const g = await api.get('/api/guilds');
      const list = Array.isArray(g) ? g : [];
      setGuilds(list);
      setGuildsError('');
      setSelectedGuild((prev) => {
        // Keep a still-present selection (retry must not yank it away);
        // fall back to remembered/first when it vanished or is unset.
        const remembered = rememberedGuild();
        if (prev && list.some((x) => x.id === prev.id)) return prev;
        return list.find((x) => x.id === remembered) || list[0] || null;
      });
    } catch (e) {
      setGuildsError(e.message || 'Failed to load servers.');
    } finally {
      setGuildsLoading(false);
    }
  }, [authLoading, auth.loggedIn, auth.discordLinked]);

  const refreshDeveloperAccess = useCallback((next) => {
    if (next && typeof next === 'object') {
      setDeveloperAccess(next);
      return Promise.resolve(next);
    }
    return api.get('/api/developer/whoami')
      .then((dev) => {
        const safe = dev || { role: 'NONE', baseRole: 'NONE', unlocked: false };
        setDeveloperAccess(safe);
        return safe;
      })
      .catch(() => {
        const fallback = { role: 'NONE', baseRole: 'NONE', unlocked: false };
        setDeveloperAccess(fallback);
        return fallback;
      });
  }, []);

  useEffect(() => {
    // Wait for the auth state first: logged-out visitors (homepage, login,
    // register) must not fire session-gated calls that can only 401.
    // /api/health and /api/developer/whoami stay public and report local
    // bootstrap / health readiness without 401 noise.
    if (authLoading) return;
    loadGuilds();
    Promise.all([
      api.get('/api/health').catch(() => null),
      api.get('/api/developer/whoami').catch(() => ({ role: 'NONE', baseRole: 'NONE', unlocked: false })),
    ]).then(([h, dev]) => {
      setDeveloperAccess(dev || { role: 'NONE', baseRole: 'NONE', unlocked: false });
      setHealth(h);
      setApiReachable(Boolean(h));
    }).finally(() => setLoading(false));
  }, [authLoading, auth.loggedIn, loadGuilds]);

  useEffect(() => {
    const poll = () => {
      api.get('/api/health')
        .then((nextHealth) => {
          setHealth(nextHealth);
          setApiReachable(true);
        })
        // Preserve the last known status instead of making the whole header
        // flicker offline during one transient failed poll.
        .catch(() => setApiReachable(false));
    };
    const t = setInterval(poll, 15000);
    return () => clearInterval(t);
  }, []);

  const retryHealth = useCallback(() => {
    // Inline retry keeps guild selection, scroll, and form state — a full
    // page reload was overkill for one failed health poll.
    setApiReachable(null);
    api.get('/api/health')
      .then((nextHealth) => {
        setHealth(nextHealth);
        setApiReachable(true);
      })
      .catch(() => setApiReachable(false));
  }, []);

  useEffect(() => {
    if (!selectedGuild) return undefined;
    let current = true;
    rememberGuild(selectedGuild.id);
    setGuildData(null);
    api.get(`/api/guild/${selectedGuild.id}`)
      .then((data) => { if (current) setGuildData(data); })
      .catch(() => {});
    return () => { current = false; };
  }, [selectedGuild]);

  useEffect(() => {
    if (!selectedGuild) return undefined;
    let current = true;
    api.get(`/api/guild/${selectedGuild.id}/permissions/my-level`)
      .then((d) => {
        if (!current) return;
        setPermLevel(d.level ?? 0);
        setPermLevelName(d.levelName ?? 'Viewer');
      })
      .catch(() => {
        if (!current) return;
        setPermLevel(0);
        setPermLevelName('Viewer');
      });
    return () => { current = false; };
  }, [selectedGuild]);

  // Authentication guard: every page except the public landing and the
  // auth pages themselves requires a valid session. Unauthenticated visitors
  // are sent to /login with the requested target preserved, so a successful
  // sign-in returns them where they wanted to go. Runs only after the auth
  // state finished loading, so there is no login flash. In local open mode
  // (DASHBOARD_AUTH=false, mirrored by auth.authRequired) the guard stays off,
  // matching the backend's loopback-only anonymous access.
  useEffect(() => {
    if (loading || authLoading) return;
    if (auth.authRequired === false) return;
    if (page === 'home' || AUTH_PUBLIC_PAGES.has(page)) return;
    if (auth.loggedIn) return;
    if (isDeveloperAreaPage(page) && developerAccess.canUnlock) return;
    const ret = PATH_ROUTES[window.location.pathname]
      ? `${window.location.pathname}${window.location.search}`
      : `#${page}`;
    window.location.replace(`/login?return=${window.encodeURIComponent(ret)}`);
  }, [loading, authLoading, auth, page, developerAccess.canUnlock]);

  // A Discord OAuth round-trip always lands on /#overview, dropping any
  // ?return= the sign-in started with. Login/Register preserve it in
  // sessionStorage; consume it here once the session is valid.
  useEffect(() => {
    if (authLoading || !auth.loggedIn) return;
    const raw = consumeReturn();
    if (!raw) return;
    const target = sanitizeReturn(raw);
    if (!target) return;
    if (target.kind === 'hash') {
      const current = window.location.hash.replace('#', '');
      if (current !== target.target) window.location.replace(`/#${target.target}`);
    } else if (window.location.pathname !== target.target) {
      window.location.replace(target.target);
    }
  }, [authLoading, auth.loggedIn]);

  // Session expiry / multi-tab logout: any API 401 refreshes the auth state,
  // and the guard above redirects protected pages to /login. Guarded against
  // re-entry + cooldown: endpoints that legitimately 401 for valid sessions
  // (unlinked credential accounts hitting Discord-gated routes) would
  // otherwise retrigger refreshes without bound — each refresh re-fires the
  // same 401s, each of which fires this event again.
  const refreshGuard = useRef({ pending: false, last: 0 });
  useEffect(() => {
    const onUnauthorized = () => {
      const g = refreshGuard.current;
      if (g.pending) return;
      if (Date.now() - g.last < 5000) return;
      g.pending = true;
      g.last = Date.now();
      refreshAuth().catch(() => {}).finally(() => { refreshGuard.current.pending = false; });
    };
    window.addEventListener('eb:unauthorized', onUnauthorized);
    return () => window.removeEventListener('eb:unauthorized', onUnauthorized);
  }, [refreshAuth]);

  const accountProtectedPage = ['profile', 'accountSettings', 'accountSecurity'].includes(page);

  const PageComponent = PAGES[page] || Overview;
  const isLive = page === 'livefeed';
  const isHome = page === 'home';
  const isCommandsCatalog = page === 'commandsCatalog';
  const isArchitecturePage = page === 'architecture';
  const isDeveloperPage = isDeveloperAreaPage(page);
  const initialTab = developerInitialTab(page);
  const canSeeSystem = developerAccess.baseRole !== 'NONE'
    || developerAccess.role !== 'NONE'
    || developerAccess.canUnlock === true;
  const systemPageDenied = page === 'system' && !canSeeSystem;
  // The Music desk is developer-only (SUPPORT excluded), mirroring the
  // backend SYSTEM_ROLES.DEVELOPER gate on /api/music/*.
  const canSeeMusicDesk = ['DEVELOPER', 'SUPER_ADMIN'].includes(developerAccess.baseRole)
    || ['DEVELOPER', 'SUPER_ADMIN'].includes(developerAccess.role);
  const musicPageDenied = page === 'music' && !canSeeMusicDesk;
  const botControlsDenied = page === 'botcontrols' && !canSeeMusicDesk;
  const settingsDenied = page === 'settings' && !canSeeMusicDesk;
  const publicUrl = health?.publicUrl || '';

  if (loading || authLoading) {
    return (
      <div className="min-dvh flex items-center justify-center p-6">
        <div className="text-center animate-fade-in">
          <img src="/eb_logo.svg" alt="EB BOT" className="w-14 h-14 mx-auto mb-5 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-white/10" />
          <div className="relative w-9 h-9 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20" />
            <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-500 dark:border-t-cyan-300 animate-spin" />
          </div>
          <p className="text-cyan-700 dark:text-cyan-200 text-sm font-semibold">{t('shell.starting', 'Starting EB Dashboard')}</p>
          <p className="text-slate-600 dark:text-zinc-400 text-xs mt-1">{t('shell.connecting', 'Connecting to the bot…')}</p>
        </div>
      </div>
    );
  }

  if (accountProtectedPage && !account && auth.authRequired !== false && !auth.loggedIn) return <AuthLoading />;

  if (['login', 'register', 'forgotPassword', 'resetPassword', 'verifyEmail'].includes(page)) {
    return (
      <PageErrorBoundary key={page}>
        <Suspense fallback={<AuthLoading />}><PageComponent /></Suspense>
      </PageErrorBoundary>
    );
  }

  return (
    <PermContext.Provider value={{ level: permLevel, levelName: permLevelName }}>
        <OAuthNotice />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-cyan-400 focus:text-black text-sm font-semibold">
          {t('shell.skip', 'Skip to content')}
        </a>
        {isHome ? (
          <Suspense fallback={<AuthLoading />}>
            <Home health={health} auth={auth} onEnter={(id) => navigate(id || 'overview')} />
          </Suspense>
        ) : isCommandsCatalog ? (
          <Suspense fallback={<AuthLoading />}>
            <Commands publicView health={health} auth={auth} onNavigate={navigate} />
          </Suspense>
        ) : isArchitecturePage ? (
          <Suspense fallback={<AuthLoading />}>
            <ArchitecturePage health={health} auth={auth} onNavigate={navigate} />
          </Suspense>
        ) : (
        <div className="app-dvh flex overflow-hidden">
          <Sidebar
            page={page}
            setPage={navigate}
            guilds={guilds}
            guildsLoading={guildsLoading}
            guildsError={guildsError}
            onRetryGuilds={loadGuilds}
            selectedGuild={selectedGuild}
            setSelectedGuild={setSelectedGuild}
            me={me}
            account={account}
            permLevel={permLevel}
            auth={auth}
            developerAccess={developerAccess}
            mobileOpen={mobileOpen}
            setMobileOpen={setMobileOpen}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
            guildPickerOpen={guildPickerOpen}
            onGuildPickerOpenChange={setGuildPickerOpen}
          />
          <div className="flex-1 min-w-0 flex flex-col">
            <header className="relative z-30 min-h-14 md:min-h-16 flex-shrink-0 ps-14 md:ps-6 pe-3 sm:pe-6 py-1.5 md:py-2 glass-header flex items-center justify-between gap-2 sm:gap-3">
              <div className="min-w-0 flex items-center gap-3 flex-1">
                {selectedGuild ? (
                  selectedGuild.icon
                    ? <img src={selectedGuild.icon} alt="" className="w-8 h-8 rounded-xl ring-1 ring-slate-200 dark:ring-white/15 flex-shrink-0 hidden sm:block" />
                    : <div className="w-8 h-8 rounded-xl bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/25 dark:border-cyan-300/20 hidden sm:flex items-center justify-center text-xs text-cyan-700 dark:text-cyan-200 font-bold flex-shrink-0">
                        {selectedGuild.name?.[0] || '?'}
                      </div>
                ) : null}
                <div className="min-w-0 flex-1">
                  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                    <span className="truncate max-w-[140px] sm:max-w-[220px]">{selectedGuild?.name || 'EB Dashboard'}</span>
                    <span className="text-slate-400 dark:text-zinc-600 flex-shrink-0" aria-hidden="true">/</span>
                    <span className="text-slate-700 dark:text-zinc-300 truncate">{t(`nav.${page}`, PAGE_TITLES[page] || 'Dashboard')}</span>
                  </nav>
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white truncate leading-tight tracking-tight">
                    {t(`nav.${page}`, PAGE_TITLES[page] || 'Dashboard')}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="hidden md:flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:border-cyan-500/40 dark:hover:border-cyan-300/35 transition-colors w-52 lg:w-64 group whitespace-nowrap shrink-0"
                  aria-label={t('common.search', 'Search')}
                >
                  <Search size={14} className="text-slate-400 dark:text-zinc-400 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition-colors flex-shrink-0" aria-hidden="true" />
                  <span className="text-xs flex-1 text-start truncate">{t('shell.searchPlaceholder', 'Search pages, members, music…')}</span>
                  <kbd className="kbd flex-shrink-0">{SEARCH_SHORTCUT}</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="md:hidden w-9 h-9 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-300 transition-colors"
                  aria-label={t('common.search', 'Search')}
                >
                  <Search size={15} aria-hidden="true" />
                </button>

                <ThemeToggle />

                <LanguageMenu />

                <button
                  type="button"
                  onClick={() => setDebugOpen(true)}
                  aria-label={t('debug.title', 'API Debug Menu')}
                  title={`${t('debug.title', 'API Debug Menu')} (Alt+Shift+D)`}
                  className="hidden sm:flex w-10 h-10 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-300/35 items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-cyan-700 dark:hover:text-cyan-200 transition-colors flex-shrink-0"
                >
                  <Terminal size={15} aria-hidden="true" />
                </button>

                <span
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] text-xs font-medium whitespace-nowrap shrink-0 tabular-nums"
                  title={health?.uptime ? `Uptime ${formatUptime(health.uptime)} · ${health?.guilds ?? 0} servers` : undefined}
                >
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${health?.botOnline ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-red-500 dark:bg-red-400'}`} aria-hidden="true" />
                  <span className={health?.botOnline ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}>
                    {health?.botOnline ? t('common.online', 'Online') : t('common.offline', 'Offline')}
                  </span>
                  {health?.uptime ? <span className="hidden lg:inline text-slate-500 dark:text-zinc-400 font-normal">· {formatUptime(health.uptime)}</span> : null}
                </span>
                <span
                  role="status"
                  aria-label={health?.botOnline ? t('common.online', 'Online') : t('common.offline', 'Offline')}
                  title={health?.botOnline ? t('common.online', 'Online') : t('common.offline', 'Offline')}
                  className={`sm:hidden inline-flex w-9 h-9 items-center justify-center rounded-xl border ${
                    health?.botOnline
                      ? 'border-emerald-500/30 dark:border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-red-500/30 dark:border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300'
                  }`}
                >
                  {health?.botOnline
                    ? <Wifi size={14} aria-hidden="true" />
                    : <WifiOff size={14} aria-hidden="true" />}
                </span>

                <ProfileMenu onNavigate={navigate} developerAccess={developerAccess} />
              </div>
            </header>

              {health?.maintenance && (
              <div className="px-4 sm:px-6 py-2 text-xs text-fuchsia-800 dark:text-fuchsia-200 bg-fuchsia-500/10 border-b border-fuchsia-500/20">
                {t('shell.maintenance', 'Maintenance mode is on — slash commands are blocked for everyone except the owner.')}
              </div>
            )}
            {guildData?.degraded && (
              <div className="px-4 sm:px-6 py-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-500/10 border-b border-amber-500/20">
                {t('shell.dbDegraded', 'No database connected — everything works, but all data is temporary and lost on restart. Connect DATABASE_URL to persist.')}
              </div>
            )}
            {!browserOnline && (
              <div className="px-4 sm:px-6 py-2 text-xs text-red-800 dark:text-red-200 bg-red-500/10 border-b border-red-500/20 flex items-center justify-between gap-3" role="alert">
                <span>{t('shell.browserOffline', 'You are offline. Changes will not be saved until your connection returns.')}</span>
                <span className="flex-shrink-0 font-semibold">{t('shell.noConnection', 'No connection')}</span>
              </div>
            )}
            {browserOnline && apiReachable === false && (
              <div className="px-4 sm:px-6 py-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3">
                <span>{t('shell.apiUnavailable', 'Dashboard API is unreachable. The service may be restarting.')}</span>
                <button onClick={retryHealth} className="flex-shrink-0 min-h-[32px] px-3 py-1 rounded-lg border border-amber-500/30 dark:border-amber-400/25 hover:bg-amber-400/15 font-semibold">
                  {t('common.retry', 'Retry')}
                </button>
              </div>
            )}
            {apiReachable === true && health !== null && !health.botOnline && (
              <div className="px-4 sm:px-6 py-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-500/10 border-b border-amber-500/20">
                {t('shell.botOffline', 'Bot appears offline. Commands and live data may be delayed until it reconnects.')}
              </div>
            )}

            <main id="main" tabIndex={-1} className={`flex-1 min-w-0 outline-none ${isLive ? 'overflow-hidden' : 'overflow-auto'}`}>
              {auth.oauthEnabled && !auth.loggedIn && auth.redirectUri && !auth.redirectUri.includes('localhost') && (
                <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs text-cyan-800 dark:text-cyan-200">
                  {t('shell.oauthRedirect', 'Add this Redirect URI in the Discord Developer Portal → OAuth2 → Redirects:')}
                  <code className="block mt-1 text-[11px] text-cyan-700 dark:text-cyan-300 break-all">{auth.redirectUri}</code>
                </div>
              )}
              {systemPageDenied || musicPageDenied || botControlsDenied || settingsDenied ? (
                <div className="min-h-full flex items-center justify-center p-8">
                  <div className="cyber-card max-w-sm p-7 text-center">
                    <AlertTriangle size={28} className="mx-auto text-red-600 dark:text-red-300 mb-3" aria-hidden="true" />
                    <p className="text-slate-900 dark:text-white font-semibold">{t('denied.title', 'System access required')}</p>
                    <p className="text-sm text-slate-600 dark:text-zinc-400 mt-2 leading-relaxed">{musicPageDenied
                      ? t('denied.music', 'The Music desk is available only to configured DEVELOPER or SUPER_ADMIN identities.')
                      : botControlsDenied
                        ? t('denied.botcontrols', 'Bot Controls are available only to configured DEVELOPER or SUPER_ADMIN identities.')
                      : settingsDenied
                        ? t('denied.settings', 'Server Settings are available only to configured DEVELOPER or SUPER_ADMIN identities.')
                      : t('denied.developer', 'This backend page is available only to configured SUPPORT, DEVELOPER, or SUPER_ADMIN identities.')}</p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                      {auth.oauthEnabled && !auth.discordLinked && (
                        <a
                          href="/api/auth/discord"
                          onClick={() => rememberReturn(`#${page}`)}
                          className="cyber-button-solid inline-flex items-center justify-center"
                        >
                          {t('common.loginDiscord', 'Login with Discord')}
                        </a>
                      )}
                      {developerAccess.mfaRequired && (
                        <button type="button" onClick={() => navigate('accountSecurity')} className="cyber-button-solid">
                          {t('dev.openSecurity', 'Enable 2FA in Account Security')}
                        </button>
                      )}
                      {developerAccess.canUnlock && !developerAccess.unlocked && (
                        <button type="button" onClick={() => navigate('developer')} className="cyber-button-solid">
                          {t('dev.unlockControlCenter', 'Developer unlock')}
                        </button>
                      )}
                      <button onClick={() => navigate('overview')} className="cyber-button">{t('denied.back', 'Return to dashboard')}</button>
                    </div>
                  </div>
                </div>
              ) : isDeveloperPage ? (
                <div className="h-full animate-fade-in">
                  <PageErrorBoundary key={page}>
                    <Suspense fallback={<PageLoading />}>
                      <PageComponent
                        pageHint={PAGE_HINTS[page]}
                        onNavigate={navigate}
                        developerAccess={developerAccess}
                        auth={auth}
                        onAccessChange={refreshDeveloperAccess}
                        {...(initialTab === undefined ? {} : { initialTab })}
                      />
                    </Suspense>
                  </PageErrorBoundary>
                </div>
              ) : ['profile', 'accountSettings', 'accountSecurity'].includes(page) ? (
                <div className="h-full animate-fade-in">
                  <PageErrorBoundary key={page}>
                    <Suspense fallback={<PageLoading />}>
                      <PageComponent account={account} discord={discord} auth={auth} onNavigate={navigate} />
                    </Suspense>
                  </PageErrorBoundary>
                </div>
              ) : page === 'commands' && !selectedGuild ? (
                <div className="h-full animate-fade-in">
                  <PageErrorBoundary key={page}>
                    <Suspense fallback={<PageLoading />}>
                      <Commands permLevel={permLevel} onNavigate={navigate} />
                    </Suspense>
                  </PageErrorBoundary>
                </div>
              ) : !selectedGuild ? (
                <div className="min-h-full flex items-center justify-center p-4 sm:p-8">
                  <div className="text-center w-full max-w-md cyber-card p-6 sm:p-8 animate-slide-up" role={guildsLoading ? 'status' : undefined}>
                    <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-cyan-500/10 dark:bg-cyan-400/[0.08] border border-cyan-500/25 dark:border-cyan-300/15 flex items-center justify-center">
                      {guildsLoading
                        ? <LoaderCircle size={24} className="text-cyan-600 dark:text-cyan-200 animate-spin" aria-hidden="true" />
                        : <Server size={24} className="text-cyan-600 dark:text-cyan-200" aria-hidden="true" />}
                    </div>
                    <p className="text-slate-900 dark:text-white font-semibold mb-2">
                      {guildsLoading
                        ? t('shell.loadingServers', 'Finding your Discord servers…')
                        : t('shell.noServer', 'No server selected')}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-zinc-400 mb-5 leading-relaxed">
                      {guildsLoading
                        ? t('shell.loadingServersHint', 'This usually takes a few seconds.')
                        : guildsError
                          ? t('side.serversFailedHint', 'The bot may be starting, or the connection dropped.')
                          : auth.oauthEnabled && !auth.loggedIn
                            ? t('shell.loginToSee', 'Log in with Discord to see the servers you can manage.')
                            : auth.loggedIn && !auth.discordLinked
                              ? t('side.linkDiscordHint', 'Your EB account is signed in, but server administration needs a linked Discord identity.')
                              : guilds.length > 0
                                ? t('shell.chooseServerHint', 'Choose a server to open its dashboard and tools.')
                                : t('shell.inviteRefresh', 'Invite the bot to a server you manage, then refresh your server list.')}
                    </p>
                    {auth.oauthEnabled && !auth.loggedIn && (
                      <a href="/api/auth/discord" className="cyber-button-solid inline-flex items-center justify-center min-h-[44px]">{t('common.loginDiscord', 'Login with Discord')}</a>
                    )}
                    {auth.oauthEnabled && auth.loggedIn && !auth.discordLinked && (
                      <a href="/api/auth/discord" className="cyber-button-solid inline-flex items-center justify-center min-h-[44px]">{t('common.loginDiscord', 'Login with Discord')}</a>
                    )}
                    {!guildsLoading && auth.loggedIn && auth.discordLinked && guilds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuildPickerOpen(true);
                          if (window.matchMedia('(max-width: 767px)').matches) setMobileOpen(true);
                        }}
                        className="cyber-button-solid inline-flex items-center justify-center gap-2 min-h-[44px]"
                      >
                        <Server size={15} aria-hidden="true" /> {t('side.selectServer', 'Choose a server')}
                      </button>
                    )}
                    {!guildsLoading && auth.loggedIn && auth.discordLinked && (guildsError || guilds.length === 0) && (
                      <button type="button" onClick={loadGuilds} className="cyber-button inline-flex items-center justify-center gap-2 min-h-[44px]">
                        <RefreshCw size={14} aria-hidden="true" /> {t('common.retry', 'Try again')}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div key={`${page}-${selectedGuild?.id}`} className="h-full animate-fade-in">
                  <PageErrorBoundary key={page}>
                    <Suspense fallback={<PageLoading />}>
                      <PageComponent
                        guild={selectedGuild}
                        guildData={guildData}
                        setGuildData={setGuildData}
                        permLevel={permLevel}
                        developerAccess={developerAccess}
                        onNavigate={navigate}
                        pageHint={PAGE_HINTS[page]}
                        publicUrl={publicUrl}
                      />
                    </Suspense>
                  </PageErrorBoundary>
                </div>
              )}
            </main>
          </div>
        </div>
        )}

        {!isHome && !isCommandsCatalog && !isArchitecturePage && !mobileOpen && !paletteOpen && !debugOpen && (
          <MobileDock page={page} onNavigate={navigate} onSearch={() => setPaletteOpen(true)} canSeeMusicDesk={canSeeMusicDesk} />
        )}

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={navigate}
          onOpenDebug={() => setDebugOpen(true)}
          permLevel={permLevel}
          developerAccess={developerAccess}
          page={page}
          publicUrl={publicUrl}
        />

        <ApiDebugMenu
          open={debugOpen}
          onClose={() => setDebugOpen(false)}
        />
      </PermContext.Provider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  );
}
