import React from 'react';

const BADGE_STYLES = {
  cyan:   'bg-cyan-500/[0.12]   text-cyan-200   border-cyan-500/25',
  green:  'bg-emerald-500/[0.12] text-emerald-200 border-emerald-500/25',
  yellow: 'bg-amber-500/[0.12] text-amber-200 border-amber-500/25',
  red:    'bg-red-500/[0.12]    text-red-200    border-red-500/25',
  purple: 'bg-purple-500/[0.12] text-purple-200 border-purple-500/25',
};

const ICON_STYLES = {
  cyan:   'bg-cyan-400/12 border-cyan-300/25 text-cyan-200',
  green:  'bg-emerald-400/12 border-emerald-300/25 text-emerald-200',
  yellow: 'bg-amber-400/12 border-amber-300/25 text-amber-200',
  red:    'bg-red-400/12 border-red-300/25 text-red-200',
  purple: 'bg-purple-400/12 border-purple-300/25 text-purple-200',
};

export default function PageHeader({
  icon: Icon,
  iconColor,
  iconBg,
  accentColor = 'cyan',
  title,
  subtitle,
  description,
  badge,
  badgeColor = 'cyan',
  crumb,
  children,
}) {
  const iconStyle = ICON_STYLES[accentColor] || ICON_STYLES.cyan;
  const resolvedIconClasses = `${iconBg || ''} ${iconColor || ''}`.trim() || iconStyle;
  const resolvedSubtitle = subtitle || description;

  return (
    <div className="glass-panel p-4 sm:p-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {Icon && (
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center border flex-shrink-0 ${resolvedIconClasses}`}>
              <Icon size={20} aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            {crumb && (
              <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400 mb-0.5 truncate font-semibold">{crumb}</p>
            )}
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-[1.4rem] font-bold text-white leading-tight tracking-tight break-words">
                {title}
              </h1>
              {badge && (
                <span className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold tracking-wide tabular-nums whitespace-nowrap ${BADGE_STYLES[badgeColor] || BADGE_STYLES.cyan}`}>
                  {badge}
                </span>
              )}
            </div>
            {resolvedSubtitle && (
              <p className="text-zinc-400 text-xs mt-1 leading-relaxed max-w-2xl break-words">{resolvedSubtitle}</p>
            )}
          </div>
        </div>

        {children && (
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap w-full sm:w-auto [&>button]:min-h-[40px] [&>button]:whitespace-nowrap [&>a]:min-h-[40px] [&>a]:inline-flex [&>a]:items-center [&>a]:whitespace-nowrap">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
