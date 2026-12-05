import React, { useEffect, useRef, useState } from 'react';
import { Check, Languages } from 'lucide-react';
import clsx from 'clsx';
import { useI18n } from '../i18n.jsx';

// Premium language switcher: globe button + glass popover listing every
// registered locale with its native name. Replaces the old binary EN⇄AR
// toggle now that six locales exist.
export default function LanguageMenu({ className = '' }) {
  const { locale, locales, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const popRef = useRef(null);
  const triggerRef = useRef(null);
  const active = locales.find((l) => l.id === locale) || locales[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    const onPointer = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open ]);

  return (
    <div className={clsx('relative', className)} ref={popRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t('common.language', 'Language')}: ${active.native}`}
        title={active.native}
        className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 hover:text-cyan-700 dark:hover:text-cyan-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:border-cyan-500/40 dark:hover:border-cyan-300/35 transition-colors"
      >
        <Languages size={15} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={t('common.language', 'Language')}
          className="glass-popover absolute end-0 top-full mt-2 w-52 p-1.5 z-50 animate-palette-in"
        >
          <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-zinc-400" aria-hidden="true">
            {t('common.language', 'Language')}
          </p>
          {locales.map((l) => {
            const selected = l.id === locale;
            return (
              <button
                key={l.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  setLocale(l.id);
                  setOpen(false);
                  requestAnimationFrame(() => triggerRef.current?.focus());
                }}
                className={clsx(
                  'w-full flex items-center gap-2.5 px-2.5 py-2.5 min-h-[48px] rounded-xl text-start text-xs transition-all border border-transparent',
                  selected
                    ? 'bg-cyan-500/10 dark:bg-cyan-400/[0.09] border-cyan-500/30 dark:border-cyan-300/20 text-cyan-800 dark:text-cyan-100'
                    : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.05] hover:border-slate-200 dark:hover:border-white/[0.06]'
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold truncate">{l.native}</span>
                  <span className="block text-[10px] text-slate-500 dark:text-zinc-400">{l.name}</span>
                </span>
                {selected && <Check size={13} className="text-cyan-600 dark:text-cyan-300 flex-shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
