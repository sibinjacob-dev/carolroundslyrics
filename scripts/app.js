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

  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let refreshPending = false;
  let registration;
  let updateCheck;

  const refreshIfVisible = () => {
    if (!refreshPending || document.hidden) return;
    refreshPending = false;
    window.location.reload();
  };

  workers.addEventListener('controllerchange', () => {
    const next = workers.controller;
    if (controller && next && next !== controller) refreshPending = true;
    controller = next;
    refreshIfVisible();
  });

  const checkForUpdate = () => {
    if (!registration || document.hidden || navigator.onLine === false || updateCheck) return;
    updateCheck = registration.update().catch(() => {}).finally(() => { updateCheck = null; });
  };

  window.addEventListener('load', () => {
    workers.register('sw.js', { updateViaCache: 'none' })
      .then((registeredWorker) => {
        registration = registeredWorker;
        checkForUpdate();
      })
      .catch(() => {
        // The site continues normally if browser policy blocks offline storage.
      });
  });
  window.addEventListener('online', checkForUpdate);
  window.addEventListener('pageshow', checkForUpdate);
  document.addEventListener('visibilitychange', () => {
    refreshIfVisible();
    checkForUpdate();
  });
})();
