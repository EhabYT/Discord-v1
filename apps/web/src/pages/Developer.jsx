import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity, Terminal, Lock, RefreshCw, FileText, Database, Cpu, Radio,
  Shield, Power, KeyRound, Server, LogIn, ShieldAlert, ArrowRight,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import ArchitectureStack from '../components/ArchitectureStack.jsx';
import { useToast } from '../components/Toast.jsx';
import { useI18n } from '../i18n.jsx';
import { rememberReturn } from '../lib/returnUrl.js';
import { clearAuthToken } from '../services/api.js';
import api from '../api.js';

const ROLE_LEVEL = { NONE: 0, SUPPORT: 1, DEVELOPER: 2, SUPER_ADMIN: 3 };

const LOGS = [
  { id: 'general.log', label: 'general' },
  { id: 'error.log', label: 'error' },
  { id: 'developer-audit.log', label: 'developer audit' },
  { id: 'tunnel-watch.log', label: 'tunnel' },
  { id: 'cloudflared.log', label: 'cloudflared' },
  { id: 'dead-hosts.txt', label: 'dead hosts' },
];

function bytes(n) {
  if (!n && n !== 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function Pill({ ok, label }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] ${
      ok ? 'border-emerald-500/30 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' : 'border-red-500/30 dark:border-red-500/25 text-red-700 dark:text-red-300 bg-red-500/10'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-red-500 dark:bg-red-400'}`} />
      {label}
    </span>
  );
}

export default function Developer({ initialTab = 'overview', auth = {}, onNavigate, onAccessChange }) {
  const toast = useToast();
  const { t } = useI18n();
  const [who, setWho] = useState(null);
  const [token, setToken] = useState('');
  const [tab, setTab] = useState(initialTab);
  const [ov, setOv] = useState(null);
  const [logFile, setLogFile] = useState('general.log');
  const [log, setLog] = useState('');
  const [env, setEnv] = useState([]);
  const [cmds, setCmds] = useState(null);
  const [dbInfo, setDbInfo] = useState(null);
  const [guilds, setGuilds] = useState([]);
  const [audit, setAudit] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [botConfig, setBotConfig] = useState(null);
  const [sysStatus, setSysStatus] = useState(null);
  const [flags, setFlags] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [maintenanceDuration, setMaintenanceDuration] = useState('');
  const [busy, setBusy] = useState('');
  // Staged destructive action behind the design-system ConfirmModal instead
  // of the native window.confirm (unstyled, blocks the tab, no context).
  // { kind: 'job', name, action } or { kind: 'deploy' }.
  const [confirmAction, setConfirmAction] = useState(null);
  const systemLevel = ROLE_LEVEL[who?.role] || 0;

  const loadWho = useCallback(async () => {
    const next = await api.get('/api/developer/whoami').catch(() => ({ unlocked: false }));
    setWho(next);
    if (onAccessChange) onAccessChange(next);
    return next;
  }, [onAccessChange]);

  useEffect(() => { loadWho(); }, [loadWho]);

  // Deep links from the Developer Area sidebar (Logs / API / Database /
  // Monitoring / Security) reuse this component with a different initialTab.
  useEffect(() => { setTab(initialTab); }, [initialTab]);

  const unlock = async (e) => {
    e.preventDefault();
    setBusy('unlock');
    try {
      await api.post('/api/developer/unlock', { token: token.trim() });
      setToken('');
      await loadWho();
      toast.success(t('dev.unlockedToast', 'Developer backend unlocked.'));
    } catch (err) {
      toast.error(err.message || t('dev.unlockFailed', 'Unlock failed.'));
    }
    setBusy('');
  };

  const lock = async () => {
    await api.post('/api/developer/lock', {}).catch(() => {});
    setOv(null);
    setSysStatus(null);
    setFlags(null);
    await loadWho();
  };

  const switchAccount = async () => {
    setBusy('switch');
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* ignore */ }
    clearAuthToken();
    window.location.assign('/login?return=%2Fdeveloper');
  };

  const refresh = useCallback(async () => {
    if (!who?.unlocked) return;
    setBusy('load');
    try {
      if (tab === 'overview') {
        const data = await api.get('/api/developer/overview');
        setOv(data);
        setMaintenanceMessage(data.flags?.maintenanceMessage || '');
      }
      if (tab === 'system-status') setSysStatus(await api.get('/api/developer/system-status'));
      if (tab === 'flags') {
        const data = await api.get('/api/developer/flags');
        setFlags(data);
        setMaintenanceMessage(data?.maintenanceMessage || '');
      }
      if (tab === 'logs') {
        const d = await api.get(`/api/developer/logs?file=${encodeURIComponent(logFile)}&lines=180`);
        setLog(d.text || '');
      }
      if (tab === 'env') setEnv((await api.get('/api/developer/env')).vars || []);
      if (tab === 'commands') setCmds(await api.get('/api/developer/commands'));
      if (tab === 'db') setDbInfo(await api.get('/api/developer/db'));
      if (tab === 'guilds') setGuilds((await api.get('/api/developer/guilds')).guilds || []);
      if (tab === 'audit') setAudit((await api.get('/api/developer/audit?limit=150')).events || []);
      if (tab === 'performance') setMetrics(await api.get('/api/developer/metrics'));
      if (tab === 'config') setBotConfig(await api.get('/api/developer/config'));
      if (tab === 'jobs') setJobs((await api.get('/api/developer/jobs')).jobs || []);
    } catch (err) {
      if (String(err.message).includes('Developer')) loadWho();
      else toast.error(err.message || 'Load failed');
    }
    setBusy('');
  }, [who?.unlocked, tab, logFile, toast, loadWho]);

  useEffect(() => { refresh(); }, [refresh]);

  const setFlag = async (key, value) => {
    try {
      const next = await api.post('/api/developer/flags', { [key]: value });
      setOv((p) => (p ? { ...p, flags: next } : p));
      setFlags(next);
      toast.success('Flag saved.');
    } catch (err) { toast.error(err.message); }
  };

  const saveMaintenance = async () => {
    setBusy('maintenance');
    try {
      const duration = Number(maintenanceDuration) || 0;
      const next = await api.post('/api/developer/flags', {
        maintenance: true,
        maintenanceMessage,
        maintenanceUntil: duration ? Date.now() + duration : null,
      });
      setOv((previous) => previous ? { ...previous, flags: next } : previous);
      setFlags(next);
      toast.success('Maintenance policy saved and enforced by the backend.');
    } catch (err) { toast.error(err.message || 'Could not save maintenance policy'); }
    setBusy('');
  };

  const jobAction = async (name, action) => {
    setBusy(`job:${name}`);
    try {
      await api.post(`/api/developer/jobs/${window.encodeURIComponent(name)}/${action}`, {});
      setJobs((await api.get('/api/developer/jobs')).jobs || []);
      toast.success(`Job ${action} completed.`);
    } catch (err) { toast.error(err.message || `Could not ${action} job`); }
    setBusy('');
  };

  const confirmAndRun = () => {
    const staged = confirmAction;
    setConfirmAction(null);
    if (!staged) return;
    if (staged.kind === 'deploy') deploy();
    else jobAction(staged.name, staged.action);
  };

  const JOB_CONFIRM_COPY = {
    run: (name) => ({ title: `Run "${name}" now?`, message: 'Triggers one manual execution alongside the schedule. Safe to repeat.', confirm: 'Run now', danger: false }),
    pause: (name) => ({ title: `Pause "${name}"?`, message: 'Scheduled runs stop until the job is resumed. A running execution finishes first.', confirm: 'Pause job', danger: true }),
    resume: (name) => ({ title: `Resume "${name}"?`, message: 'Scheduled runs continue with the configured interval.', confirm: 'Resume job', danger: false }),
  };

  const deploy = async () => {
    setBusy('deploy');
    try {
      const d = await api.post('/api/developer/deploy-commands', {});
      toast.success(`Commands deployed to ${d.guilds} guild(s).`);
    } catch (err) { toast.error(err.message); }
    setBusy('');
  };

  if (!who) {
    return <div className="page-shell-sm text-slate-600 dark:text-zinc-400 text-sm">{t('dev.checking', 'Checking developer access…')}</div>;
  }

  if (!who.unlocked) {
    const hasDiscord = Boolean(who.loggedIn || auth?.discordLinked);
    const hasAccount = Boolean(who.accountAuthenticated || auth?.accountAuthenticated || auth?.loggedIn);
    const oauthAvailable = Boolean(auth?.oauthEnabled);

    if (who.mfaRequired) {
      return (
        <div className="page-shell-sm animate-fade-in">
          <PageHeader
            icon={ShieldAlert}
            accentColor="purple"
            title={t('dev.loginTitle', 'Developer sign in')}
            subtitle={t('dev.mfaRequiredSub', 'Two-factor authentication is required before unlocking system access.')}
            badge={who.baseRole || 'MFA'}
            badgeColor="amber"
          />
          <div className="glass-panel gradient-border max-w-md p-6 space-y-4">
            <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
              {t('dev.mfaRequiredBody', 'Your Discord identity holds a system role, but SUPPORT and DEVELOPER sessions require authenticator 2FA on your EB account.')}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="/settings/security"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('accountSecurity');
                  }
                }}
                className="cyber-button-solid text-xs inline-flex items-center gap-1.5"
              >
                <Shield size={13} aria-hidden="true" /> {t('dev.openSecurity', 'Enable 2FA in Account Security')}
              </a>
              <button type="button" onClick={loadWho} className="cyber-button text-xs inline-flex items-center gap-1.5">
                <RefreshCw size={13} aria-hidden="true" /> {t('common.refresh', 'Refresh')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!who.canUnlock) {
      return (
        <div className="page-shell-sm animate-fade-in">
          <PageHeader
            icon={Lock}
            accentColor="purple"
            title={t('dev.loginTitle', 'Developer sign in')}
            subtitle={t('dev.loginSub', 'Sign in with an authorized system account to open the Developer Control Center.')}
            badge={hasDiscord ? t('dev.unauthorizedBadge', 'no system role') : t('dev.signInRequiredBadge', 'sign in required')}
            badgeColor="red"
          />
          <div className="glass-panel gradient-border max-w-md p-6 space-y-4 relative overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent pointer-events-none" aria-hidden="true" />
            <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
              {!hasAccount
                ? t('dev.signInPrompt', 'Sign in with Discord (for OWNER_ID, DEVELOPER_IDS, or SUPPORT_IDS) or your EB account to continue.')
                : !hasDiscord
                  ? t('dev.linkDiscordPrompt', 'Your EB account is signed in, but system roles are verified through your linked Discord identity.')
                  : t('dev.noRolePrompt', 'The currently signed-in account does not match OWNER_ID, DEVELOPER_IDS, or SUPPORT_IDS on the backend.')}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {oauthAvailable && !hasDiscord && (
                <a
                  href="/api/auth/discord"
                  onClick={() => rememberReturn('/developer')}
                  className="cyber-button-solid text-xs inline-flex items-center gap-1.5"
                >
                  <LogIn size={13} aria-hidden="true" /> {hasAccount ? t('profile.linkDiscord', 'Link Discord') : t('common.loginDiscord', 'Login with Discord')}
                </a>
              )}
              <button
                type="button"
                onClick={switchAccount}
                disabled={busy === 'switch'}
                className={`${oauthAvailable && !hasDiscord ? 'cyber-button' : 'cyber-button-solid'} text-xs inline-flex items-center gap-1.5`}
              >
                <ArrowRight size={13} aria-hidden="true" /> {hasAccount ? t('dev.switchAccount', 'Switch account') : t('auth.signIn', 'Sign in')}
              </button>
              {onNavigate && (
                <button type="button" onClick={() => onNavigate('overview')} className="cyber-button text-xs">
                  {t('denied.back', 'Return to dashboard')}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="page-shell-sm animate-fade-in">
        <PageHeader
          icon={Lock}
          accentColor="purple"
          title={t('dev.title', 'Developer')}
          subtitle={t('dev.unlockSub', 'Developer-only backend. Authorized developers use the independent DEV_TOKEN as a second factor.')}
          badge={t('dev.lockedBadge', 'locked')}
          badgeColor="red"
        />
        <form onSubmit={unlock} className="glass-panel gradient-border max-w-md p-6 space-y-4 relative overflow-hidden">
          <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-400/50 dark:via-fuchsia-300/50 to-transparent pointer-events-none" aria-hidden="true" />
          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
            {t('dev.unlockDesc', 'This internal panel provides system logs, processes, database diagnostics and command metadata. Secret values are never returned by the backend.')}
          </p>
          {!who.tokenConfigured && (
            <div className="cyber-warning text-xs text-amber-800 dark:text-amber-200" role="alert">
              {t('dev.tokenMissing', 'DEV_TOKEN is not configured on the backend (minimum 32 characters required to unlock).')}
            </div>
          )}
          <div>
            <label className="cyber-label mb-1.5 flex items-center gap-1"><KeyRound size={11} /> DEV_TOKEN</label>
            <input
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t('dev.tokenPlaceholder', 'Independent DEV_TOKEN from local environment')}
              className="cyber-input font-mono text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="submit" disabled={!token.trim() || busy === 'unlock'} className="cyber-button-solid text-xs">
              {busy === 'unlock' ? '…' : t('dev.unlockBtn', 'Unlock')}
            </button>
            {oauthAvailable && !hasDiscord && (
              <a
                href="/api/auth/discord"
                onClick={() => rememberReturn('/developer')}
                className="cyber-button text-xs inline-flex items-center gap-1.5"
              >
                <LogIn size={13} aria-hidden="true" /> {t('common.loginDiscord', 'Login with Discord')}
              </a>
            )}
          </div>
          {who.loggedIn && (
            <p className="text-[11px] text-slate-500 dark:text-zinc-500">
              {t('dev.unlockNote', 'Signed-in owners are authorized automatically; listed developers require the second factor.')}
            </p>
          )}
        </form>
      </div>
    );
  }

  const p = ov?.processes || [];
  const availableTabs = [
    ['overview', 'Overview', 1],
    ['system-status', 'System Status', 1],
    ['commands', 'Commands', 1],
    ['config', 'Bot Config', 1],
    ['guilds', 'Guilds', 1],
    ['flags', 'Flags', 1],
    ['logs', 'Logs', 2],
    ['env', 'Environment', 2],
    ['db', 'Database', 2],
    ['performance', 'Metrics', 2],
    ['jobs', 'Jobs', 2],
    ['audit', 'Audit Log', 2],
  ].filter(([, , minimum]) => systemLevel >= minimum);

  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader
        icon={Terminal}
        accentColor="purple"
        title="Developer"
        subtitle="Internal infrastructure control center"
        badge={who.role || 'unlocked'}
        badgeColor="purple"
      >
        <button type="button" onClick={refresh} className="cyber-button text-xs inline-flex items-center gap-1.5">
          <RefreshCw size={12} className={busy === 'load' ? 'animate-spin' : ''} /> Refresh
        </button>
        {who.baseRole === 'DEVELOPER' && (
          <button type="button" onClick={lock} className="cyber-button text-xs inline-flex items-center gap-1.5">
            <Lock size={12} /> Lock
          </button>
        )}
      </PageHeader>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Developer sections">
        {availableTabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`eb-filter-pill !rounded-xl !text-[11px] ${tab === id ? 'is-active !border-fuchsia-300/40' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && ov && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="glass-panel p-4">
              <p className="eb-field-label !mb-1">Bot</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 truncate tracking-tight">{ov.bot?.tag || '—'}</p>
              <Pill ok={!!ov.bot?.online} label={ov.bot?.online ? `${ov.bot.ping}ms · ${ov.bot.guilds} guilds` : 'offline'} />
            </div>
            <div className="glass-panel p-4">
              <p className="eb-field-label !mb-1">Public URL</p>
              <p className="text-xs text-cyan-700 dark:text-cyan-200 break-all mt-1 font-mono">{ov.publicUrl || '—'}</p>
            </div>
            <div className="glass-panel p-4">
              <p className="eb-field-label !mb-1">Heap</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums tracking-tight">{bytes(ov.memory?.heapUsed)}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">{bytes(ov.memory?.rss)} rss · {ov.node}</p>
            </div>
            <div className="glass-panel p-4">
              <p className="eb-field-label !mb-1">Commands</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums tracking-tight">{ov.bot?.commands ?? '—'}</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">slash loaded</p>
            </div>
          </div>

          <div className="cyber-card p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><Cpu size={13} aria-hidden="true" /> Processes</p>
            <div className="grid sm:grid-cols-3 gap-2">
              {p.map((x) => (
                <div key={x.id} className="px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-700 dark:text-zinc-300">{x.id}</span>
                    <Pill ok={x.running} label={x.running ? `pid ${x.pid}` : 'down'} />
                  </div>
                  {x.running && <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-1 tabular-nums">{x.etime} · {bytes((x.rssKb || 0) * 1024)}</p>}
                </div>
              ))}
            </div>
          </div>

          {systemLevel >= ROLE_LEVEL.SUPER_ADMIN && (
          <div className="cyber-card p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><Shield size={13} aria-hidden="true" /> Feature flags & deployment</p>
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-zinc-300">
              Maintenance
              <input type="checkbox" className="accent-fuchsia-500 dark:accent-fuchsia-400" checked={!!ov.flags?.maintenance} onChange={(e) => setFlag('maintenance', e.target.checked)} />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-zinc-300">
              Verbose analytics
              <input type="checkbox" className="accent-fuchsia-500 dark:accent-fuchsia-400" checked={!!ov.flags?.verbose} onChange={(e) => setFlag('verbose', e.target.checked)} />
            </label>
            <div className="grid sm:grid-cols-[1fr_auto] gap-2">
              <input
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                maxLength={300}
                placeholder="Maintenance message shown to users"
                aria-label="Maintenance message shown to users"
                className="cyber-input text-xs"
              />
              <select value={maintenanceDuration} onChange={(e) => setMaintenanceDuration(e.target.value)} aria-label="Maintenance auto-end duration" className="cyber-select text-xs sm:w-36">
                <option value="">No auto-end</option>
                <option value="3600000">1 hour</option>
                <option value="21600000">6 hours</option>
                <option value="86400000">24 hours</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={saveMaintenance} disabled={busy === 'maintenance'} className="cyber-button text-xs">
                {busy === 'maintenance' ? 'Saving…' : 'Save maintenance policy'}
              </button>
              <button onClick={() => setConfirmAction({ kind: 'deploy' })} disabled={busy === 'deploy'} className="cyber-button text-xs inline-flex items-center gap-1.5">
                <Power size={12} aria-hidden="true" /> {busy === 'deploy' ? 'Deploying…' : 'Redeploy slash commands'}
              </button>
            </div>
          </div>
          )}
          {!!ov.deadHosts?.length && (
            <div className="cyber-card p-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5"><Radio size={13} aria-hidden="true" /> Dead hosts ({ov.deadHosts.length})</p>
              <div className="max-h-36 overflow-auto font-mono text-[10px] text-slate-500 dark:text-zinc-500 space-y-0.5">
                {ov.deadHosts.map((h) => <div key={h}>{h}</div>)}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'system-status' && (
        <div className="space-y-3">
          {!sysStatus ? (
            <div className="cyber-card p-8 text-center text-sm text-slate-500 dark:text-zinc-500">Loading system status…</div>
          ) : (
            <>
              <div className="cyber-card-accent p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="cyber-label">EB Dashboard V2 · API {sysStatus.apiVersion || 'v2'}</p>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">Release {sysStatus.release || '2.0.0'}</h3>
                  {sysStatus.botBootstrap?.state && sysStatus.botBootstrap.state !== 'ready' && (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-1">
                      Bot recovery: {sysStatus.botBootstrap.state}
                      {sysStatus.botBootstrap.lastError ? ` · ${sysStatus.botBootstrap.lastError}` : ''}
                    </p>
                  )}
                </div>
                <Pill ok={sysStatus.status === 'ready'} label={sysStatus.status === 'ready' ? 'Ready' : 'Degraded'} />
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {Object.entries(sysStatus.checks || {}).map(([key, ok]) => (
                  <div key={key} className="px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-700 dark:text-zinc-300">{key}</span>
                    <Pill ok={!!ok} label={ok ? 'ok' : 'not ready'} />
                  </div>
                ))}
              </div>
              {sysStatus.databaseError && (
                <div className="cyber-card p-4 text-xs text-amber-700 dark:text-amber-200/80 break-words">
                  Database: {sysStatus.databaseError}
                </div>
              )}
              <div className="cyber-card p-4 flex flex-wrap gap-2">
                {(sysStatus.capabilities?.bilingual || []).map((lang) => <span key={lang} className="cyber-badge-cyan">{String(lang).toUpperCase()}</span>)}
                {sysStatus.capabilities?.rtl && <span className="cyber-badge-purple">RTL</span>}
                {(sysStatus.capabilities?.realtime || []).map((item) => <span key={item} className="cyber-badge-green">{item}</span>)}
                {sysStatus.ephemeralDatabase && <span className="cyber-badge-yellow">ephemeral database</span>}
              </div>
              {sysStatus.stack && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    ['containersConfigured', 'Containers (Docker)'],
                    ['ciConfigured', 'CI / CD Pipeline'],
                    ['cloudConfigured', 'Cloud Blueprint'],
                    ['cdnCachingConfigured', 'CDN / Edge Cache'],
                    ['databaseConfigured', 'Database Driver'],
                    ['securityConfigured', 'Security Guards'],
                    ['monitoringConfigured', 'Monitoring & Logs'],
                    ['backupConfigured', 'Backup Service'],
                  ].map(([key, label]) => (
                    <div key={key} className="px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-700 dark:text-zinc-300 truncate">{label}</span>
                      <Pill ok={!!sysStatus.stack[key]} label={sysStatus.stack[key] ? 'ready' : 'missing'} />
                    </div>
                  ))}
                </div>
              )}
              <div className="[&>section]:!px-0 [&>section]:!max-w-none [&>section]:!pb-0">
                <ArchitectureStack
                  health={{ ok: true, botOnline: !!sysStatus.checks?.botOnline }}
                  snapshot={sysStatus}
                  onNavigate={(target) => {
                    if (target === 'developer') setTab('overview');
                    else if (target === 'dev-database') setTab('db');
                    else if (target === 'dev-monitoring') setTab('performance');
                    else if (target === 'dev-security') setTab('audit');
                    else if (target === 'dev-api') setTab('commands');
                    else if (target === 'dev-logs') setTab('logs');
                    else if (onNavigate) onNavigate(target);
                  }}
                />
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'flags' && (
        <div className="cyber-card p-4 space-y-3">
          {!flags ? (
            <p className="text-sm text-slate-500 dark:text-zinc-500">Loading feature flags…</p>
          ) : (
            <>
              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-zinc-300">
                Maintenance
                <input
                  type="checkbox"
                  className="accent-fuchsia-500 dark:accent-fuchsia-400"
                  disabled={systemLevel < ROLE_LEVEL.SUPER_ADMIN}
                  checked={!!flags.maintenance}
                  onChange={(e) => setFlag('maintenance', e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-zinc-300">
                Verbose analytics
                <input
                  type="checkbox"
                  className="accent-fuchsia-500 dark:accent-fuchsia-400"
                  disabled={systemLevel < ROLE_LEVEL.SUPER_ADMIN}
                  checked={!!flags.verbose}
                  onChange={(e) => setFlag('verbose', e.target.checked)}
                />
              </label>
              {systemLevel >= ROLE_LEVEL.SUPER_ADMIN ? (
                <>
                  <div className="grid sm:grid-cols-[1fr_auto] gap-2">
                    <input
                      value={maintenanceMessage}
                      onChange={(e) => setMaintenanceMessage(e.target.value)}
                      maxLength={300}
                      placeholder="Maintenance message shown to users"
                      aria-label="Maintenance message shown to users"
                      className="cyber-input text-xs"
                    />
                    <select value={maintenanceDuration} onChange={(e) => setMaintenanceDuration(e.target.value)} aria-label="Maintenance auto-end duration" className="cyber-select text-xs sm:w-36">
                      <option value="">No auto-end</option>
                      <option value="3600000">1 hour</option>
                      <option value="21600000">6 hours</option>
                      <option value="86400000">24 hours</option>
                    </select>
                  </div>
                  <button onClick={saveMaintenance} disabled={busy === 'maintenance'} className="cyber-button text-xs">
                    {busy === 'maintenance' ? 'Saving…' : 'Save maintenance policy'}
                  </button>
                </>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-zinc-500">Flag writes require SUPER_ADMIN — this view is read-only for your role.</p>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="cyber-card p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Log files">
            {LOGS.map((f) => (
              <button
                key={f.id}
                onClick={() => setLogFile(f.id)}
                aria-pressed={logFile === f.id}
                className={`text-[11px] font-medium px-3 py-2 min-h-[32px] rounded-lg border transition-all ${
                  logFile === f.id ? 'border-cyan-500/40 dark:border-cyan-300/40 text-cyan-700 dark:text-cyan-200 bg-cyan-500/10 dark:bg-cyan-400/10' : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <FileText size={10} className="inline me-1" aria-hidden="true" />{f.label}
              </button>
            ))}
          </div>
          <pre aria-label={`Backend log: ${logFile}`} className="max-h-[28rem] overflow-auto text-[10px] leading-relaxed text-slate-700 dark:text-zinc-400 bg-slate-900/[0.04] dark:bg-black/30 border border-slate-200/80 dark:border-transparent rounded-lg p-3 whitespace-pre-wrap break-all tabular-nums">{log || '—'}</pre>
        </div>
      )}

      {tab === 'env' && (
        <div className="cyber-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-start text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-zinc-500">
              <tr><th className="px-3 py-2">Key</th><th className="px-3 py-2">Value</th></tr>
            </thead>
            <tbody>
              {env.map((v) => (
                <tr key={v.key} className="border-t border-slate-200 dark:border-white/[0.05]">
                  <td className="px-3 py-2 font-mono text-cyan-700 dark:text-cyan-300/90 break-all">{v.key}</td>
                  <td className="px-3 py-2 font-mono text-slate-600 dark:text-zinc-400 break-all">
                    {v.secret
                      ? <span className="text-amber-700 dark:text-amber-300">{v.set ? 'Configured' : 'Not configured'}</span>
                      : (v.set ? v.preview : '—')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {tab === 'commands' && cmds && (
        <div className="cyber-card p-4 space-y-2">
          <p className="text-xs text-slate-600 dark:text-zinc-400">{cmds.total} loaded {cmds.overLimit ? '· OVER 100' : ''}</p>
          <div className="max-h-[28rem] overflow-auto space-y-1">
            {cmds.commands.map((c) => (
              <div key={c.name} className="flex items-baseline gap-2 px-2 py-1 rounded bg-slate-900/[0.03] dark:bg-white/[0.02]">
                <span className="font-mono text-[11px] text-cyan-700 dark:text-cyan-300">/{c.name}</span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-500 truncate flex-1">{c.description}</span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-500 tabular-nums">{c.size}b</span>
                {c.subs?.length ? <span className="text-[10px] text-fuchsia-700 dark:text-fuchsia-300/80">{c.subs.length} subs</span> : null}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'config' && botConfig && (
        <div className="space-y-3">
          <div className="cyber-card p-5">
            <p className="cyber-label">Schema V{botConfig.schemaVersion}</p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{botConfig.identity?.product}</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-500 mt-1">{botConfig.identity?.name} · {botConfig.identity?.version} · {botConfig.identity?.defaultActivity}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="cyber-card p-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-white mb-3">Embed palette</p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(botConfig.colors || {}).map(([name, color]) => (
                  <div key={name} className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-400">
                    <span className="w-5 h-5 rounded-md border border-slate-300 dark:border-white/10" style={{ backgroundColor: color }} />
                    <span>{name}</span><span className="font-mono text-slate-500 dark:text-zinc-500">{color}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="cyber-card p-4">
              <p className="text-xs font-semibold text-slate-900 dark:text-white mb-3">Validated limits</p>
              <div className="space-y-1.5">
                {Object.entries(botConfig.limits || {}).map(([name, value]) => (
                  <div key={name} className="flex justify-between text-[11px]"><span className="text-slate-500 dark:text-zinc-500">{name}</span><span className="font-mono text-cyan-700 dark:text-cyan-200">{value}</span></div>
                ))}
              </div>
            </div>
          </div>
          <div className="cyber-card p-4 flex flex-wrap gap-2">
            {Object.entries(botConfig.emojis || {}).map(([name, emoji]) => <span key={name} className="cyber-badge-cyan">{emoji} {name}</span>)}
            <span className="cyber-badge-purple">{botConfig.automod?.profanity?.termCount || 0} protected terms</span>
            <span className="cyber-badge-green">whole-word AutoMod</span>
          </div>
        </div>
      )}

      {tab === 'db' && dbInfo && (
        <div className="cyber-card p-4 space-y-3">
          <p className="text-xs text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
            <Database size={12} /> {dbInfo.keys} keys · {dbInfo.provider || 'supabase-postgresql'}
          </p>
          <div className="grid sm:grid-cols-2 gap-1.5">
            {(dbInfo.prefixes || []).map((p) => (
              <div key={p.prefix} className="flex justify-between px-2 py-1 rounded bg-slate-900/[0.03] dark:bg-white/[0.03] text-[11px]">
                <span className="font-mono text-cyan-700 dark:text-cyan-200">{p.prefix}_*</span>
                <span className="text-slate-500 dark:text-zinc-500">{p.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'guilds' && (
        <div className="cyber-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-start text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              <tr>
                <th className="px-3 py-2">Server</th>
                <th className="px-3 py-2 text-end">Members</th>
                <th className="px-3 py-2 text-end">Channels</th>
                <th className="px-3 py-2 text-end">Roles</th>
                <th className="px-3 py-2 text-end">ID</th>
              </tr>
            </thead>
            <tbody>
              {guilds.map((g) => (
                <tr key={g.id} className="border-t border-slate-200 dark:border-white/[0.05]">
                  <td className="px-3 py-2 text-slate-900 dark:text-white font-medium">{g.name}</td>
                  <td className="px-3 py-2 text-slate-600 dark:text-zinc-400 text-end tabular-nums">{g.members}</td>
                  <td className="px-3 py-2 text-slate-600 dark:text-zinc-400 text-end tabular-nums">{g.channels}</td>
                  <td className="px-3 py-2 text-slate-600 dark:text-zinc-400 text-end tabular-nums">{g.roles}</td>
                  <td className="px-3 py-2 font-mono text-[10px] text-slate-500 dark:text-zinc-400 text-end tabular-nums">{g.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {tab === 'performance' && metrics && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Requests', metrics.requests?.total ?? 0, `${(metrics.requests?.perSecond || 0).toFixed(2)}/s`],
              ['P95 latency', `${(metrics.requests?.p95LatencyMs || 0).toFixed(1)} ms`, `avg ${(metrics.requests?.avgLatencyMs || 0).toFixed(1)} ms`],
              ['Error rate', `${((metrics.requests?.errorRate || 0) * 100).toFixed(2)}%`, `${metrics.requests?.errors || 0} errors`],
              ['Event loop P95', `${(metrics.process?.eventLoopP95Ms || 0).toFixed(1)} ms`, `max ${(metrics.process?.eventLoopMaxMs || 0).toFixed(1)} ms`],
            ].map(([label, value, sub]) => (
              <div key={label} className="cyber-card p-4">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-zinc-500">{label}</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">{value}</p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-500">{sub}</p>
              </div>
            ))}
          </div>
          <div className="cyber-card p-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-1.5"><Activity size={13} /> Top API paths</p>
            <div className="max-h-80 overflow-auto space-y-1">
              {(metrics.requests?.paths || []).map((row) => (
                <div key={row.path} className="grid grid-cols-[1fr_auto_auto] gap-3 px-2 py-1.5 rounded bg-slate-900/[0.03] dark:bg-white/[0.025] text-[11px]">
                  <span className="font-mono text-cyan-700 dark:text-cyan-200 truncate">{row.path}</span>
                  <span className="text-slate-500 dark:text-zinc-500">{row.requests} req</span>
                  <span className="text-slate-500 dark:text-zinc-500">{row.avgLatencyMs.toFixed(1)} ms</span>
                </div>
              ))}
            </div>
          </div>
          <div className="cyber-card p-4 text-xs text-slate-600 dark:text-zinc-400 grid sm:grid-cols-3 gap-2">
            <span>RSS: {bytes(metrics.process?.rss)}</span>
            <span>Heap: {bytes(metrics.process?.heapUsed)}</span>
            <span>401 / 403 / 429: {metrics.requests?.authFailures || 0} / {metrics.requests?.forbidden || 0} / {metrics.requests?.rateLimited || 0}</span>
          </div>
        </div>
      )}

      {tab === 'jobs' && (
        <div className="space-y-2">
          {jobs.length === 0 ? (
            <div className="cyber-card p-8 text-center text-sm text-slate-500 dark:text-zinc-500">No scheduler jobs are registered while the bot is offline.</div>
          ) : jobs.map((job) => (
            <div key={job.name} className="cyber-card p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-cyan-700 dark:text-cyan-200 truncate">{job.name}</span>
                  <span className={job.status === 'running' ? 'cyber-badge-green' : 'cyber-badge-yellow'}>{job.status}</span>
                  {job.running && <span className="cyber-badge-purple">executing</span>}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-1">
                  Every {Math.round(job.intervalMs / 1000)}s · {job.runCount} runs · {job.errorCount} consecutive errors
                </p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-1" title={job.lastRunAt ? new Date(job.lastRunAt).toLocaleString() : undefined}>
                  Last: {job.lastRunAt ? new Date(job.lastRunAt).toLocaleString() : 'never'}
                  {job.lastDurationMs != null ? ` · ${job.lastDurationMs.toFixed(1)} ms` : ''}
                  {job.nextRunAt ? ` · next ${new Date(job.nextRunAt).toLocaleTimeString()}` : ''}
                </p>
                {job.lastError && <p className="text-[10px] text-red-600 dark:text-red-400 mt-1 truncate">{job.lastError}</p>}
              </div>
              {systemLevel >= ROLE_LEVEL.SUPER_ADMIN && (
                <div className="flex gap-2 flex-wrap">
                  <button disabled={busy === `job:${job.name}` || job.running} onClick={() => setConfirmAction({ kind: 'job', name: job.name, action: 'run' })} className="cyber-button text-xs">Run now</button>
                  {job.status === 'running'
                    ? <button onClick={() => setConfirmAction({ kind: 'job', name: job.name, action: 'pause' })} className="cyber-button-danger text-xs">Pause</button>
                    : <button onClick={() => setConfirmAction({ kind: 'job', name: job.name, action: 'resume' })} className="cyber-button-success text-xs">Resume</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="cyber-card overflow-hidden">
          <div className="max-h-[32rem] overflow-auto">
            {audit.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-zinc-500">No developer actions recorded yet.</p>
            ) : audit.map((event, index) => (
              <div key={`${event.timestamp}-${index}`} className="px-4 py-3 border-b border-slate-200 dark:border-white/[0.05] last:border-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-fuchsia-700 dark:text-fuchsia-200">{event.action}</span>
                  <span className={event.result === 'success' ? 'cyber-badge-green' : 'cyber-badge-red'}>{event.result}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-1">
                  {event.systemRole || 'UNKNOWN'} · {event.userId || 'local'} · {event.target}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500 mt-1 font-mono">
                  {new Date(event.timestamp).toLocaleString()} · request {event.requestId || '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-1">
        <Server size={10} aria-hidden="true" /> Role-enforced API · /api/developer/* · no raw secrets
      </p>

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.kind === 'deploy' ? 'Redeploy slash commands?' : (confirmAction ? JOB_CONFIRM_COPY[confirmAction.action]?.(confirmAction.name).title : '')}
        message={confirmAction?.kind === 'deploy' ? 'Re-registers every slash command with Discord. Members see the updated commands within minutes.' : (confirmAction ? JOB_CONFIRM_COPY[confirmAction.action]?.(confirmAction.name).message : '')}
        confirmLabel={confirmAction?.kind === 'deploy' ? 'Redeploy' : (confirmAction ? JOB_CONFIRM_COPY[confirmAction.action]?.(confirmAction.name).confirm : 'Confirm')}
        variant={confirmAction?.kind === 'deploy' || (confirmAction && JOB_CONFIRM_COPY[confirmAction.action]?.(confirmAction.name).danger) ? 'danger' : 'warning'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmAndRun}
      />
    </div>
  );
}
