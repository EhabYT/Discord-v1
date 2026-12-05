import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import clsx from 'clsx';

const COLORS = {
  cyan:   {
    icon: 'text-cyan-700 dark:text-cyan-300',
    iconBg: 'linear-gradient(135deg, rgba(34,211,238,0.22), rgba(56,189,248,0.08))',
    iconBorder: 'rgba(6,182,212,0.34)',
    iconGlow: '0 0 20px rgba(34,211,238,0.22)',
    accent: 'rgba(34,211,238,0.1)',
  },
  green:  {
    icon: 'text-emerald-700 dark:text-green-300',
    iconBg: 'linear-gradient(135deg, rgba(34,197,94,0.22), rgba(16,185,129,0.08))',
    iconBorder: 'rgba(22,163,74,0.34)',
    iconGlow: '0 0 20px rgba(34,197,94,0.22)',
    accent: 'rgba(34,197,94,0.09)',
  },
  yellow: {
    icon: 'text-amber-700 dark:text-yellow-300',
    iconBg: 'linear-gradient(135deg, rgba(234,179,8,0.22), rgba(245,158,11,0.08))',
    iconBorder: 'rgba(217,119,6,0.34)',
    iconGlow: '0 0 20px rgba(234,179,8,0.22)',
    accent: 'rgba(234,179,8,0.09)',
  },
  purple: {
    icon: 'text-purple-700 dark:text-purple-300',
    iconBg: 'linear-gradient(135deg, rgba(168,85,247,0.22), rgba(129,140,248,0.08))',
    iconBorder: 'rgba(147,51,234,0.34)',
    iconGlow: '0 0 20px rgba(168,85,247,0.22)',
    accent: 'rgba(168,85,247,0.09)',
  },
  red:    {
    icon: 'text-red-700 dark:text-red-300',
    iconBg: 'linear-gradient(135deg, rgba(239,68,68,0.22), rgba(244,63,94,0.08))',
    iconBorder: 'rgba(220,38,38,0.34)',
    iconGlow: '0 0 20px rgba(239,68,68,0.22)',
    accent: 'rgba(239,68,68,0.09)',
  },
  blue:   {
    icon: 'text-blue-700 dark:text-blue-300',
    iconBg: 'linear-gradient(135deg, rgba(59,130,246,0.22), rgba(56,189,248,0.08))',
    iconBorder: 'rgba(37,99,235,0.34)',
    iconGlow: '0 0 20px rgba(59,130,246,0.22)',
    accent: 'rgba(59,130,246,0.09)',
  },
};

export default function StatCard({ icon: Icon, label, value, sub, color = 'cyan', trend, onClick, className = '' }) {
  const c = COLORS[color] || COLORS.cyan;
  const Tag = onClick ? 'button' : 'div';
  // Truncated values (large counts, latency JSX) need a hover tooltip so the
  // full number stays discoverable for sighted users and screen readers.
  const valueText = typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={clsx(
        'glass-panel p-4 flex items-center gap-3.5 animate-fade-in w-full text-start relative overflow-hidden group',
        onClick && 'cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40 dark:hover:border-cyan-300/35 active:scale-[0.99]',
        className
      )}
    >
      <div
        className="absolute top-0 end-0 w-24 h-24 rounded-full pointer-events-none transition-opacity group-hover:opacity-100 opacity-70"
        style={{ background: `radial-gradient(circle at top right, ${c.accent} 0%, transparent 70%)` }}
        aria-hidden="true"
      />

      {Icon && (
        <div
          className={clsx('relative w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border', c.icon)}
          style={{
            background: c.iconBg,
            borderColor: c.iconBorder,
          }}
        >
          <Icon size={19} aria-hidden="true" />
        </div>
      )}

      <div className="min-w-0 flex-1 relative">
        <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-[0.12em]">{label}</p>
        <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 truncate leading-tight tabular-nums tracking-tight" title={valueText}>{value ?? '—'}</p>
        {sub && <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 truncate" title={typeof sub === 'string' ? sub : undefined}>{sub}</p>}
      </div>

      {trend && (
        <div className={clsx(
          'flex items-center gap-1 text-xs font-bold flex-shrink-0 relative px-2 py-1 rounded-lg border',
          trend.positive
            ? 'text-emerald-700 dark:text-green-300 border-emerald-500/30 dark:border-green-400/20 bg-emerald-500/[0.08]'
            : 'text-red-700 dark:text-red-300 border-red-500/30 dark:border-red-400/20 bg-red-500/[0.08]'
        )}>
          {trend.positive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          {trend.value}
        </div>
      )}
    </Tag>
  );
}
