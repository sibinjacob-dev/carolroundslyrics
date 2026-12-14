(() => {
  // Reuse the original reader preference so existing night-mode choices carry over.
  const themeKey = 'lyrics-reading-theme';
  const root = document.documentElement;
  let night = false;
  try { night = localStorage.getItem(themeKey) === 'night'; } catch { /* Storage is optional. */ }

  const applyTheme = () => {
    root.classList.toggle('night-theme', night);
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      button.setAttribute('aria-pressed', String(night));
    }
  };
  applyTheme();
  document.addEventListener('DOMContentLoaded', applyTheme);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    night = !night;
    applyTheme();
    try { localStorage.setItem(themeKey, night ? 'night' : 'light'); } catch { /* Storage is optional. */ }
  });
  window.addEventListener('pageshow', () => {
    try { night = localStorage.getItem(themeKey) === 'night'; } catch { /* Storage is optional. */ }
    applyTheme();
  });

  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((registration) => registration.update().catch(() => {}))
      .catch(() => {
        // The site continues normally if browser policy blocks offline storage.
      });
  });
})();
