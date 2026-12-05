import React, { useState, useEffect, useCallback } from 'react';
import { Shield, Zap, Lock, Activity, RefreshCw, AlertTriangle, Users, Ban, Unlink, MailX, MessageSquareOff, CaseUpper, Sticker, AtSign } from 'lucide-react';
import CyanToggle from '../components/CyanToggle.jsx';
import GaugeChart from '../components/GaugeChart.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

function SectionCard({ icon: Icon, title, iconColor = 'text-cyan-700 dark:text-cyan-200', badge, children }) {
  return (
    <section className="eb-section p-5">
      <div className="eb-section-head mb-4">
        <span className="eb-section-icon"><Icon size={15} className={iconColor} /></span>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">{title}</h2>
        {badge && <span className="ml-auto cyber-badge-cyan tabular-nums">{badge}</span>}
      </div>
      {children}
    </section>
  );
}

const AUTOMOD_FEATURES = [
  { key: 'antiSpam',  label: 'Anti-Spam',      desc: 'Block repeated message spam',        simple: true,  icon: Ban },
  { key: 'antiLinks', label: 'Anti-Links',      desc: 'Block unauthorized URLs',            simple: true,  icon: Unlink },
  { key: 'antiInvite',label: 'Anti-Invite',     desc: 'Block Discord invite links',         simple: true,  icon: MailX },
  { key: 'badWords',  label: 'Bad Words',       desc: 'Filter profanity & slurs',           simple: true,  icon: MessageSquareOff },
  { key: 'caps',      label: 'Excessive CAPS',  desc: 'Block messages in all-caps',         simple: false, icon: CaseUpper },
  { key: 'emojis',    label: 'Emoji Spam',      desc: 'Limit excessive emoji usage',        simple: false, icon: Sticker },
  { key: 'mentions',  label: 'Mass Mentions',   desc: 'Block bulk user mentions',           simple: false, icon: AtSign },
];

export default function Security({ guild, guildData, onNavigate, permLevel = 0 }) {
  const toast = useToast();
  const [verification, setVerification] = useState({ enabled: false, roleId: null, logChannelId: null });
  const [automod, setAutomod] = useState({});
  const [raid, setRaid] = useState({ enabled: false, threshold: 5, windowMs: 8000, autoAction: 'none', alertChannel: '' });
  const [perf, setPerf] = useState(null);
  const [saving, setSaving] = useState('');
  const [automodSaving, setAutomodSaving] = useState({});
  const [thresholdDrafts, setThresholdDrafts] = useState({});

  const channels = guildData?.guild?.channels?.filter(c => c.type === 0) || [];
  // Backend gates: POST /security needs level 3, POST /automod needs level 2.
  // Disable the UI for Viewers instead of letting every toggle 403.
  const canEditAutomod = permLevel >= 2;
  const canEditSecurity = permLevel >= 3;

  const loadPerf = useCallback(async () => {
    try { setPerf(await api.get('/api/performance')); } catch {}
  }, []);

  useEffect(() => {
    if (guildData?.automod) setAutomod(guildData.automod);
    if (guild?.id) {
      api.get(`/api/guild/${guild.id}/verification`).then(setVerification).catch(() => {});
      api.get(`/api/guild/${guild.id}/security`).then((cfg) => {
        const a = cfg?.antiRaid || {};
        setRaid({
          enabled: !!a.enabled,
          threshold: a.threshold || 5,
          windowMs: a.windowMs || 8000,
          autoAction: a.autoAction || 'none',
          alertChannel: a.alertChannel || '',
        });
      }).catch(() => {});
    }
    loadPerf();
    const t = setInterval(loadPerf, 6000);
    return () => clearInterval(t);
  }, [guildData, guild?.id, loadPerf]);

  const saveRaid = async () => {
    if (!canEditSecurity) { toast.error('Admin access required.'); return; }
    setSaving('raid');
    try {
      await api.post(`/api/guild/${guild.id}/security`, {
        antiRaid: {
          enabled: raid.enabled,
          threshold: Number(raid.threshold) || 5,
          windowMs: Number(raid.windowMs) || 8000,
          autoAction: raid.autoAction || 'none',
          alertChannel: raid.alertChannel || null,
        },
      });
      toast.success('Anti-raid saved.');
    } catch (e) { toast.error(e.message || 'Failed to save anti-raid.'); }
    setSaving('');
  };

  const toggleAutomod = async (setting, value, extra = {}) => {
    if (!canEditAutomod) { toast.error('Mod access required.'); return false; }
    if (automodSaving[setting]) return false;
    const previousValue = automod[setting];
    const updated = { ...automod };
    if (['antiSpam', 'antiLinks', 'antiInvite', 'badWords'].includes(setting)) {
      updated[setting] = value;
    } else {
      updated[setting] = { ...(updated[setting] || { enabled: false, threshold: 5 }), enabled: value, ...extra };
    }
    setAutomod(updated);
    setAutomodSaving((current) => ({ ...current, [setting]: true }));
    try {
      await api.post(`/api/guild/${guild.id}/automod`, { setting, value, ...extra });
      toast.success(`${setting} ${value ? 'enabled' : 'disabled'}`);
      return true;
    } catch (e) {
      // Revert optimistic changes so the switch never implies a setting was
      // saved when the API rejected the request.
      setAutomod((current) => ({ ...current, [setting]: previousValue }));
      toast.error(e.message || 'Failed to update AutoMod.');
      return false;
    } finally {
      setAutomodSaving((current) => ({ ...current, [setting]: false }));
    }
  };

  const saveThreshold = async (key, enabled) => {
    const raw = String(thresholdDrafts[key] ?? '').trim();
    const threshold = Number(raw);
    if (!raw || !Number.isInteger(threshold) || threshold < 1 || threshold > 50) {
      toast.error('Enter a whole-number threshold from 1 to 50.');
      return;
    }
    const saved = await toggleAutomod(key, enabled, { threshold });
    if (saved) {
      setThresholdDrafts((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  if (!guild) {return (
    <div className="p-6 flex items-center justify-center h-64">
      <p className="text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</p>
    </div>
  );}

  const pingColorClass = (p) => p < 100
    ? 'text-emerald-600 dark:text-[#00FF88]'
    : p < 200
      ? 'text-amber-600 dark:text-[#FFA500]'
      : 'text-red-600 dark:text-[#FF4444]';
  const pingLabel = p => p < 100 ? 'Excellent' : p < 200 ? 'Good' : 'High Latency';
  const activeCount = AUTOMOD_FEATURES.filter(f => f.simple ? !!automod[f.key] : !!(automod[f.key]?.enabled)).length;

  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader
        icon={Shield}
        title="Security & AutoMod"
        subtitle={`Protection configuration for ${guild.name}`}
        badge={guildData?.diagnostics?.status}
        badgeColor={guildData?.diagnostics?.status === 'Healthy' ? 'green' : guildData?.diagnostics?.status === 'Critical' ? 'red' : 'yellow'}
      />

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        {/* Member Verification — full desk lives on its own page */}
        <SectionCard icon={Lock} title="Member Verification" iconColor="text-cyan-600 dark:text-cyan-400" badge={verification.enabled ? 'Armed' : 'Off'}>
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Gate, captcha, pending members and verify logs moved to the dedicated <strong className="text-slate-900 dark:text-zinc-200">Verification</strong> page.
            </p>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] py-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{verification.roleId ? 'Role set' : 'No role'}</p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500">Verified role</p>
              </div>
              <div className="rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] py-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{verification.enabled ? 'On' : 'Off'}</p>
                <p className="text-[10px] text-slate-500 dark:text-zinc-500">Gate</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate?.('verification')}
              className="cyber-button-solid w-full text-xs"
            >
              Open Verification desk
            </button>
          </div>
        </SectionCard>

        {/* Security Health */}
        <SectionCard icon={Activity} title="Security Health" iconColor="text-cyan-600 dark:text-cyan-400">
          {perf ? (
            <>
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] mb-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Bot Latency</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-0.5">WebSocket heartbeat</p>
                </div>
                <div className="text-right">
                  <p className={`text-xl font-bold tabular-nums ${pingColorClass(perf.ping)}`}>
                    {perf.ping}ms
                  </p>
                  <p className={`text-[10px] ${pingColorClass(perf.ping)}`}>
                    {pingLabel(perf.ping)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <GaugeChart value={perf.cpu}            label="CPU Load" color="auto"      size={110} />
                <GaugeChart value={perf.memory?.percent} label="Memory"   color="#00FFFF"  size={110} />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'RSS',   value: `${(perf.memory?.rss / 1024 / 1024).toFixed(0)} MB` },
                  { label: 'Cores', value: perf.system?.cpuCount },
                  { label: 'Uptime',value: `${Math.floor(perf.uptime / 3600000)}h` },
                ].map(m => (
                  <div key={m.label} className="py-2 rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.04]">
                    <p className="text-xs font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">{m.value}</p>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-500">{m.label}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-36 gap-2">
              <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-cyan-500 dark:border-t-cyan-400 rounded-full animate-spin" role="status" aria-label="Loading metrics" />
              <p className="text-xs text-slate-500 dark:text-zinc-500">Loading metrics…</p>
            </div>
          )}
          <button onClick={loadPerf} className="mt-3 w-full cyber-button text-xs flex items-center justify-center gap-1.5">
            <RefreshCw size={11} /> Refresh
          </button>
        </SectionCard>
      </div>

      <SectionCard icon={Users} title="Anti-Raid" iconColor="text-red-600 dark:text-red-400" badge={raid.enabled ? 'Armed' : 'Off'}>
        {!canEditSecurity && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300/80 flex items-center gap-1.5 mb-1"><Lock size={11} aria-hidden="true" /> Admin access required to change anti-raid.</p>
        )}
        <div className="space-y-4">
          <CyanToggle
            enabled={raid.enabled}
            onChange={(v) => setRaid((r) => ({ ...r, enabled: v }))}
            label="Detect join bursts"
            description="Alert (and optionally lock down) when too many members join at once"
            disabled={!canEditSecurity || saving === 'raid'}
          />
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-slate-600 dark:text-zinc-400 block mb-1.5">Joins</label>
              <input type="number" min="2" max="30" value={raid.threshold}
                disabled={!canEditSecurity || saving === 'raid'}
                onChange={(e) => setRaid((r) => ({ ...r, threshold: parseInt(e.target.value) || 5 }))}
                className="cyber-input text-xs" />
            </div>
            <div>
              <label className="text-xs text-slate-600 dark:text-zinc-400 block mb-1.5">Window (seconds)</label>
              <input type="number" min="3" max="120" value={Math.round((raid.windowMs || 8000) / 1000)}
                disabled={!canEditSecurity || saving === 'raid'}
                onChange={(e) => setRaid((r) => ({ ...r, windowMs: (parseInt(e.target.value) || 8) * 1000 }))}
                className="cyber-input text-xs" />
            </div>
            <div>
              <label className="text-xs text-slate-600 dark:text-zinc-400 block mb-1.5">Auto action</label>
              <select value={raid.autoAction} disabled={!canEditSecurity || saving === 'raid'} onChange={(e) => setRaid((r) => ({ ...r, autoAction: e.target.value }))} className="cyber-select text-xs">
                <option value="none">Alert only</option>
                <option value="lockdown">Lockdown @everyone</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-600 dark:text-zinc-400 block mb-1.5">Alert channel</label>
            <select value={raid.alertChannel || ''} disabled={!canEditSecurity || saving === 'raid'} onChange={(e) => setRaid((r) => ({ ...r, alertChannel: e.target.value }))} className="cyber-select">
              <option value="">— Member log / none —</option>
              {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </select>
          </div>
          <button onClick={saveRaid} disabled={saving === 'raid' || !canEditSecurity} className="cyber-button-solid text-xs disabled:opacity-50 disabled:cursor-not-allowed">
            {saving === 'raid' ? 'Saving…' : 'Save anti-raid'}
          </button>
        </div>
      </SectionCard>

      {/* AutoMod */}
      <div className="cyber-card p-5 mt-4">
        <div className="flex items-center gap-2 mb-5">
          <Zap size={15} className="text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">AutoMod Configuration</h2>
          <span className="ml-auto cyber-badge-cyan">{activeCount}/{AUTOMOD_FEATURES.length} active</span>
        </div>
        {!canEditAutomod && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300/80 flex items-center gap-1.5 mb-3"><Lock size={11} aria-hidden="true" /> Mod access required to change AutoMod.</p>
        )}

        <div className="grid md:grid-cols-2 gap-3">
          {AUTOMOD_FEATURES.map(({ key, label, desc, simple, icon: Icon }) => {
            const val = simple ? !!automod[key] : !!(automod[key]?.enabled);
            const currentThreshold = String(automod[key]?.threshold || 5);
            const thresholdDraft = thresholdDrafts[key];
            return (
              <div
                key={key}
                className={`p-3.5 rounded-xl border transition-all duration-200 ${
                  val
                    ? 'bg-cyan-500/[0.07] dark:bg-cyan-500/[0.05] border-cyan-500/30 dark:border-cyan-500/20'
                    : 'bg-slate-900/[0.03] dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.12]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <Icon size={16} className={`mt-0.5 flex-shrink-0 ${val ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400 dark:text-zinc-600'}`} />
                  <div className="flex-1 min-w-0" aria-busy={automodSaving[key] || undefined}>
                    <CyanToggle
                      enabled={val}
                      onChange={v => toggleAutomod(key, v)}
                      label={label}
                      description={desc}
                      disabled={!canEditAutomod || !!automodSaving[key]}
                    />
                    {automodSaving[key] && <p role="status" className="text-[10px] text-cyan-700 dark:text-cyan-200 mt-1">Saving protection setting…</p>}
                    {!simple && val && (
                      <div className="mt-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label htmlFor={`automod-threshold-${key}`} className="text-[11px] text-slate-600 dark:text-gray-400 flex-shrink-0">Threshold:</label>
                          <input
                            id={`automod-threshold-${key}`}
                            type="number"
                            value={thresholdDraft ?? currentThreshold}
                            disabled={!canEditAutomod || !!automodSaving[key]}
                            onChange={e => setThresholdDrafts((current) => ({ ...current, [key]: e.target.value }))}
                            onKeyDown={e => {
                              if (e.key === 'Enter') { e.preventDefault(); saveThreshold(key, val); }
                              if (e.key === 'Escape') setThresholdDrafts((current) => {
                                const next = { ...current };
                                delete next[key];
                                return next;
                              });
                            }}
                            aria-label={`${label} message threshold`}
                            className="cyber-input w-24 text-xs"
                            min="1" max="50" step="1"
                          />
                          <span className="text-[11px] text-slate-600 dark:text-gray-400">messages</span>
                          <button
                            type="button"
                            onClick={() => saveThreshold(key, val)}
                            disabled={!canEditAutomod || !!automodSaving[key] || thresholdDraft === undefined || thresholdDraft === currentThreshold}
                            className="cyber-button text-[11px] px-3 min-h-[36px] ms-auto"
                          >
                            {automodSaving[key] ? 'Saving…' : 'Save'}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400">Choose how many messages trigger this protection; press Enter or Save to apply.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {guildData?.diagnostics?.missingPermissions?.length > 0 && (
          <div className="mt-4 p-3.5 rounded-xl bg-yellow-500/10 dark:bg-yellow-500/[0.07] border border-yellow-500/30 dark:border-yellow-500/20">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle size={14} className="text-amber-600 dark:text-yellow-400" />
              <p className="text-xs font-semibold text-amber-800 dark:text-yellow-400">Missing Permissions</p>
            </div>
            <div className="space-y-1">
              {guildData.diagnostics.missingPermissions.map((p, i) => (
                <p key={i} className="text-xs text-amber-700 dark:text-yellow-500/80">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-amber-700/80 dark:text-yellow-600/70"> — needed for {p.feature}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
