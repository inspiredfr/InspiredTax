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

  function artwork(light) {
    const scene = light ? 'table-bay-day' : 'table-bay';
    const size = matchMedia('(max-width: 600px)').matches ? '-small' : '';
    return 'assets/art/' + scene + size + '.webp';
  }

  // Preload only the active illustration at this screen size.
  if (document.currentScript.hasAttribute('data-scenery')) {
    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'image';
    preload.fetchPriority = 'high';
    preload.href = artwork(initial === 'light');
    document.head.append(preload);
  }

  function switchTheme(control) {
    const light = root.dataset.theme !== 'light';
    function apply() {
      setTheme(light);
      try { localStorage.setItem(key, root.dataset.theme); } catch {}
    }

    // Reveal the new skyline from the sun/moon control only when the visitor
    // can see it. Reading pages and reduced-motion settings switch immediately.
    const view = document.querySelector('.vista');
    if (!view || view.getBoundingClientRect().bottom <= control.offsetHeight ||
        !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply();
      return;
    }

    const box = control.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    root.style.setProperty('--theme-origin', x + 'px ' + y + 'px');
    const picture = new Image();
    picture.src = artwork(light);
    document.startViewTransition(async () => {
      apply();
      // Do not hold the old view for a slow or missing image.
      await Promise.race([
        picture.decode().catch(() => {}),
        new Promise(resolve => setTimeout(resolve, 160))
      ]);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTheme(root.dataset.theme === 'light');
    document.querySelectorAll('.theme-switch').forEach(control => {
      control.addEventListener('click', () => switchTheme(control));
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key) setTheme(event.newValue === 'light');
  });
})();
