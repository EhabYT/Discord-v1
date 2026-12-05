import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Users, Search, Crown, UserX, Clock, AlertTriangle,
  Loader2, ChevronDown, ScrollText, Trash2, User, StickyNote, RefreshCw,
  Ban, TimerReset, Type, ShieldOff, X, Plus, Pencil, Copy, MoreHorizontal,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import MemberProfile from '../components/MemberProfile.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';

function MemberAvatar({ member }) {
  return member?.avatar
    ? <img src={member.avatar} alt="" className="w-10 h-10 rounded-full object-cover ring-2 ring-cyan-500/30 flex-shrink-0" />
    : <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center text-sm font-bold text-cyan-700 dark:text-cyan-400 ring-2 ring-cyan-500/20 flex-shrink-0">
        {(member?.username || member?.displayName || '?')[0]?.toUpperCase()}
      </div>;
}

const ACTIONS = [
  { id: 'note',       label: 'Note',       icon: StickyNote,    color: 'text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 border-cyan-500/30' },
  { id: 'warn',       label: 'Warn',       icon: AlertTriangle, color: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/30' },
  { id: 'clearwarns', label: 'Del warns',  icon: Trash2,        color: 'text-red-700 dark:text-red-300 bg-red-500/10 border-red-500/30' },
  { id: 'timeout',    label: 'Timeout',    icon: Clock,         color: 'text-amber-700 dark:text-yellow-300 bg-yellow-500/10 border-yellow-500/30' },
  { id: 'untimeout',  label: 'Unmute',     icon: TimerReset,    color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30' },
  { id: 'nickname',   label: 'Nick',       icon: Type,          color: 'text-violet-700 dark:text-violet-300 bg-violet-500/10 border-violet-500/30' },
  { id: 'kick',       label: 'Kick',       icon: UserX,         color: 'text-orange-700 dark:text-orange-300 bg-orange-500/10 border-orange-500/30' },
  { id: 'softban',    label: 'Softban',    icon: ShieldOff,     color: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/30' },
  { id: 'ban',        label: 'Ban',        icon: Ban,           color: 'text-red-700 dark:text-red-300 bg-red-500/10 border-red-500/30' },
];

function ActionMenu({ member, guildId, onAction, onOpenNotes, canMod = true }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState('');
  const [reason, setReason] = useState('');
  const [nickname, setNickname] = useState('');
  const [duration, setDuration] = useState(60000);
  const [pending, setPending] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, []);

  const submit = async () => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    if (!action || action === 'note') return;
    setPending(true);
    try {
      if (action === 'clearwarns') {
        await api.delete(`/api/guild/${guildId}/members/${member.id}/warnings`);
        toast.success(`Warnings cleared for ${member.displayName || member.username}`);
      } else {
        await api.post(`/api/guild/${guildId}/members/${member.id}/action`, {
          action, reason, duration, nickname,
        });
        toast.success(`${action} applied to ${member.displayName || member.username}`);
      }
      onAction(member.id, action);
      setOpen(false); setAction(''); setReason(''); setNickname('');
    } catch (e) {
      toast.error(e.message || `Failed to ${action}`);
    }
    setPending(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} disabled={!canMod} title={canMod ? undefined : 'Mod access required'} aria-expanded={open} aria-haspopup="menu" aria-label={`Staff actions for ${member.displayName || member.username || ''}`} className="cyber-button flex items-center gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed">
        Staff <ChevronDown size={10} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute end-0 mt-2 w-64 glass-popover shadow-2xl z-30 p-3 space-y-2 animate-palette-in" role="menu" aria-label={`Staff actions for ${member.displayName || member.username}`} style={{ transformOrigin: 'top right' }}>
          <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Moderation actions">
            {ACTIONS.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.id}
                  role="menuitemradio"
                  aria-checked={action === a.id}
                  onClick={() => {
                    if (a.id === 'note') { onOpenNotes(member); setOpen(false); return; }
                    setAction(action === a.id ? '' : a.id);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-2 min-h-[32px] rounded-lg text-xs border font-medium transition-all ${
                    action === a.id ? a.color : 'text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <Icon size={10} aria-hidden="true" />{a.label}
                </button>
              );
            })}
          </div>
          {action && action !== 'note' && (
            <>
              {action === 'nickname' ? (
                <input type="text" placeholder="New nick (blank = reset)" aria-label="New nickname, blank resets" value={nickname}
                  onChange={(e) => setNickname(e.target.value)} className="cyber-input text-xs" maxLength={32} />
              ) : (
                <input type="text" placeholder="Reason (optional)" aria-label="Moderation reason" value={reason}
                  onChange={(e) => setReason(e.target.value)} className="cyber-input text-xs" />
              )}
              {action === 'timeout' && (
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} aria-label="Timeout duration" className="cyber-select text-xs">
                  <option value={60000}>1 minute</option>
                  <option value={300000}>5 minutes</option>
                  <option value={1800000}>30 minutes</option>
                  <option value={3600000}>1 hour</option>
                  <option value={86400000}>1 day</option>
                  <option value={604800000}>7 days</option>
                </select>
              )}
              <button onClick={submit} disabled={pending}
                className={`w-full text-xs py-2 min-h-[40px] rounded-lg border font-medium transition-all capitalize ${
                  ACTIONS.find((x) => x.id === action)?.color || ''
                }`}>
                {pending ? <Loader2 size={12} className="animate-spin mx-auto" aria-hidden="true" /> : (action === 'clearwarns' ? 'Confirm delete warnings' : `Confirm ${action}`)}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function DeleteConfirm({ onConfirm, title = 'Delete', confirmLabel = 'Confirm delete', className = '' }) {
  const [armed, setArmed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const click = async (e) => {
    e.stopPropagation();
    if (!armed) { setArmed(true); return; }
    setPending(true);
    try { await onConfirm(); } finally { setPending(false); setArmed(false); }
  };

  return (
    <button
      type="button"
      onClick={click}
      disabled={pending}
      title={armed ? confirmLabel : title}
      aria-label={armed ? confirmLabel : title}
      aria-live="polite"
      className={`${armed
        ? 'cyber-button-danger text-[11px] px-3 min-h-[36px]'
        : 'w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors'} ${className}`}
    >
      {pending ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : armed ? confirmLabel : <Trash2 size={13} aria-hidden="true" />}
    </button>
  );
}

function WarnCount({ count }) {
  if (!count) return null;
  const color = count >= 5 ? 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/25'
              : count >= 3 ? 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/25'
              : 'bg-yellow-500/15 text-amber-700 dark:text-yellow-400 border-yellow-500/25';
  return (
    <span className={`flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border font-semibold ${color}`}>
      <AlertTriangle size={8} /> {count}
    </span>
  );
}

function NoteCount({ count }) {
  if (!count) return null;
  return (
    <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border font-semibold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
      <StickyNote size={8} /> {count}
    </span>
  );
}

function NotesPanel({ guild, member, onClose, onChanged, canMod = true }) {
  const toast = useToast();
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    if (!guild?.id || !member?.id) return;
    setLoading(true);
    try { setNotes(await api.get(`/api/guild/${guild.id}/members/${member.id}/notes`) || []); }
    catch (e) { toast.error(e.message || 'Failed to load notes.'); }
    setLoading(false);
  }, [guild?.id, member?.id]);

  useEffect(() => { load(); }, [load]);

  const drawerRef = useRef(null);
  const previousFocusRef = useRef(null);

  // Match MemberProfile: Escape closes (unless confirm dialog is open), body scroll locks, focus restores.
  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape' && !confirmClear) {
        e.preventDefault();
        onClose?.();
      }
      if (e.key === 'Tab' && !confirmClear && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current instanceof HTMLElement && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus();
      }
    };
  }, [onClose, confirmClear]);

  const add = async () => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    if (!text.trim()) return;
    setSaving(true);
    try {
      const list = await api.post(`/api/guild/${guild.id}/members/${member.id}/notes`, { text: text.trim() });
      setNotes(list);
      setText('');
      toast.success('Note added');
      onChanged?.(member.id, list.length);
    } catch (e) { toast.error(e.message || 'Failed to add note'); }
    setSaving(false);
  };

  const remove = async (noteId) => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    try {
      const list = await api.delete(`/api/guild/${guild.id}/members/${member.id}/notes/${noteId}`);
      setNotes(list);
      toast.success('Note deleted');
      onChanged?.(member.id, list.length);
    } catch (e) { toast.error(e.message || 'Failed to delete note'); }
  };

  const clearAll = async () => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    if (!notes.length) return;
    try {
      await api.delete(`/api/guild/${guild.id}/members/${member.id}/notes`);
      setNotes([]);
      toast.success('All notes cleared');
      onChanged?.(member.id, 0);
    } catch (e) { toast.error(e.message || 'Failed to clear notes'); }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Staff notes for ${member.displayName || member.username || ''}`}
        className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#070A0F] border-s border-slate-200 dark:border-white/10 flex flex-col animate-slide-in"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/[0.06]">
          <MemberAvatar member={member} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{member.displayName || member.username}</p>
            <p className="text-[11px] text-slate-600 dark:text-zinc-400">Staff notes · @{member.username}</p>
          </div>
          <button type="button" onClick={onClose} className="cyber-icon-button" aria-label="Close notes" autoFocus><X size={16} aria-hidden="true" /></button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-white/[0.06] space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(); }}
            placeholder="Add a staff note… (Ctrl+Enter)"
            aria-label={`New staff note for ${member.displayName || member.username || ''}`}
            maxLength={500}
            rows={3}
            className="cyber-textarea"
          />
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-500 dark:text-zinc-400 tabular-nums">{text.length}/500</span>
            <button type="button" onClick={add} disabled={saving || !text.trim() || !canMod} title={canMod ? undefined : 'Mod access required'} className="cyber-button-solid flex items-center gap-1.5 text-xs disabled:opacity-50 disabled:cursor-not-allowed">
              {saving ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />} Add note
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading ? (
            [...Array(3)].map((_, i) => <div key={i} className="h-16 skeleton" />)
          ) : notes.length === 0 ? (
            <EmptyState icon={StickyNote} title="No notes yet" subtitle="Private staff notes about this member." />
          ) : notes.map((n) => (
            <div key={n.id} className="cyber-card p-3 space-y-2">
              <p className="text-sm text-slate-800 dark:text-zinc-100 whitespace-pre-wrap">{n.text}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-zinc-500">{n.mod} · {n.ts ? new Date(n.ts).toLocaleString() : '—'}</span>
                <button onClick={() => remove(n.id)} disabled={!canMod} title={canMod ? 'Delete note' : 'Mod access required'} className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed" aria-label="Delete note">
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {notes.length > 0 && (
          <div className="p-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button onClick={() => setConfirmClear(true)} disabled={!canMod} title={canMod ? undefined : 'Mod access required'} className="cyber-button-danger w-full text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
              <Trash2 size={12} aria-hidden="true" /> Clear all notes
            </button>
          </div>
        )}
      </aside>

      <ConfirmModal
        open={confirmClear}
        title="Clear all notes?"
        message={`This permanently deletes all ${notes.length} staff note(s) for ${member.displayName || member.username || 'this member'}. This cannot be undone.`}
        confirmLabel="Clear all"
        variant="danger"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => { setConfirmClear(false); clearAll(); }}
      />
    </div>
  );
}

function GroupedLog({ items, members, emptyTitle, emptySub, accent = 'yellow', onDelete }) {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(new Set());

  const grouped = React.useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.userId)) map.set(item.userId, []);
      map.get(item.userId).push(item);
    }
    for (const [, arr] of map) arr.sort((a, b) => (b.ts || b.timestamp || 0) - (a.ts || a.timestamp || 0));
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .filter(([userId]) => {
        if (!filter) return true;
        const m = members.find((x) => x.id === userId);
        const name = (m?.displayName || m?.username || userId).toLowerCase();
        return name.includes(filter.toLowerCase()) || userId.includes(filter);
      });
  }, [items, filter, members]);

  return (
    <div className="space-y-4">
      <div className="cyber-card p-3">
        <div className="relative">
          <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
          <input type="text" placeholder="Filter by username or user ID..." aria-label="Filter by username or user ID" value={filter}
            onChange={(e) => setFilter(e.target.value)} className="cyber-input ps-9" />
        </div>
      </div>
      {grouped.length === 0 ? (
        <div className="cyber-card">
          <EmptyState icon={ScrollText} title={filter ? 'Nothing matches that filter.' : emptyTitle} subtitle={emptySub} />
        </div>
      ) : (
        <div className="cyber-card overflow-hidden divide-y divide-slate-200/80 dark:divide-white/[0.04]">
          {grouped.map(([userId, rows]) => {
            const member = members.find((m) => m.id === userId);
            const name = member?.displayName || member?.username || userId;
            const isOpen = expanded.has(userId);
            return (
              <div key={userId}>
                <button
                  onClick={() => setExpanded((prev) => {
                    const next = new Set(prev);
                    next.has(userId) ? next.delete(userId) : next.add(userId);
                    return next;
                  })}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.02] transition-colors text-start"
                >
                  <MemberAvatar member={member || { username: userId }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{name}</p>
                      {accent === 'yellow' ? <WarnCount count={rows.length} /> : <NoteCount count={rows.length} />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-600 mt-0.5">{member?.username ? `@${member.username} · ` : ''}{userId}</p>
                  </div>
                  <ChevronDown size={14} className={`text-slate-500 dark:text-zinc-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="bg-slate-900/[0.02] dark:bg-white/[0.015] border-t border-slate-200/80 dark:border-white/[0.04]">
                    {rows.map((row, i) => {
                      const id = row.id || String(row.timestamp || row.ts || i);
                      return (
                        <div key={id} className="flex items-start gap-3 px-6 py-3 border-b border-slate-200/70 dark:border-white/[0.03] last:border-0">
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5 ${
                            accent === 'yellow' ? 'bg-yellow-500/10 border border-yellow-500/20 text-amber-700 dark:text-yellow-400' : 'bg-cyan-500/10 border border-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                          }`}>{i + 1}</div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-900 dark:text-white">{row.text || row.reason || <span className="text-slate-500 dark:text-zinc-600 italic">No text</span>}</p>
                            <div className="flex items-center gap-3 mt-1 flex-wrap">
                              <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-600"><User size={9} />{row.mod || row.moderator || 'Unknown'}</span>
                              <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-600"><Clock size={9} />{new Date(row.ts || row.timestamp || 0).toLocaleString()}</span>
                            </div>
                          </div>
                          {onDelete && (
                            <button onClick={() => onDelete(userId, id)} className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-500 hover:text-red-600 dark:hover:text-red-300 hover:bg-red-500/10 transition-colors flex-shrink-0" title="Delete entry" aria-label={`Delete entry for ${name}`}>
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function warningId(row, i = 0) {
  return row.id || String(row.timestamp || row.ts || i);
}

function WarningActions({ guildId, userId, warning, member, onDeleted, onEdited, onOpenNotes, onCleared, canMod = true }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState(warning.reason || '');
  const [pending, setPending] = useState('');
  const ref = useRef(null);
  const id = warningId(warning);

  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); setEditing(false); } };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, []);

  const run = async (label, fn) => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    setPending(label);
    try { await fn(); setOpen(false); }
    catch (e) { toast.error(e.message || 'Action failed'); }
    setPending('');
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} disabled={!canMod} title={canMod ? 'Warning options' : 'Mod access required'} className="cyber-icon-button disabled:opacity-40 disabled:cursor-not-allowed" aria-label="Warning options" aria-expanded={open} aria-haspopup="menu">
        <MoreHorizontal size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute end-0 mt-1 w-56 cyber-card shadow-xl z-30 p-2 space-y-1" role="menu" aria-label="Warning options">
          {editing ? (
            <div className="p-1 space-y-2">
              <input className="cyber-input text-xs" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Warning reason" />
              <div className="flex gap-1">
                <button className="cyber-button flex-1 text-[11px]" onClick={() => setEditing(false)}>Cancel</button>
                <button
                  className="cyber-button-solid flex-1 text-[11px]"
                  disabled={pending === 'edit' || !reason.trim()}
                  onClick={() => run('edit', async () => {
                    await api.patch(`/api/guild/${guildId}/members/${userId}/warnings/${id}`, { reason: reason.trim() });
                    onEdited?.(userId, id, reason.trim());
                    toast.success('Reason updated');
                    setEditing(false);
                  })}
                >Save</button>
              </div>
            </div>
          ) : (
            <>
              <button role="menuitem" className="w-full flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-lg text-xs text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06]"
                onClick={() => { setReason(warning.reason || ''); setEditing(true); }}>
                <Pencil size={12} className="text-violet-600 dark:text-violet-300 flex-shrink-0" aria-hidden="true" /> Edit reason
              </button>
              <button role="menuitem" className="w-full flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-lg text-xs text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06]"
                onClick={() => run('note', async () => {
                  const text = warning.reason ? `From warning: ${warning.reason}` : 'Note from warning';
                  await api.post(`/api/guild/${guildId}/members/${userId}/notes`, { text });
                  toast.success('Note created from warning');
                  onOpenNotes?.(member || { id: userId, username: userId });
                })}>
                <StickyNote size={12} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" /> Add as note
              </button>
              <button role="menuitem" className="w-full flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-lg text-xs text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06]"
                onClick={() => {
                  navigator.clipboard?.writeText(id).then(() => toast.success('Warning ID copied')).catch(() => {});
                  setOpen(false);
                }}>
                <Copy size={12} className="text-slate-500 dark:text-zinc-400 flex-shrink-0" aria-hidden="true" /> Copy ID
              </button>
              <button role="menuitem" className="w-full flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-lg text-xs text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06]"
                disabled={pending === 'timeout'}
                onClick={() => run('timeout', async () => {
                  await api.post(`/api/guild/${guildId}/members/${userId}/action`, {
                    action: 'timeout', duration: 600000, reason: warning.reason || 'Escalated warning',
                  });
                  toast.success('Timed out 10 minutes');
                })}>
                <Clock size={12} className="text-amber-600 dark:text-yellow-300 flex-shrink-0" aria-hidden="true" /> Timeout 10m
              </button>
              <div className="h-px bg-slate-200 dark:bg-white/[0.06] my-1" aria-hidden="true" />
              <button role="menuitem" className="w-full flex items-center gap-2 px-2 py-2 min-h-[40px] rounded-lg text-xs text-red-600 dark:text-red-300 hover:bg-red-500/10"
                disabled={pending === 'delete'}
                onClick={() => run('delete', async () => {
                  await api.delete(`/api/guild/${guildId}/members/${userId}/warnings/${id}`);
                  onDeleted?.(userId, id);
                  toast.success('Warning deleted');
                })}>
                <Trash2 size={12} /> Delete warning
              </button>
              <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10"
                disabled={pending === 'clear'}
                onClick={() => run('clear', async () => {
                  await api.delete(`/api/guild/${guildId}/members/${userId}/warnings`);
                  onCleared?.(userId);
                  toast.success('All warnings cleared');
                })}>
                <Trash2 size={12} /> Clear all for user
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function WarningsDesk({ guild, warnings, members, onDeleted, onEdited, onCleared, onClearedAll, onOpenNotes, canMod = true, canAdmin = false }) {
  const toast = useToast();
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(new Set());
  const [clearingUser, setClearingUser] = useState('');
  const [clearingAll, setClearingAll] = useState(false);
  const [armClearAll, setArmClearAll] = useState(false);
  const [armClearUser, setArmClearUser] = useState('');

  const grouped = React.useMemo(() => {
    const map = new Map();
    for (const item of warnings) {
      if (!map.has(item.userId)) map.set(item.userId, []);
      map.get(item.userId).push(item);
    }
    for (const [, arr] of map) arr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .filter(([userId]) => {
        if (!filter) return true;
        const m = members.find((x) => x.id === userId);
        const name = (m?.displayName || m?.username || userId).toLowerCase();
        return name.includes(filter.toLowerCase()) || userId.includes(filter);
      });
  }, [warnings, filter, members]);

  const total = warnings.length;
  const users = new Set(warnings.map((w) => w.userId)).size;

  const deleteOne = async (userId, row, i) => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    const id = warningId(row, i);
    try {
      await api.delete(`/api/guild/${guild.id}/members/${userId}/warnings/${id}`);
      onDeleted?.(userId, id);
      toast.success('Warning deleted');
    } catch (e) {
      toast.error(e.message || 'Failed to delete warning');
    }
  };

  const clearUser = async (userId) => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    setClearingUser(userId);
    try {
      await api.delete(`/api/guild/${guild.id}/members/${userId}/warnings`);
      onCleared?.(userId);
      toast.success('All warnings for this member deleted');
    } catch (e) {
      toast.error(e.message || 'Failed to clear warnings');
    }
    setClearingUser('');
  };

  const clearGuild = async () => {
    // Guild-wide wipe lives on DELETE /warnings, which requires Admin (3).
    if (!canAdmin) { toast.error('Admin access required.'); return; }
    setClearingAll(true);
    try {
      await api.delete(`/api/guild/${guild.id}/warnings`);
      onClearedAll?.();
      toast.success('All server warnings deleted');
    } catch (e) {
      toast.error(e.message || 'Failed to clear server warnings');
    }
    setClearingAll(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-amber-600 dark:text-yellow-400">{total}</p>
          <p className="text-xs text-slate-500 dark:text-zinc-600">Total Warnings</p>
        </div>
        <div className="cyber-card p-3 text-center">
          <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{users}</p>
          <p className="text-xs text-slate-500 dark:text-zinc-600">Members Warned</p>
        </div>
      </div>
      {total > 0 && (
        <div className="flex items-center justify-between gap-3 cyber-card px-4 py-3">
          <p className="text-xs text-slate-600 dark:text-zinc-500">Delete a single warning, clear one member, or wipe the whole list.</p>
          <button
            type="button"
            disabled={clearingAll || !canAdmin}
            title={canAdmin ? undefined : 'Admin access required'}
            onClick={() => {
              if (!armClearAll) { setArmClearAll(true); setTimeout(() => setArmClearAll(false), 4000); return; }
              setArmClearAll(false);
              clearGuild();
            }}
            className="cyber-button-danger text-xs flex items-center gap-1.5"
          >
            {clearingAll ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
            {armClearAll ? `Really delete ${total}?` : 'Delete all warnings'}
          </button>
        </div>
      )}
      <div className="cyber-card p-3">
        <div className="relative">
          <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-400 pointer-events-none" aria-hidden="true" />
          <input type="text" placeholder="Filter by username or user ID..." aria-label="Filter by username or user ID" value={filter}
            onChange={(e) => setFilter(e.target.value)} className="cyber-input ps-9" />
        </div>
      </div>
      {grouped.length === 0 ? (
        <div className="cyber-card">
          <EmptyState icon={AlertTriangle} title={filter ? 'Nothing matches that filter.' : 'No warnings recorded yet.'} subtitle="Use Staff → Warn on a member, then manage each warning here." />
        </div>
      ) : (
        <div className="cyber-card overflow-hidden divide-y divide-slate-200/80 dark:divide-white/[0.04]">
          {grouped.map(([userId, rows]) => {
            const member = members.find((m) => m.id === userId) || { id: userId, username: userId };
            const name = member.displayName || member.username || userId;
            const isOpen = expanded.has(userId);
            return (
              <div key={userId}>
                <div className="flex items-center gap-3 px-4 py-3 hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.02]">
                  <button
                    className="flex-1 flex items-center gap-3 text-start min-w-0"
                    onClick={() => setExpanded((prev) => {
                      const next = new Set(prev);
                      next.has(userId) ? next.delete(userId) : next.add(userId);
                      return next;
                    })}
                  >
                    <MemberAvatar member={member} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{name}</p>
                        <WarnCount count={rows.length} />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-600 mt-0.5">{member.username ? `@${member.username}` : userId}</p>
                    </div>
                    <ChevronDown size={14} className={`text-slate-500 dark:text-zinc-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <button onClick={() => onOpenNotes(member)} className="cyber-icon-button" title="Notes">
                    <StickyNote size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={clearingUser === userId || !canMod}
                    title={canMod ? 'Delete all warnings for this member' : 'Mod access required'}
                    onClick={() => {
                      if (armClearUser !== userId) {
                        setArmClearUser(userId);
                        setTimeout(() => setArmClearUser((cur) => (cur === userId ? '' : cur)), 4000);
                        return;
                      }
                      setArmClearUser('');
                      clearUser(userId);
                    }}
                    className="cyber-button-danger text-[10px] px-2 py-1 flex items-center gap-1"
                  >
                    {clearingUser === userId ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                    {armClearUser === userId ? 'Sure?' : 'Clear'}
                  </button>
                </div>
                {isOpen && (
                  <div className="bg-slate-900/[0.02] dark:bg-white/[0.015] border-t border-slate-200/80 dark:border-white/[0.04]">
                    {rows.map((row, i) => (
                      <div key={warningId(row, i)} className="flex items-start gap-3 px-6 py-3 border-b border-slate-200/70 dark:border-white/[0.03] last:border-0">
                        <div className="w-5 h-5 rounded-full bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-[10px] font-bold text-amber-700 dark:text-yellow-400 flex-shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-900 dark:text-white">{row.reason || <span className="text-slate-500 dark:text-zinc-500 italic">No reason</span>}</p>
                            <div className="flex items-center gap-3 mt-1 flex-wrap">
                              <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-500"><User size={9} aria-hidden="true" />{row.moderator || 'Unknown'}</span>
                              <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-500"><Clock size={9} aria-hidden="true" />{row.timestamp ? new Date(row.timestamp).toLocaleString() : '—'}</span>
                              {row.id && <span className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">{row.id}</span>}
                            </div>
                          </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <DeleteConfirm
                            title="Delete this warning"
                            confirmLabel="Delete?"
                            onConfirm={() => deleteOne(userId, row, i)}
                          />
                          <WarningActions
                            guildId={guild.id}
                            userId={userId}
                            warning={row}
                            member={member}
                            onDeleted={onDeleted}
                            onEdited={onEdited}
                            onOpenNotes={onOpenNotes}
                            onCleared={onCleared}
                            canMod={canMod}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MemberRow({ member, guildId, warnCount, noteCount, onAction, onOpenNotes, onOpenProfile, index, canMod = true }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.02] transition-colors group"
      style={{ animationDelay: `${Math.min(index, 20) * 25}ms` }}
    >
      <button type="button" onClick={() => onOpenProfile?.(member)} className="flex-shrink-0" title="Open profile">
        <MemberAvatar member={member} />
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => onOpenProfile?.(member)} className="text-sm font-semibold text-slate-900 dark:text-white truncate hover:text-cyan-700 dark:hover:text-cyan-200 text-start">
            {member.displayName || member.username}
          </button>
          {member.isStaff && (
            <span className="flex-shrink-0 flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/10 text-amber-700 dark:text-yellow-400 border border-yellow-500/20">
              <Crown size={8} /> Staff
            </span>
          )}
          {member.timedOut && <span className="cyber-badge-yellow">Timed out</span>}
          <WarnCount count={warnCount} />
          <NoteCount count={noteCount} />
        </div>
        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
          <span className="text-[11px] text-slate-500 dark:text-zinc-500">@{member.username}</span>
          {member.highestRole && <span className="text-[11px] text-slate-600 dark:text-zinc-400">{member.highestRole}</span>}
          <span className="text-[11px] text-slate-500 dark:text-zinc-500">{member.roles} role{member.roles !== 1 ? 's' : ''}</span>
          {member.joinedAt && <span className="text-[11px] text-slate-500 dark:text-zinc-500">Joined {new Date(member.joinedAt).toLocaleDateString()}</span>}
        </div>
      </div>
      <div className="flex-shrink-0 flex items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 md:group-focus-visible:opacity-100 transition-opacity">
        <button onClick={() => onOpenNotes(member)} className="cyber-icon-button" title="Staff notes" aria-label={`Staff notes for ${member.displayName || member.username || ''}`}><StickyNote size={14} aria-hidden="true" /></button>
        <ActionMenu member={member} guildId={guildId} onAction={onAction} onOpenNotes={onOpenNotes} canMod={canMod} />
      </div>
    </div>
  );
}

export default function Members({ guild, permLevel = 0 }) {
  const toast = useToast();
  // Reads are open (level 0); all member actions/notes/warnings need Mod (2),
  // role assignment and the guild-wide warning wipe need Admin (3).
  const canMod = permLevel >= 2;
  const canAdmin = permLevel >= 3;
  const [tab, setTab] = useState('members');
  const [members, setMembers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [membersError, setMembersError] = useState('');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const membersRequestRef = useRef(0);
  const [warnCounts, setWarnCounts] = useState({});
  const [noteCounts, setNoteCounts] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [notes, setNotes] = useState([]);
  const [notesMember, setNotesMember] = useState(null);
  const [profileMember, setProfileMember] = useState(null);

  const loadMembers = useCallback(async (q = '') => {
    if (!guild?.id) return;
    const term = String(q || '').trim();
    const requestId = ++membersRequestRef.current;
    setMembersError('');
    if (term) {
      setSearching(true);
      setLoading(false);
    } else {
      setSearching(false);
      setLoading(true);
    }
    try {
      const data = await api.get(`/api/guild/${guild.id}/members${term ? `?q=${encodeURIComponent(term)}` : ''}`);
      if (requestId === membersRequestRef.current) setMembers(Array.isArray(data) ? data : []);
    } catch (error) {
      if (requestId === membersRequestRef.current) {
        setMembersError(error?.message || 'Could not load members. Check your connection and try again.');
      }
    } finally {
      if (requestId === membersRequestRef.current) {
        setLoading(false);
        setSearching(false);
      }
    }
  }, [guild?.id]);

  const loadMeta = useCallback(async () => {
    if (!guild?.id) return;
    try {
      const [w, n, s] = await Promise.all([
        api.get(`/api/guild/${guild.id}/warnings`).catch(() => []),
        api.get(`/api/guild/${guild.id}/notes`).catch(() => []),
        api.get(`/api/guild/${guild.id}/members?staff=1`).catch(() => []),
      ]);
      setWarnings(w || []);
      setNotes(n || []);
      setStaff(s || []);
      const wc = {}; const nc = {};
      for (const item of (w || [])) wc[item.userId] = (wc[item.userId] || 0) + 1;
      for (const item of (n || [])) nc[item.userId] = (nc[item.userId] || 0) + 1;
      setWarnCounts(wc);
      setNoteCounts(nc);
    } catch { /* ignore */ }
  }, [guild?.id]);

  useEffect(() => { loadMeta(); }, [loadMeta]);
  useEffect(() => {
    if (!guild?.id) return undefined;
    // Invalidate any request for an older search as soon as the input changes,
    // not only after the debounce timer starts the next request.
    membersRequestRef.current += 1;
    if (!query.trim()) {
      loadMembers('');
      return undefined;
    }
    setMembersError('');
    setSearching(true);
    const timer = setTimeout(() => loadMembers(query), 350);
    return () => clearTimeout(timer);
  }, [query, guild?.id, loadMembers]);

  const handleAction = (userId, action) => {
    if (['kick', 'ban', 'softban'].includes(action)) {
      setMembers((m) => m.filter((mb) => mb.id !== userId));
      setStaff((m) => m.filter((mb) => mb.id !== userId));
    }
    if (action === 'warn') setWarnCounts((prev) => ({ ...prev, [userId]: (prev[userId] || 0) + 1 }));
    if (action === 'clearwarns') {
      setWarnCounts((prev) => ({ ...prev, [userId]: 0 }));
      setWarnings((prev) => prev.filter((w) => w.userId !== userId));
    }
    if (action === 'timeout') {
      setMembers((m) => m.map((x) => x.id === userId ? { ...x, timedOut: true } : x));
      setStaff((m) => m.map((x) => x.id === userId ? { ...x, timedOut: true } : x));
    }
    if (action === 'untimeout') {
      setMembers((m) => m.map((x) => x.id === userId ? { ...x, timedOut: false } : x));
      setStaff((m) => m.map((x) => x.id === userId ? { ...x, timedOut: false } : x));
    }
  };

  const onNoteChanged = (userId, count) => {
    setNoteCounts((prev) => ({ ...prev, [userId]: count }));
    loadMeta();
  };

  const deleteWarning = (userId, wid) => {
    setWarnings((prev) => prev.filter((w) => !(w.userId === userId && (w.id || String(w.timestamp)) === wid)));
    setWarnCounts((prev) => ({ ...prev, [userId]: Math.max(0, (prev[userId] || 1) - 1) }));
  };

  const editWarning = (userId, wid, reason) => {
    setWarnings((prev) => prev.map((w) => (
      w.userId === userId && (w.id || String(w.timestamp)) === wid ? { ...w, reason } : w
    )));
  };

  const clearWarnings = (userId) => {
    setWarnings((prev) => prev.filter((w) => w.userId !== userId));
    setWarnCounts((prev) => ({ ...prev, [userId]: 0 }));
  };

  const clearAllWarnings = () => {
    setWarnings([]);
    setWarnCounts({});
  };

  const deleteNote = async (userId, noteId) => {
    if (!canMod) { toast.error('Mod access required.'); return; }
    try {
      await api.delete(`/api/guild/${guild.id}/members/${userId}/notes/${noteId}`);
      setNotes((prev) => prev.filter((n) => !(n.userId === userId && n.id === noteId)));
      setNoteCounts((prev) => ({ ...prev, [userId]: Math.max(0, (prev[userId] || 1) - 1) }));
      toast.success('Note deleted');
    } catch (e) { toast.error(e.message || 'Failed to delete note'); }
  };

  if (!guild) return <div className="p-6 text-slate-600 dark:text-zinc-400 text-sm">Select a server first.</div>;

  const tabs = [
    { id: 'members', label: 'Members', icon: Users },
    { id: 'staff', label: 'Staff', icon: Crown },
    { id: 'notes', label: 'Notes', icon: StickyNote },
    { id: 'warnings', label: 'Warnings', icon: AlertTriangle },
  ];

  const list = tab === 'staff' ? staff : members;

  return (
    <div className="page-shell-sm">
      <PageHeader
        icon={Users}
        title="Members"
        crumb={guild.name}
        subtitle={`Staff tools, notes and moderation in ${guild.name}`}
      />

      {!canMod && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300/80 flex items-center gap-1.5" role="note">Read-only access — Mod level or higher is required for staff actions.</p>
      )}

      <div className="seg-tabs mb-1" role="group" aria-label="Member views">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={tab === id ? 'seg-tab-active' : 'seg-tab'}
          >
            <Icon size={14} /> {label}
            {id === 'warnings' && warnings.length > 0 && (
              <span className="cyber-badge-yellow">{warnings.length}</span>
            )}
            {id === 'notes' && notes.length > 0 && (
              <span className="cyber-badge-cyan">{notes.length}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'warnings' && (
        <WarningsDesk
          guild={guild}
          warnings={warnings}
          members={[...members, ...staff]}
          onDeleted={deleteWarning}
          onEdited={editWarning}
          onCleared={clearWarnings}
          onClearedAll={clearAllWarnings}
          onOpenNotes={setNotesMember}
          canMod={canMod}
          canAdmin={canAdmin}
        />
      )}

      {tab === 'notes' && (
        <GroupedLog
          items={notes}
          members={[...members, ...staff]}
          emptyTitle="No staff notes yet."
          emptySub="Open a member and add a private note."
          accent="cyan"
          onDelete={deleteNote}
        />
      )}

      {(tab === 'members' || tab === 'staff') && (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="cyber-card p-3 text-center">
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">{guild.memberCount?.toLocaleString() || members.length}</p>
              <p className="text-xs text-slate-600 dark:text-zinc-400">Total Members</p>
            </div>
            <div className="cyber-card p-3 text-center">
              <p className="text-xl font-bold text-amber-600 dark:text-yellow-400 tabular-nums">{staff.length || members.filter((m) => m.isStaff).length}</p>
              <p className="text-xs text-slate-600 dark:text-zinc-400">Staff</p>
            </div>
            <div className="cyber-card p-3 text-center">
              <p className="text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">{Object.values(noteCounts).reduce((a, b) => a + b, 0)}</p>
              <p className="text-xs text-slate-600 dark:text-zinc-400">Notes</p>
            </div>
          </div>

          {tab === 'members' && (
            <div className="cyber-card p-3 mb-4">
              <div className="relative">
                <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-zinc-500" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search by username, display name, or user ID..."
                  aria-label="Search members"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="cyber-input ps-9"
                />
                {searching && <Loader2 size={14} className="absolute end-3 top-1/2 -translate-y-1/2 text-cyan-600 dark:text-cyan-400 animate-spin" aria-hidden="true" />}
                {searching && <span className="sr-only" role="status">Searching members…</span>}
              </div>
            </div>
          )}

          {membersError && tab === 'members' && (
            <div className="cyber-warning flex items-center justify-between gap-3" role="alert">
              <p className="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">{membersError}</p>
              <button
                type="button"
                onClick={() => loadMembers(query)}
                disabled={loading || searching}
                className="cyber-button flex items-center gap-1.5 text-xs flex-shrink-0"
              >
                <RefreshCw size={12} aria-hidden="true" /> Retry
              </button>
            </div>
          )}

          {loading && tab === 'members' ? (
            <div className="space-y-2" role="status" aria-label="Loading members">
              {[...Array(6)].map((_, i) => <div key={i} className="h-16 skeleton" aria-hidden="true" />)}
            </div>
          ) : list.length === 0 ? (
            <div className="cyber-card">
              <EmptyState
                icon={tab === 'staff' ? Crown : Users}
                title={tab === 'staff' ? 'No staff found' : membersError ? 'Members could not be loaded' : (query ? 'No members found' : 'No members to show')}
                subtitle={tab === 'staff' ? 'Members with Manage Messages appear here.' : membersError ? 'Retry the request, or check your connection.' : query ? 'Try a different name or ID.' : 'Members will appear here when the server list loads.'}
                action={tab === 'members' && query && !membersError ? (
                  <button type="button" onClick={() => setQuery('')} className="cyber-button text-xs">Clear search</button>
                ) : undefined}
              />
            </div>
          ) : (
            <div className="cyber-card overflow-hidden">
              <div className="divide-y divide-slate-200/80 dark:divide-white/[0.04]">
                {list.map((member, i) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    guildId={guild.id}
                    warnCount={warnCounts[member.id]}
                    noteCount={noteCounts[member.id]}
                    onAction={handleAction}
                    onOpenNotes={setNotesMember}
                    onOpenProfile={setProfileMember}
                    index={i}
                    canMod={canMod}
                  />
                ))}
              </div>
              <div className="px-4 py-2.5 border-t border-slate-200 dark:border-white/5 bg-slate-900/[0.02] dark:bg-white/[0.02]">
                <p className="text-[11px] text-slate-600 dark:text-zinc-400" role={searching && tab === 'members' ? 'status' : undefined} aria-live={searching && tab === 'members' ? 'polite' : undefined}>
                  {membersError && tab === 'members' && members.length > 0
                    ? (query.trim() ? 'Search failed — showing the previous results.' : 'Refresh failed — showing the previous member list.')
                    : searching && tab === 'members'
                      ? `Searching for “${query.trim()}”…`
                      : <>Showing {list.length} {tab === 'staff' ? 'staff' : `member${list.length !== 1 ? 's' : ''}`}{tab === 'members' && query ? ` matching “${query.trim()}”` : tab === 'members' ? ' (up to 50)' : ''}</>}
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {profileMember && (
        <MemberProfile
          guild={guild}
          member={profileMember}
          onClose={() => setProfileMember(null)}
          onOpenNotes={(m) => { setProfileMember(null); setNotesMember(m); }}
        />
      )}

      {notesMember && (
        <NotesPanel
          guild={guild}
          member={notesMember}
          onClose={() => setNotesMember(null)}
          onChanged={onNoteChanged}
          canMod={canMod}
        />
      )}
    </div>
  );
}
