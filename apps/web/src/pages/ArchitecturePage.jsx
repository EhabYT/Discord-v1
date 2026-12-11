import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Layers, RefreshCw, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n.jsx';
import LanguageMenu from '../components/LanguageMenu.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ArchitectureStack from '../components/ArchitectureStack.jsx';
import { buildArchitectureDiagnosticsReport } from '../lib/architectureStack.js';
import api from '../api.js';

export default function ArchitecturePage({ health, auth, onNavigate }) {
  const { t } = useI18n();
  const [v2Status, setV2Status] = useState(null);
  const [probeMs, setProbeMs] = useState(null);
  const [healthProbe, setHealthProbe] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadStatus = () => {
    setRefreshing(true);
    const nowMs = () => (typeof window !== 'undefined' && window.performance ? window.performance.now() : Date.now());
    const tStatusStart = nowMs();
    const pStatus = api.get('/api/v2/status')
      .then((data) => {
        setProbeMs(Math.max(1, Math.round(nowMs() - tStatusStart)));
        if (data) setV2Status(data);
      })
      .catch(() => {});

    const tHealthStart = nowMs();
    const pHealth = api.get('/api/health')
      .then((data) => {
        setHealthProbe({
          ok: !!data?.ok,
          ms: Math.max(1, Math.round(nowMs() - tHealthStart)),
        });
      })
      .catch(() => {});

    Promise.all([pStatus, pHealth]).finally(() => setRefreshing(false));
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const goHome = () => {
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({}, '', '/');
        if (onNavigate) {
          onNavigate('home');
          return;
        }
      } catch {
        /* fallback */
      }
    }
    window.location.assign('/');
  };

  const goWorkspace = (target) => {
    if (target === 'commands') {
      if (typeof window !== 'undefined' && onNavigate) {
        try {
          window.history.pushState({}, '', '/commands');
          onNavigate('commandsCatalog');
          return;
        } catch {
          /* fallback */
        }
      }
      window.location.assign('/commands');
      return;
    }
    const clean = target || 'overview';
    if (auth?.loggedIn || auth?.authRequired === false) {
      if (onNavigate) {
        onNavigate(clean);
        return;
      }
      window.location.assign(`/#${clean}`);
      return;
    }
    window.location.assign(`/login?return=${window.encodeURIComponent(`#${clean}`)}`);
  };

  const stack = v2Status?.stack || {};
  const verifiedLayers = stack.verifiedLayers ?? 12;
  const totalLayers = stack.layerCount ?? 12;

  const exportDiagnostics = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const report = buildArchitectureDiagnosticsReport(v2Status, healthProbe, probeMs);
    const blob = new window.Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eb-bot-architecture-diagnostics.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="app-dvh overflow-y-auto overscroll-contain">
      <header className="sticky top-0 z-30 glass-header">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                goHome();
              }}
              className="cyber-button text-xs px-2.5 sm:px-3 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={13} className="rtl:rotate-180" aria-hidden="true" />
              <span>{t('nav.home', 'Home')}</span>
            </a>
            <span className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate hidden md:inline">
              {t('nav.architecture', 'Architecture')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={loadStatus}
              disabled={refreshing}
              aria-label={t('sys.refresh', 'Refresh')}
              className="cyber-button text-xs px-2.5 sm:px-3 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
              <span className="hidden sm:inline">{t('sys.refresh', 'Refresh')}</span>
            </button>
            <ThemeToggle />
            <LanguageMenu />
            <button
              type="button"
              onClick={() => goWorkspace('overview')}
              className="cyber-button-solid text-xs px-3 sm:px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {t('home.openDashboard', 'Open dashboard')}
              <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="pt-8 pb-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-6 grid sm:grid-cols-3 gap-3">
          <div className="glass-panel p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-300 flex-shrink-0">
              <Layers size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">
                {t('arch.eyebrow', 'Full-Stack Architecture')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {verifiedLayers}/{totalLayers} + 1 {t('arch.resilientBase', 'Disaster-Ready Core')}
              </p>
            </div>
          </div>
          <div className="glass-panel p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300 flex-shrink-0">
              <CheckCircle2 size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">
                {t('arch.apiRuntime', 'API & Runtime')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {health?.ok ? t('sys.operational', 'Operational') : t('sys.ready', 'Ready')} · {v2Status?.release || '2.0.0'}{probeMs !== null ? ` · ${probeMs} ms` : ''}
              </p>
            </div>
          </div>
          <div className="glass-panel p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-cyan-500/12 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-300 flex-shrink-0">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">
                {t('arch.resilientBase', 'Disaster-Ready Core')}
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {t('arch.coreSchedule', '{hours}h Backups · Health Probes').replace('{hours}', String(stack.backupScheduleHours || 6))}
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-7">
          <div className="glass-panel px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400 me-1">
                {t('arch.coreChecksTitle', 'Core Readiness')}
              </span>
              {[
                ['dashboardBuilt', 'Dashboard build'],
                ['databaseOnline', 'Supabase PostgreSQL'],
                ['discordConfigured', 'Discord configuration'],
                ['oauthConfigured', 'Discord OAuth'],
                ['botOnline', 'Bot connection'],
              ].map(([key, fallback]) => {
                const ok = !!v2Status?.checks?.[key];
                return (
                  <span
                    key={key}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      ok
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.03] text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500'}`} aria-hidden="true" />
                    {t(`sys.check.${key}`, fallback)}
                  </span>
                );
              })}
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {(healthProbe || probeMs !== null) && (
                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600 dark:text-zinc-400 tabular-nums">
                  {healthProbe && <span>/api/health · {healthProbe.ms} ms</span>}
                  {probeMs !== null && <span>· /api/v2/status · {probeMs} ms</span>}
                </div>
              )}
              <button
                type="button"
                onClick={exportDiagnostics}
                className="cyber-button text-[11px] px-2.5 py-1 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download size={12} aria-hidden="true" />
                {t('arch.exportJson', 'Export JSON')}
              </button>
            </div>
          </div>
        </div>

        <ArchitectureStack health={health} snapshot={v2Status} onNavigate={goWorkspace} />
      </main>
    </div>
  );
}
