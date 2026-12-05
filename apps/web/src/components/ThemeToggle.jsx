import React from 'react';
import { Moon, Sun } from 'lucide-react';
import clsx from 'clsx';
import { useTheme } from '../theme.jsx';
import { useI18n } from '../i18n.jsx';

export default function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useI18n();

  const label = isDark
    ? t('theme.switchToLight', 'Switch to light mode')
    : t('theme.switchToDark', 'Switch to dark mode');

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={!isDark}
      title={label}
      className={clsx(
        'h-9 sm:h-10 flex items-center justify-center rounded-xl border transition-colors whitespace-nowrap shrink-0',
        'border-slate-200/80 dark:border-white/10',
        'bg-white/80 dark:bg-white/[0.04]',
        'text-slate-700 dark:text-zinc-300',
        'hover:text-cyan-700 dark:hover:text-cyan-200',
        'hover:bg-slate-100 dark:hover:bg-white/[0.08]',
        'hover:border-cyan-500/40 dark:hover:border-cyan-300/35',
        showLabel ? 'px-3 gap-2 text-xs font-medium' : 'w-9 sm:w-10',
        className
      )}
    >
      {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
      {showLabel && <span>{isDark ? t('theme.light', 'Light') : t('theme.dark', 'Dark')}</span>}
    </button>
  );
}
