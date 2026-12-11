import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogIn, LogOut, Settings, ShieldCheck, Terminal, UserRound } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { clearAuthToken } from '../services/api.js';
import { useI18n } from '../i18n.jsx';

export default function ProfileMenu({ onNavigate, developerAccess = {} }) {
  const { auth, account, discord, displayUser: me } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const canSeeDeveloper = developerAccess?.baseRole !== 'NONE' && developerAccess?.baseRole !== undefined
    || developerAccess?.role !== 'NONE' && developerAccess?.role !== undefined
    || developerAccess?.canUnlock === true;

  const avatar = !imgFailed ? (account?.avatarUrl || discord?.avatar || me?.avatar || me?.avatar_url || '') : '';
  const name = account?.displayName || account?.username || me?.username || discord?.username || t('nav.profile', 'Profile');
  const handle = account?.username ? `@${account.username}` : (discord?.username ? `@${discord.username}` : (me?.tag || ''));
  const initial = (name || '?')[0]?.toUpperCase() || 'U';

  useEffect(() => {
    setImgFailed(false);
  }, [account?.avatarUrl, discord?.avatar, me?.avatar, me?.avatar_url]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const go = (pageId, fallbackPath) => {
    setOpen(false);
    if (onNavigate) {
      onNavigate(pageId);
      return;
    }
    window.location.assign(fallbackPath);
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* ignore network issues before reload */ }
    clearAuthToken();
    window.location.replace('/login');
  };

  if (!auth?.loggedIn && !account && !me) {
    return (
      <a
        href="/login"
        aria-label={t('home.login', 'Log in')}
        title={t('home.login', 'Log in')}
        className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-300/35 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0"
      >
        <LogIn size={14} aria-hidden="true" />
        <span className="hidden sm:inline">{t('home.login', 'Log in')}</span>
      </a>
    );
  }

  return (
    <div className="relative flex-shrink-0" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('nav.profile', 'Profile')}
        title={name}
        className="inline-flex items-center gap-2 h-9 sm:h-10 px-1.5 sm:px-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-300/35 text-slate-700 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0"
      >
        {avatar ? (
          <img
            src={avatar}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover ring-1 ring-cyan-500/30 dark:ring-cyan-300/25 flex-shrink-0"
          />
        ) : (
          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/25 dark:border-cyan-300/20 flex items-center justify-center text-[11px] font-bold text-cyan-700 dark:text-cyan-200 flex-shrink-0">
            {initial}
          </span>
        )}
        <span className="hidden lg:inline text-xs font-semibold text-slate-900 dark:text-white max-w-[110px] truncate">
          {name}
        </span>
        <ChevronDown
          size={13}
          className={`hidden sm:block text-slate-500 dark:text-zinc-400 transition-transform duration-150 flex-shrink-0 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('nav.profile', 'Profile')}
          className="absolute end-0 mt-2 w-64 glass-popover overflow-hidden z-50 animate-palette-in"
          style={{ transformOrigin: 'top right' }}
        >
          <div className="px-3.5 py-3 border-b border-slate-200 dark:border-white/[0.07] flex items-center gap-3">
            {avatar ? (
              <img
                src={avatar}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-10 h-10 rounded-xl object-cover ring-1 ring-cyan-500/35 dark:ring-cyan-300/25 flex-shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-xl bg-cyan-500/15 dark:bg-cyan-400/15 border border-cyan-500/25 dark:border-cyan-300/20 flex items-center justify-center text-sm font-bold text-cyan-700 dark:text-cyan-200 flex-shrink-0">
                {initial}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{name}</p>
              {handle && (
                <p className="text-[11px] text-cyan-700 dark:text-cyan-300 truncate">{handle}</p>
              )}
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                {account
                  ? `${account.emailVerified ? t('profile.badgeVerifiedShort', 'Verified') : t('profile.badgeUnverifiedShort', 'Unverified')} · ${discord ? t('profile.badgeDcLinked', 'Discord linked') : t('profile.badgeDcNone', 'No Discord')}`
                  : (discord ? t('profile.badgeDcLinked', 'Discord linked') : t('side.connected', 'Connected'))}
              </p>
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => go('profile', '/profile')}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors text-start"
            >
              <UserRound size={14} className="text-cyan-700 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" />
              <span>{t('nav.profile', 'Profile')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => go('accountSettings', '/settings')}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors text-start"
            >
              <Settings size={14} className="text-slate-500 dark:text-zinc-400 flex-shrink-0" aria-hidden="true" />
              <span>{t('nav.accountSettings', 'Account Settings')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => go('accountSecurity', '/settings/security')}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors text-start"
            >
              <ShieldCheck size={14} className="text-slate-500 dark:text-zinc-400 flex-shrink-0" aria-hidden="true" />
              <span>{t('nav.accountSecurity', 'Account Security')}</span>
            </button>
            {canSeeDeveloper && (
              <button
                type="button"
                role="menuitem"
                onClick={() => go('developer', '/developer')}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-fuchsia-700 dark:text-fuchsia-300 hover:bg-fuchsia-500/10 transition-colors text-start"
              >
                <Terminal size={14} className="flex-shrink-0" aria-hidden="true" />
                <span>{t('nav.developer', 'Control Center')}</span>
              </button>
            )}
          </div>

          {auth?.loggedIn && (
            <div className="p-1.5 border-t border-slate-200 dark:border-white/[0.07]">
              <button
                type="button"
                role="menuitem"
                onClick={signOut}
                disabled={signingOut}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/10 transition-colors text-start disabled:opacity-50"
              >
                <LogOut size={14} className="flex-shrink-0" aria-hidden="true" />
                <span>{t('common.signOut', 'Sign out')}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
