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
    const anchors = [...nav.querySelectorAll('a[href^="#"]')];
    const sections = [...new Set(anchors.map(link => document.querySelector(link.hash)))].filter(Boolean);
    let current;
    function updateNav() {
      nav.classList.toggle('scrolled', window.scrollY > 4);
      const length = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = length > 0 ? Math.max(0, Math.min(1, window.scrollY / length)) : 0;
      if (progress) progress.style.transform = 'scaleX(' + ratio + ')';

      const line = nav.offsetHeight + Math.min(85, window.innerHeight * .14);
      const section = sections.find(element => {
        const rect = element.getBoundingClientRect();
        return rect.top <= line && rect.bottom > line;
      });
      if (section === current) return;
      current = section;
      for (const link of anchors) {
        if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);
  }
})();

// Deep links such as the pricing link should reveal their answer on arrival.
function revealAnswer() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details.faq')) target.open = true;
}
revealAnswer();
window.addEventListener('hashchange', revealAnswer);

// Filtering never requires a network request. With JS off, all entries remain.
document.querySelectorAll('[data-filter]').forEach(root => {
  const bar = root.querySelector('.filter-bar');
  const search = bar.querySelector('input');
  const topics = bar.querySelector('.topics');
  const status = bar.querySelector('[role=status]');
  const reset = bar.querySelector('.filter-info button');
  const kind = root.dataset.filter;
  const normalise = value => value.trim().toLowerCase().replace(/\s+/g, ' ');
  const entries = [...root.querySelectorAll('[data-topic],details.faq')].map(item => ({
    item, topic: item.dataset.topic, text: normalise(item.textContent + ' ' + (item.dataset.search || ''))
  }));
  const categories = [...new Set(entries.map(entry => entry.topic).filter(Boolean))].sort();
  let selected = '';

  function filter() {
    const terms = normalise(search.value).split(' ');
    let count = 0;
    for (const entry of entries) {
      const match = (!selected || selected === entry.topic) && terms.every(term => entry.text.includes(term));
      entry.item.hidden = !match;
      if (match) count++;
    }
    for (const button of topics.children) {
      button.setAttribute('aria-pressed', button.value === selected);
    }
    reset.hidden = !selected && !search.value;
    status.textContent = count ? count + ' ' + kind + (count === 1 ? '' : 's') : 'No matching ' + kind + 's. Try another search.';
  }

  if (categories.length) {
    topics.hidden = false;
    for (const category of ['', ...categories]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = category;
      button.textContent = category || 'All';
      button.addEventListener('click', () => { selected = category; filter(); });
      topics.append(button);
    }
  }
  reset.addEventListener('click', () => {
    selected = '';
    search.value = '';
    filter();
    search.focus();
  });
  search.addEventListener('input', filter);
  bar.hidden = false;
  filter();
});

// Match the contents list to the heading currently passing below the header.
(() => {
  const toc = document.querySelector('.toc');
  if (!toc) return;
  const compact = matchMedia('(max-width: 940px)');
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  const headings = links.map(link => document.getElementById(link.hash.slice(1)));
  const nav = document.querySelector('.nav');
  let active, count;

  function scrollToActiveLink() {
    if (!active || !toc.open) return;
    const menu = active.parentElement;
    const offset = active.getBoundingClientRect().top - menu.getBoundingClientRect().top;
    if (offset < 0 || offset + active.offsetHeight > menu.clientHeight) {
      menu.scrollTop += offset - menu.clientHeight / 3;
    }
  }

  // On small screens the contents can be opened from anywhere in an article.
  if (toc.matches('details')) {
    const summary = toc.querySelector('summary');
    count = document.createElement('span');
    summary.append(count);
    toc.classList.add('ready');
    toc.open = !compact.matches;
    compact.addEventListener('change', () => { toc.open = !compact.matches; });
    toc.addEventListener('toggle', () => {
      if (!toc.open) return;
      if (compact.matches) {
        const top = toc.getBoundingClientRect().top;
        if (top > window.innerHeight * .4 && top < window.innerHeight) {
          window.scrollBy({ top: top - nav.offsetHeight, behavior: 'instant' });
        }
      }
      scrollToActiveLink();
    });
    document.addEventListener('click', event => {
      if (compact.matches && (!toc.contains(event.target) || event.target.closest('a'))) toc.open = false;
    });
    document.addEventListener('focusin', event => {
      if (compact.matches && !toc.contains(event.target)) toc.open = false;
    });
    toc.addEventListener('keydown', event => {
      if (compact.matches && event.key === 'Escape' && toc.open) {
        toc.open = false;
        summary.focus({ preventScroll: true });
      }
    });
  }

  function markSection() {
    const sticky = nav.offsetHeight + (count && compact.matches ? 68 : 20);
    const y = Math.max(sticky, window.innerHeight * .28);
    let index = headings.length - 1;
    while (index > 0 && (!headings[index] || headings[index].getBoundingClientRect().top > y)) index--;
    const next = links[index];
    if (next === active || !next) return;
    active?.removeAttribute('aria-current');
    active = next;
    active.setAttribute('aria-current', 'location');
    if (count) count.textContent = (index + 1) + ' of ' + headings.length;
    if (!compact.matches) scrollToActiveLink();
  }
  markSection();
  window.addEventListener('scroll', markSection, { passive: true });
  window.addEventListener('resize', markSection);
})();

// Include answers in the printed copy without changing the reader's view.
if (document.querySelector('.page-body .faq')) {
  let expanded = [];
  window.addEventListener('beforeprint', () => {
    for (const answer of document.querySelectorAll('.faq:not([hidden]):not([open])')) {
      expanded.push(answer);
      answer.open = true;
    }
  });
  window.addEventListener('afterprint', () => {
    for (const answer of expanded) answer.open = false;
    expanded = [];
  });
}
