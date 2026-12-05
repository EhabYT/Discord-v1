(() => {
  try {
    let stored = null;
    try {
      stored = window.localStorage ? window.localStorage.getItem('eb.theme') : null;
    } catch {
      stored = null;
    }

    let systemDark = true;
    try {
      if (typeof window.matchMedia === 'function') {
        systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    } catch {
      systemDark = true;
    }

    const effective = stored === 'light' || stored === 'dark'
      ? stored
      : (stored === 'system' ? (systemDark ? 'dark' : 'light') : 'dark');

    const root = document.documentElement;
    if (!root) return;

    root.dataset.theme = effective;
    root.classList.toggle('dark', effective === 'dark');
    root.classList.toggle('light', effective === 'light');
    root.style.colorScheme = effective;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', effective === 'dark' ? '#05070B' : '#F4F7FB');
    }
  } catch {
    /* ignore theme pre-paint errors */
  }
})();
