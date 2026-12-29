(() => {
  'use strict';
  const root = document.documentElement;
  const storageKey = 'portfolio-theme';
  let theme = 'dark';
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === 'light' || stored === 'dark') theme = stored;
  } catch {}
  root.dataset.theme = theme;

  function updateButton() {
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    const light = root.dataset.theme === 'light';
    button.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
    button.setAttribute('aria-pressed', String(light));
    button.textContent = light ? 'Dark mode' : 'Light mode';
  }
  function setTheme(next, persist = true) {
    root.dataset.theme = next;
    if (persist) {
      try { localStorage.setItem(storageKey, next); } catch {}
    }
    updateButton();
  }
  document.addEventListener('DOMContentLoaded', () => {
    updateButton();
    document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
      setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  });
  if (document.readyState !== 'loading') updateButton();
  window.addEventListener('storage', event => {
    if (event.key === storageKey && (event.newValue === 'light' || event.newValue === 'dark')) setTheme(event.newValue, false);
  });
})();