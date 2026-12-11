import React, { useState } from 'react';
import {
  ArrowRight, CheckCircle2, FolderGit2, Layers, LayoutGrid, ShieldCheck, AlertTriangle, Terminal, Search, X,
} from 'lucide-react';
import {
  STACK_LAYERS, RESILIENT_CORE, resolveLayerStatus,
  ALL_ARCHITECTURE_TIERS, resolveLayerIdFromSearch, filterArchitectureTiers,
} from '../lib/architectureStack.js';
import { useI18n } from '../i18n.jsx';
import CopyButton from './CopyButton.jsx';

const ALL_TIERS = ALL_ARCHITECTURE_TIERS;

function StatusBadge({ status }) {
  const isOk = status.state === 'operational';
  const isWarn = status.state === 'degraded' || status.state === 'fallback';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${
        isOk
          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
          : isWarn
            ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
            : 'border-cyan-500/35 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
      }`}
    >
      {isOk ? (
        <CheckCircle2 size={12} aria-hidden="true" />
      ) : isWarn ? (
        <AlertTriangle size={12} aria-hidden="true" />
      ) : (
        <ShieldCheck size={12} aria-hidden="true" />
      )}
      {status.label}
    </span>
  );
}

export default function ArchitectureStack({ health = null, snapshot = null, onNavigate, onExplore }) {
  const { t } = useI18n();
  const isExplorerPage = typeof window !== 'undefined' && window.location.pathname === '/architecture';
  const [selectedId, setSelectedId] = useState(() => (
    typeof window !== 'undefined' ? resolveLayerIdFromSearch(window.location.search) : 'frontend'
  ));
  const [viewMode, setViewMode] = useState('stack');
  const [matrixQuery, setMatrixQuery] = useState('');
  const [matrixFilter, setMatrixFilter] = useState('all');

  const selectLayer = (id) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.location.pathname === '/architecture') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('layer', id);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        /* ignore history errors */
      }
    }
  };

  const activeLayer = ALL_TIERS.find((l) => l.id === selectedId) || STACK_LAYERS[0];
  const activeIndex = ALL_TIERS.findIndex((l) => l.id === activeLayer.id);
  const activeStatus = resolveLayerStatus(activeLayer.id, snapshot, health);
  const pathChecks = snapshot?.stack?.pathChecks || null;
  const filteredTiers = filterArchitectureTiers(matrixQuery, matrixFilter, snapshot, health);
  const operationalTierCount = ALL_TIERS.filter((tier) => resolveLayerStatus(tier.id, snapshot, health).state === 'operational').length;
  const standbyTierCount = ALL_TIERS.length - operationalTierCount;
  const stepLayer = (delta) => {
    const nextIdx = (activeIndex + delta + ALL_TIERS.length) % ALL_TIERS.length;
    selectLayer(ALL_TIERS[nextIdx].id);
  };

  return (
    <section
      id="architecture-stack"
      aria-labelledby="arch-stack-heading"
      className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 scroll-mt-24"
    >
      <div className="mb-5 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="cyber-label mb-1.5">{t('arch.eyebrow', 'Full-Stack Architecture')}</p>
          <h2 id="arch-stack-heading" className="text-2xl font-bold text-slate-900 dark:text-white [text-wrap:balance]">
            {t('arch.title', 'What "Frontend" Actually Means in EB BOT')}
          </h2>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-400 inline-flex items-center gap-1.5 tabular-nums me-1">
            <Layers size={14} className="text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            {t('arch.layerCount', '12 integrated layers · Click any tier')}
          </span>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] p-0.5" role="group" aria-label={t('arch.viewToggle', 'Architecture view mode')}>
            <button
              type="button"
              onClick={() => setViewMode('stack')}
              aria-pressed={viewMode === 'stack'}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'stack'
                  ? 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers size={12} aria-hidden="true" />
              {t('arch.viewCylinder', '3D Stack')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              aria-pressed={viewMode === 'matrix'}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid size={12} aria-hidden="true" />
              {t('arch.viewMatrix', 'Full-Stack Matrix')}
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'matrix' ? (
        <div className="glass-panel p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-200 dark:border-white/[0.08] pb-3">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{t('arch.actuallyMeans', 'Actually Means')} — 12 + 1 {t('arch.resilientBase', 'Disaster-Ready Core')}</p>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{t('arch.inspectHint', 'Every ring maps directly to live code and configs in this monorepo.')}</p>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {snapshot?.stack?.verifiedLayers ?? STACK_LAYERS.length}/{STACK_LAYERS.length} {t('sys.operational', 'Operational')}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" aria-hidden="true" />
              <input
                type="search"
                value={matrixQuery}
                onChange={(e) => setMatrixQuery(e.target.value)}
                placeholder={t('arch.searchPlaceholder', 'Search layer, file path, module, or command…')}
                aria-label={t('arch.searchPlaceholder', 'Search layer, file path, module, or command…')}
                className="cyber-input w-full ps-9 pe-8 py-1.5 text-xs"
              />
              {matrixQuery && (
                <button
                  type="button"
                  onClick={() => setMatrixQuery('')}
                  aria-label={t('cmdlog.clearSearch', 'Clear search')}
                  className="absolute end-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label={t('arch.filterGroupAria', 'Filter stack layers')}>
              <button
                type="button"
                onClick={() => setMatrixFilter('all')}
                aria-pressed={matrixFilter === 'all'}
                className={`eb-filter-pill ${matrixFilter === 'all' ? 'is-active' : ''}`}
              >
                {t('arch.filterAll', 'All')} ({ALL_TIERS.length})
              </button>
              <button
                type="button"
                onClick={() => setMatrixFilter('operational')}
                aria-pressed={matrixFilter === 'operational'}
                className={`eb-filter-pill ${matrixFilter === 'operational' ? 'is-active' : ''}`}
              >
                {t('arch.filterOperational', 'Operational')} ({operationalTierCount})
              </button>
              <button
                type="button"
                onClick={() => setMatrixFilter('standby')}
                aria-pressed={matrixFilter === 'standby'}
                className={`eb-filter-pill ${matrixFilter === 'standby' ? 'is-active' : ''}`}
              >
                {t('arch.filterAttention', 'Ready / Standby')} ({standbyTierCount})
              </button>
            </div>
          </div>

          {filteredTiers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('arch.noMatches', 'No matching stack layers')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMatrixQuery('');
                  setMatrixFilter('all');
                }}
                className="cyber-button text-xs px-3.5 py-1.5 mt-3"
              >
                {t('arch.resetFilters', 'Reset filters')}
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTiers.map((tier) => {
                const tierStatus = resolveLayerStatus(tier.id, snapshot, health);
                const isCore = tier.id === 'core';
                const labelText = isCore
                  ? t('arch.resilientBase', tier.label)
                  : t(`arch.layer.${tier.id}.label`, tier.label);
                const isActive = tier.id === activeLayer.id;
                const verifiedCount = pathChecks
                  ? tier.paths.filter((p) => pathChecks[p] === true).length
                  : tier.paths.length;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      selectLayer(tier.id);
                      setViewMode('stack');
                    }}
                    className={`text-start rounded-2xl border p-4 transition-all hover:border-cyan-500/45 dark:hover:border-cyan-300/40 bg-white/75 dark:bg-white/[0.025] flex flex-col justify-between gap-3 ${
                      isActive ? 'border-cyan-500/60 dark:border-cyan-300/60 shadow-sm' : 'border-slate-200/90 dark:border-white/[0.08]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 tabular-nums">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: tier.accent }} aria-hidden="true" />
                          {isCore ? 'CORE' : `${String(tier.order).padStart(2, '0')}`}
                        </span>
                        <StatusBadge status={tierStatus} />
                      </div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{labelText}</p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                        {t(`arch.layer.${tier.id}.summary`, tier.summary)}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {tier.command && (
                        <code className="block font-mono text-[10px] px-2 py-1 rounded border border-cyan-500/20 bg-cyan-500/[0.06] text-cyan-900 dark:text-cyan-200 truncate">
                          $ {tier.command}
                        </code>
                      )}
                      {tier.paths.slice(0, 2).map((p) => (
                        <code key={p} className="block font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-[#080C12] text-slate-700 dark:text-cyan-100 truncate">
                          {p}
                        </code>
                      ))}
                      <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums pt-0.5">
                        {verifiedCount}/{tier.paths.length} {t('arch.pathsVerified', 'paths verified')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="grid lg:grid-cols-[minmax(300px,430px)_1fr] gap-5 items-stretch">
        {/* 3D Cylindrical Stack Pillar modeled after the reference visual */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 dark:border-white/10 bg-[#0A0C12] px-5 pt-5 pb-7 shadow-2xl flex flex-col items-center">
          {/* Warm atmospheric top glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full blur-3xl opacity-35"
            style={{ background: 'radial-gradient(circle, #FACC15 0%, rgba(234,179,8,0.15) 60%, transparent 100%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-6 -left-16 w-48 h-48 rounded-full blur-3xl opacity-20"
            style={{ background: 'radial-gradient(circle, #F97316 0%, transparent 70%)' }}
          />

          {/* Reference "Actually Means" header badge */}
          <div className="relative z-10 w-full max-w-[330px] rounded-xl border border-white/15 bg-white/[0.04] backdrop-blur-md px-4 py-2 text-center shadow-[0_6px_24px_rgba(250,204,21,0.14)] mb-4">
            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
              {t('arch.actuallyMeans', 'Actually Means')}
            </span>
          </div>

          {/* Cylindrical 3D Stacked Discs — strictly descending z-index preserves true overlapping seams */}
          <div
            className="relative z-10 w-full max-w-[330px] flex flex-col items-center select-none pb-2"
            role="list"
            aria-label={t('arch.cylinderAria', '12-layer infrastructure stack')}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                stepLayer(1);
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                stepLayer(-1);
              }
            }}
          >
            {STACK_LAYERS.map((layer, index) => {
              const isSelected = layer.id === activeLayer.id;
              const zIndex = STACK_LAYERS.length - index;

              if (layer.isCap) {
                return (
                  <div key={layer.id} role="listitem" className="w-full relative" style={{ zIndex }}>
                    <button
                      type="button"
                      onClick={() => selectLayer(layer.id)}
                      aria-pressed={isSelected}
                      aria-label={`${layer.order}. ${t(`arch.layer.${layer.id}.label`, layer.label)}`}
                      className={`group w-full relative block transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-[50%] ${
                        isSelected ? 'brightness-110' : 'hover:brightness-105'
                      }`}
                    >
                      {/* Top gold elliptical disc face */}
                      <div
                        className={`w-full h-[64px] rounded-[50%] flex items-center justify-center border shadow-[inset_0_2px_10px_rgba(255,255,255,0.55),0_4px_12px_rgba(0,0,0,0.35)] relative z-10 ${
                          isSelected ? 'border-white ring-2 ring-white/50' : 'border-amber-200/80'
                        }`}
                        style={{ background: layer.capGradient }}
                      >
                        <span
                          className="text-xl sm:text-2xl font-black tracking-tight"
                          style={{ color: layer.textColor }}
                        >
                          {t(`arch.layer.${layer.id}.label`, layer.label)}
                        </span>
                      </div>
                      {/* Curved gold rim wall wrapping cleanly below the top ellipse */}
                      <div
                        aria-hidden="true"
                        className="w-full h-[42px] -mt-[32px] border-x border-b border-amber-300/45 shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
                        style={{
                          background: layer.bandGradient,
                          borderBottomLeftRadius: '50% 18px',
                          borderBottomRightRadius: '50% 18px',
                        }}
                      />
                    </button>
                  </div>
                );
              }

              const isLast = index === STACK_LAYERS.length - 1;
              return (
                <div key={layer.id} role="listitem" className="w-full relative -mt-[14px]" style={{ zIndex }}>
                  <button
                    type="button"
                    onClick={() => selectLayer(layer.id)}
                    aria-pressed={isSelected}
                    aria-label={`${layer.order}. ${t(`arch.layer.${layer.id}.label`, layer.label)}`}
                    className={`w-full relative z-10 flex items-center justify-center h-[45px] pt-[14px] px-5 border-x border-b transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      isSelected
                        ? 'border-white/95 shadow-[inset_0_-2px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(0,0,0,0.65)] brightness-110'
                        : 'border-black/35 shadow-[0_6px_14px_rgba(0,0,0,0.45)] hover:brightness-105 hover:border-white/50'
                    }`}
                    style={{
                      background: layer.bandGradient,
                      borderBottomLeftRadius: '50% 14px',
                      borderBottomRightRadius: '50% 14px',
                    }}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute left-3.5 top-[25px] w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                      />
                    )}
                    <span
                      className="text-[12px] sm:text-sm font-extrabold tracking-tight leading-none whitespace-nowrap drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
                      style={{ color: layer.textColor }}
                    >
                      {t(`arch.layer.${layer.id}.label`, layer.label)}
                    </span>
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute right-3.5 top-[25px] w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                      />
                    )}
                  </button>
                  {isLast && layer.baseRimGradient && (
                    <button
                      type="button"
                      onClick={() => selectLayer(RESILIENT_CORE.id)}
                      aria-pressed={activeLayer.id === RESILIENT_CORE.id}
                      aria-label={`13. ${t('arch.resilientBase', 'Disaster-Ready Core')}`}
                      className={`w-full h-[45px] -mt-[14px] pt-[14px] px-5 border-x border-b shadow-[0_14px_28px_rgba(0,0,0,0.75)] flex items-center justify-center relative z-0 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                        activeLayer.id === RESILIENT_CORE.id
                          ? 'border-white/95 shadow-[inset_0_-2px_0_rgba(255,255,255,0.9),0_14px_28px_rgba(0,0,0,0.75)] brightness-110'
                          : 'border-amber-200/45 hover:brightness-105'
                      }`}
                      style={{
                        background: layer.baseRimGradient,
                        borderBottomLeftRadius: '50% 14px',
                        borderBottomRightRadius: '50% 14px',
                      }}
                    >
                      {activeLayer.id === RESILIENT_CORE.id && (
                        <span
                          aria-hidden="true"
                          className="absolute left-3.5 top-[25px] w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                        />
                      )}
                      <span className="text-[11px] sm:text-[12px] font-extrabold tracking-tight text-slate-950/90 leading-none whitespace-nowrap">
                        {t('arch.resilientBase', 'Disaster-Ready Core')}
                      </span>
                      {activeLayer.id === RESILIENT_CORE.id && (
                        <span
                          aria-hidden="true"
                          className="absolute right-3.5 top-[25px] w-2 h-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                        />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right-Hand Interactive Layer Inspector */}
        <div className="glass-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 flex-wrap border-b border-slate-200 dark:border-white/[0.08] pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: activeLayer.accent }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-zinc-400 tabular-nums">
                    {activeLayer.id === RESILIENT_CORE.id
                      ? t('arch.resilientBase', 'Disaster-Ready Core')
                      : `${t('arch.tierLabel', 'Layer')} ${String(activeLayer.order).padStart(2, '0')} / ${STACK_LAYERS.length}`}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {activeLayer.id === RESILIENT_CORE.id
                    ? t('arch.resilientBase', activeLayer.label)
                    : t(`arch.layer.${activeLayer.id}.label`, activeLayer.label)}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={activeStatus} />
                <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white/70 dark:bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => stepLayer(-1)}
                    aria-label={t('arch.prevLayer', 'Previous layer')}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/10 border-e border-slate-200 dark:border-white/10 transition-colors"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLayer(1)}
                    aria-label={t('arch.nextLayer', 'Next layer')}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  >
                    ↓
                  </button>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
              {t(`arch.layer.${activeLayer.id}.summary`, activeLayer.summary)}
            </p>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.025] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400 mb-2.5 flex items-center gap-1.5">
                  <FolderGit2 size={13} className="text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
                  {t('arch.projectPaths', 'Project Structure')}
                </p>
                <ul className="space-y-1.5">
                  {activeLayer.paths.map((p) => {
                    const verified = pathChecks ? pathChecks[p] === true : true;
                    return (
                      <li key={p} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#080C12] border border-slate-200/80 dark:border-white/[0.08]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${verified ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500'}`}
                          aria-hidden="true"
                        />
                        <code className="font-mono text-[11px] text-slate-800 dark:text-cyan-100 truncate">
                          {p}
                        </code>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.025] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400 mb-2.5">
                  {t('arch.capabilitiesLabel', 'Stack Modules')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeLayer.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-zinc-200"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {activeLayer.command && (
              <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.025] px-4 py-3 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400 mb-1 flex items-center gap-1.5">
                    <Terminal size={13} className="text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
                    {t('arch.entrypoint', 'Entrypoint / Command')}
                  </p>
                  <code className="block font-mono text-xs text-slate-900 dark:text-cyan-100 truncate">
                    {activeLayer.command}
                  </code>
                </div>
                <CopyButton
                  value={activeLayer.command}
                  label={t('common.copy', 'Copy')}
                  copiedLabel={t('common.copied', 'Copied')}
                  className="cyber-button flex items-center gap-1.5 text-xs py-1.5 px-3 whitespace-nowrap shrink-0"
                />
              </div>
            )}

            {/* Compact layer switcher pills for keyboard/screen-reader & rapid jumping */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-400">
                  {t('arch.allLayers', 'All 12 Stack Layers')}
                </p>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {snapshot?.stack?.verifiedLayers ?? STACK_LAYERS.length}/{STACK_LAYERS.length} {t('sys.operational', 'Operational')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TIERS.map((layer) => {
                  const active = layer.id === activeLayer.id;
                  const isCore = layer.id === RESILIENT_CORE.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => selectLayer(layer.id)}
                      aria-pressed={active}
                      className={`eb-filter-pill ${active ? 'is-active' : ''}`}
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: layer.accent }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10px] opacity-70 tabular-nums">
                        {isCore ? '★' : String(layer.order).padStart(2, '0')}
                      </span>
                      <span>
                        {isCore
                          ? t('arch.resilientBase', layer.label)
                          : t(`arch.layer.${layer.id}.label`, layer.label)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {(onNavigate || !isExplorerPage) && (
            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {t('arch.inspectHint', 'Every ring maps directly to live code and configs in this monorepo.')}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {!isExplorerPage && (
                  <a
                    href={`/architecture?layer=${encodeURIComponent(activeLayer.id)}`}
                    onClick={onExplore ? (e) => {
                      e.preventDefault();
                      onExplore(activeLayer.id);
                    } : undefined}
                    className="cyber-button text-xs px-3.5 py-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {t('arch.openExplorer', 'Architecture Explorer')}
                  </a>
                )}
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(activeLayer.navTarget || 'overview')}
                    className="cyber-button-solid text-xs px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {t('arch.openLayer', 'Open workspace')} <ArrowRight size={13} className="rtl:rotate-180" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
