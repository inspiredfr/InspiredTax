/* Apply a saved reading preference before the first paint. Only this choice
   persists. A blocked storage API simply makes the switch page-local. */
(() => {
  const root = document.documentElement;
  const key = 'inspiredtax-theme';
  const themeColor = document.querySelector('meta[name=theme-color]');
  const scheme = document.querySelector('meta[name=color-scheme]');
  function setTheme(light) {
    root.dataset.theme = light ? 'light' : 'dark';
    if (themeColor) themeColor.content = light ? '#fff9ef' : '#041529';
    if (scheme) scheme.content = root.dataset.theme;
    for (const control of document.querySelectorAll('.theme-switch')) {
      const label = light ? 'Switch to dark mode' : 'Switch to light mode';
      control.title = label;
      control.setAttribute('aria-label', label);
      control.hidden = false;
    }
  }
  let initial = 'dark';
  try { initial = localStorage.getItem(key) || initial; } catch {}
  setTheme(initial === 'light');

  // Preload only the active illustration at this screen size.
  if (document.currentScript.hasAttribute('data-scenery')) {
    const preload = document.createElement('link');
    const scene = initial === 'light' ? 'table-bay-day' : 'table-bay';
    const size = matchMedia('(max-width: 600px)').matches ? '-small' : '';
    preload.rel = 'preload';
    preload.as = 'image';
    preload.fetchPriority = 'high';
    preload.href = 'assets/art/' + scene + size + '.webp';
    document.head.append(preload);
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTheme(root.dataset.theme === 'light');
    document.querySelectorAll('.theme-switch').forEach(control => {
      control.addEventListener('click', () => {
        setTheme(root.dataset.theme !== 'light');
        try { localStorage.setItem(key, root.dataset.theme); } catch {}
      });
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key) setTheme(event.newValue === 'light');
  });
})();
