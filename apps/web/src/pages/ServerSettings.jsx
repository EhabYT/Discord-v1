import React, { useEffect, useState } from 'react';
import {
  Settings, Plus, Trash2, Save, Download, Upload, LogOut, Link2, Search, Power,
  Music2, RefreshCw, Clock, HardDrive,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import CyanToggle from '../components/CyanToggle.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

function Section({ icon: Icon, title, desc, children }) {
  return (
    <section className="eb-section p-5 space-y-4">
      <div>
        <div className="eb-section-head">
          <span className="eb-section-icon"><Icon size={15} /></span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">{title}</h2>
        </div>
        {desc && <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1.5 ms-10 leading-relaxed">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

export default function ServerSettings({ guild, guildData, setGuildData }) {
  const toast = useToast();
  const [customFilters, setCustomFilters] = useState([]);
  const [newFilter, setNewFilter] = useState('');
  const [xpEnabled, setXpEnabled] = useState(true);
  const [djRoleId, setDjRoleId] = useState('');
  const [webhook, setWebhook] = useState('');
  const [commands, setCommands] = useState([]);
  const [cmdQuery, setCmdQuery] = useState('');
  const [saving, setSaving] = useState('');
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [backupStatus, setBackupStatus] = useState(null);
  const [backups, setBackups] = useState([]);
  const [backupConfig, setBackupConfig] = useState(null);
  const roles = guildData?.guild?.roles || [];

  useEffect(() => {
    if (guildData?.customFilters) setCustomFilters(guildData.customFilters);
    if (guildData?.guild) setXpEnabled(guildData.guild.xpEnabled !== false);
    if (guildData?.djrole) setDjRoleId(typeof guildData.djrole === 'string' ? guildData.djrole : guildData.djrole?.id || '');
  }, [guildData]);

  useEffect(() => {
    if (!guild?.id) return;
    api.get(`/api/guild/${guild.id}/commands`)
      .then((d) => setCommands(d.commands || []))
      .catch(() => setCommands([]));
    api.get(`/api/guild/${guild.id}/backup-status`)
      .then((d) => setBackupStatus(d))
      .catch(() => setBackupStatus(null));
    api.get(`/api/guild/${guild.id}/backups`)
      .then((d) => setBackups(d.backups || []))
      .catch(() => setBackups([]));
    api.get(`/api/guild/${guild.id}/backup-config`)
      .then((d) => setBackupConfig(d))
      .catch(() => setBackupConfig(null));
  }, [guild?.id]);

  const addFilter = async () => {
    if (!newFilter.trim()) return;
    try {
      const result = await api.post(`/api/guild/${guild.id}/automod/custom`, { pattern: newFilter.trim() });
      setCustomFilters(result);
      setNewFilter('');
      toast.success('Filter added.');
    } catch (e) { toast.error(e.message || 'Failed to add filter.'); }
  };

  const removeFilter = async (pattern) => {
    try {
      setCustomFilters(await api.post(`/api/guild/${guild.id}/automod/custom/delete`, { pattern }));
    } catch (e) { toast.error(e.message || 'Failed to remove filter.'); }
  };

  const saveGeneral = async () => {
    setSaving('general');
    try {
      await api.post(`/api/guild/${guild.id}/config`, { xpEnabled, djRoleId: djRoleId || null });
      if (setGuildData) {
        setGuildData((prev) => prev ? {
          ...prev,
          djrole: djRoleId || null,
          guild: { ...(prev.guild || {}), xpEnabled },
        } : prev);
      }
      toast.success('Server options saved.');
    } catch (e) { toast.error(e.message || 'Failed to save options.'); }
    setSaving('');
  };

  const saveWebhook = async () => {
    if (!webhook.trim()) { toast.warning('Paste a Discord webhook URL first.'); return; }
    setSaving('webhook');
    try {
      await api.post(`/api/guild/${guild.id}/webhook-logs`, { url: webhook.trim() });
      toast.success('Audit webhook connected.');
      setWebhook('');
    } catch (e) { toast.error(e.message || 'Invalid webhook.'); }
    setSaving('');
  };

  const saveBackupConfig = async (update) => {
    try {
      const config = await api.post(`/api/guild/${guild.id}/backup-config`, update);
      setBackupConfig(config);
      toast.success('Backup settings saved.');
    } catch (e) { toast.error(e.message || 'Failed to save backup settings.'); }
  };

  const toggleCommand = async (name, enabled) => {
    setCommands((prev) => prev.map((c) => c.name === name ? { ...c, enabled } : c));
    try {
      await api.post(`/api/guild/${guild.id}/commands/toggle`, { commandName: name, enabled });
    } catch (e) {
      setCommands((prev) => prev.map((c) => c.name === name ? { ...c, enabled: !enabled } : c));
      toast.error(e.message || 'Failed to toggle command.');
    }
  };

  const downloadBackup = async () => {
    try {
      const data = await api.get(`/api/guild/${guild.id}/backup`);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eb-backup-${guild.id}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Backup downloaded.');
    } catch (e) { toast.error(e.message || 'Backup failed.'); }
  };

  const restoreBackup = async (file) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      await api.post(`/api/guild/${guild.id}/restore`, json);
      toast.success('Backup restored. Refresh the page.');
    } catch (e) { toast.error(e.message || 'Restore failed — check the file.'); }
  };

  const restoreFromServerBackup = async (filename) => {
    try {
      await api.post(`/api/guild/${guild.id}/restore-from-backup`, { filename });
      toast.success(`Restored from ${filename}. Refresh the page.`);
    } catch (e) { toast.error(e.message || 'Restore failed.'); }
  };

  const deleteBackup = async (filename) => {
    try {
      await api.delete(`/api/guild/${guild.id}/backups/${filename}`);
      setBackups((prev) => prev.filter((b) => b.filename !== filename));
      toast.success(`Deleted ${filename}`);
    } catch (e) { toast.error(e.message || 'Delete failed.'); }
  };

  const leaveServer = async () => {
    try {
      await api.post(`/api/guild/${guild.id}/leave`);
      toast.success('Bot left the server.');
      setTimeout(() => window.location.reload(), 800);
    } catch (e) { toast.error(e.message || 'Could not leave.'); }
    setLeaveOpen(false);
  };

  if (!guild) return <div className="p-6 text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</div>;

  const filteredCmds = commands.filter((c) => c.name.includes(cmdQuery.toLowerCase()));
  const disabledCount = commands.filter((c) => !c.enabled).length;



  return (
    <div className="page-shell-sm animate-fade-in">
      <PageHeader icon={Settings} title="Settings" subtitle={`Prefixes, locale and server options for ${guild.name}`} />

      <div className="grid grid-cols-3 gap-3">
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">{guild.memberCount?.toLocaleString?.() || '—'}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-400">Members</p>
        </div>
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">{commands.length}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-400">Commands</p>
        </div>
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-amber-600 dark:text-yellow-300 tabular-nums">{disabledCount}</p>
          <p className="text-[10px] text-slate-500 dark:text-zinc-400">Disabled</p>
        </div>
      </div>

      <Section icon={Power} title="General" desc="Core toggles for this server.">
        <CyanToggle
          enabled={xpEnabled}
          onChange={setXpEnabled}
          label="XP & Levels"
          description="Award XP for chat activity in this server"
        />
        <div>
          <label className="cyber-label mb-1.5 flex items-center gap-1"><Music2 size={11} /> DJ Role</label>
          <select value={djRoleId} onChange={(e) => setDjRoleId(e.target.value)} className="cyber-select">
            <option value="">— Anyone can use music —</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <button onClick={saveGeneral} disabled={saving === 'general'} className="cyber-button-solid flex items-center gap-2 text-xs">
          {saving === 'general' ? <RefreshCw size={12} className="animate-spin" aria-hidden="true" /> : <Save size={12} aria-hidden="true" />}
          Save options
        </button>
      </Section>

      <Section icon={Settings} title="Slash commands" desc="Disable a command in this server without removing it globally.">
        <div className="relative">
          <Search size={13} className="absolute start-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input value={cmdQuery} onChange={(e) => setCmdQuery(e.target.value)} placeholder="Filter commands…" aria-label="Filter slash commands" className="cyber-input ps-9 text-xs" />
        </div>
        <div className="max-h-64 overflow-y-auto grid sm:grid-cols-2 gap-1.5">
          {filteredCmds.map((c) => (
            <label key={c.name} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06]">
              <span className="text-xs font-mono text-cyan-700 dark:text-cyan-300 truncate">/{c.name}</span>
              <input type="checkbox" checked={c.enabled} onChange={(e) => toggleCommand(c.name, e.target.checked)} className="accent-cyan-500 dark:accent-cyan-400" />
            </label>
          ))}
          {filteredCmds.length === 0 && <p className="text-xs text-slate-500 dark:text-zinc-400 col-span-2 text-center py-4">No commands match.</p>}
        </div>
      </Section>

      <Section icon={Settings} title="Custom Word Filters" desc="Add regex patterns or words to block globally in this server.">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Pattern or word to block…"
            aria-label="Word filter pattern"
            value={newFilter}
            onChange={(e) => setNewFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addFilter()}
            className="cyber-input font-mono text-xs"
          />
          <button onClick={addFilter} aria-label="Add word filter" className="cyber-button-solid flex-shrink-0 flex items-center gap-1 min-h-[40px]">
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        {customFilters.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-zinc-400 text-center py-3">No custom filters added</p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {customFilters.map((f, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.06]">
                <code className="text-xs text-cyan-700 dark:text-cyan-300 font-mono flex-1 truncate">{f}</code>
                <button onClick={() => removeFilter(f)} className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors flex-shrink-0" title="Remove filter" aria-label={`Remove word filter ${f}`}>
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section icon={Link2} title="Audit webhook" desc="Forward dashboard audit events to a Discord webhook.">
        <div className="flex gap-2">
          <input
            type="url"
            placeholder="https://discord.com/api/webhooks/…"
            aria-label="Audit webhook URL"
            value={webhook}
            onChange={(e) => setWebhook(e.target.value)}
            className="cyber-input text-xs"
          />
          <button onClick={saveWebhook} disabled={saving === 'webhook'} className="cyber-button-solid flex-shrink-0 text-xs">
            Connect
          </button>
        </div>
      </Section>

      <Section icon={Download} title="Backup & restore" desc="Download this server's config or restore from a JSON file.">
        {backupConfig && (
          <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={backupConfig.enabled}
                onChange={(e) => saveBackupConfig({ enabled: e.target.checked })}
                className="accent-cyan-500"
              />
              Enabled
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
              Every
              <input
                type="number"
                min={1}
                max={72}
                value={backupConfig.intervalHours}
                onChange={(e) => saveBackupConfig({ intervalHours: Number(e.target.value) })}
                className="w-12 bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/[0.1] rounded px-1.5 py-0.5 text-xs text-slate-900 dark:text-white text-center"
              />
              h
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
              Max
              <input
                type="number"
                min={1}
                max={50}
                value={backupConfig.maxBackups}
                onChange={(e) => saveBackupConfig({ maxBackups: Number(e.target.value) })}
                className="w-12 bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/[0.1] rounded px-1.5 py-0.5 text-xs text-slate-900 dark:text-white text-center"
              />
              files
            </label>
          </div>
        )}
        {backupStatus && (
          <div className="flex items-center gap-4 px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
              <HardDrive size={12} aria-hidden="true" /> {backupStatus.count || 0} backups
            </span>
            {backupStatus.lastBackup && (
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400">
                <Clock size={12} aria-hidden="true" /> Last: {new Date(backupStatus.lastBackup).toLocaleString()}
              </span>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button onClick={downloadBackup} className="cyber-button flex items-center gap-1.5 text-xs">
            <Download size={12} aria-hidden="true" /> Download backup
          </button>
          <label
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.querySelector('input')?.click(); } }}
            className="cyber-button flex items-center gap-1.5 text-xs cursor-pointer"
          >
            <Upload size={12} aria-hidden="true" /> Restore…
            <input type="file" accept="application/json" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => restoreBackup(e.target.files?.[0])} />
          </label>
        </div>
        {backups.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {backups.map((b) => (
              <div key={b.filename} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.06]">
                <code className="text-xs text-cyan-700 dark:text-cyan-300 font-mono flex-1 truncate">{b.filename}</code>
                <span className="text-[10px] text-slate-500 dark:text-zinc-500">{(b.size / 1024).toFixed(1)} KB</span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-500">{new Date(b.createdAt).toLocaleDateString()}</span>
                <button
                  onClick={() => restoreFromServerBackup(b.filename)}
                  className="text-[10px] text-cyan-700 dark:text-cyan-400 hover:text-cyan-800 dark:hover:text-cyan-300 transition-colors"
                >
                  Restore
                </button>
                <button
                  onClick={() => deleteBackup(b.filename)}
                  className="text-[10px] text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 transition-colors"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section icon={LogOut} title="Danger zone" desc="The bot will leave this server. You can re-invite it later.">
        <button onClick={() => setLeaveOpen(true)} className="cyber-button-danger text-xs flex items-center gap-1.5">
          <LogOut size={12} aria-hidden="true" /> Leave server
        </button>
      </Section>

      <ConfirmModal
        open={leaveOpen}
        title="Leave server?"
        message={`EB will leave ${guild.name}. Dashboard access for this guild is lost until you invite the bot again.`}
        confirmLabel="Leave"
        variant="danger"
        onConfirm={leaveServer}
        onCancel={() => setLeaveOpen(false)}
      />
    </div>
  );
}
