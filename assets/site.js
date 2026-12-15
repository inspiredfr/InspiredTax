(() => {
  'use strict';
  const nav = document.querySelector('.nav');
  const menu = document.querySelector('#nav-menu');
  if (menu) {
    const close = () => { menu.open = false; };
    document.addEventListener('click', event => {
      if (!menu.contains(event.target) || event.target.closest('a')) close();
    });
    document.addEventListener('focusin', event => {
      if (!menu.contains(event.target)) close();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        close();
        menu.querySelector('summary').focus();
      }
    });
    matchMedia('(min-width: 1001px)').addEventListener('change', close);
  }
  if (nav) {
    const progress = nav.querySelector('.nav-progress');
    function updateNav() {
      nav.classList.toggle('scrolled', window.scrollY > 4);
      const length = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = length > 0 ? Math.max(0, Math.min(1, window.scrollY / length)) : 0;
      if (progress) progress.style.transform = 'scaleX(' + ratio + ')';
    }
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);
  }
})();
