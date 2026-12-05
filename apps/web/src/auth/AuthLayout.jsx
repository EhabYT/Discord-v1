import React from 'react';
import LanguageMenu from '../components/LanguageMenu.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

export default function AuthLayout({ eyebrow, title, description, children, footer }) {
  return (
    <main className="app-dvh overflow-y-auto overscroll-contain flex flex-col p-4 sm:p-6 relative">
      <div className="flex justify-end items-center gap-2 w-full max-w-md mx-auto mb-2 sm:mb-3 flex-shrink-0">
        <ThemeToggle />
        <LanguageMenu />
      </div>
      <div className="relative w-full max-w-md mx-auto my-auto pb-6 animate-slide-up">
        <a href="/" className="flex items-center justify-center gap-3 mb-6 group w-fit mx-auto">
          <img src="/eb_logo.svg" alt="EB BOT" className="w-11 h-11 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/15" />
          <div className="text-start">
            <p className="text-sm font-bold text-slate-900 dark:text-white tracking-tight leading-none">EB BOT</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 dark:text-zinc-400 mt-1">Dashboard V2</p>
          </div>
        </a>
        <section className="glass-panel p-5 sm:p-7 relative overflow-hidden">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-200">{eyebrow}</p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tracking-tight">{title}</h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-2 leading-relaxed">{description}</p>
          <div className="mt-6">{children}</div>
        </section>
        {footer && <p className="text-xs text-slate-600 dark:text-zinc-400 text-center mt-5 leading-relaxed">{footer}</p>}
      </div>
    </main>
  );
}
