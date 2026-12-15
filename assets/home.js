/* Enhancements for the static home page. */
(() => {
  'use strict';

  // Work in South African calendar days even for visitors travelling abroad.
  const day = 86400000;
  const now = new Date();
  const today = Math.floor((now.getTime() + 2 * 3600000) / day) * day;
  const sa = new Date(today);
  const year = sa.getUTCFullYear() - (sa.getUTCMonth() < 2 ? 1 : 0);
  const iso = timestamp => new Date(timestamp).toISOString().slice(0, 10);
  function due(date) {
    const weekday = new Date(date).getUTCDay();
    return date - (weekday === 0 ? 2 : weekday === 6 ? 1 : 0) * day;
  }
  // An individual with a February year end pays by the preceding business
  // day if the nominal deadline falls on a weekend.
  const dates = [
    Date.UTC(year, 2, 1),
    due(Date.UTC(year, 7, 31)),
    due(Date.UTC(year + 1, 2, 0)),
    due(Date.UTC(year + 1, 8, 30))
  ];
  const taxYear = year + '/' + String(year + 1).slice(-2);
  const formatDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
  document.querySelector('[data-year]').textContent = taxYear;
  const next = dates.findIndex((date, index) => index > 0 && date >= today);
  document.querySelectorAll('#year-dates time').forEach((time, i) => {
    time.dateTime = iso(dates[i]);
    time.textContent = formatDate.format(dates[i]);
    const mark = time.closest('li');
    if (i < next) mark.classList.add('past');
    if (i === next) {
      mark.classList.add('next');
      const days = (dates[i] - today) / day;
      const count = document.createElement('span');
      count.className = 'days-left';
      count.textContent = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days + ' days left';
      mark.append(count);
    }
  });

  // Offer portable all-day calendar events, generated entirely on the device.
  const add = document.querySelector('.calendar-add');
  if ('download' in add && URL.createObjectURL) {
    const compact = date => iso(date).replaceAll('-', '');
    const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const events = ['IRP6 first payment', 'IRP6 second payment', 'Optional provisional tax top-up'];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//InspiredTax//SA tax calendar//EN'];
    events.forEach((event, i) => {
      const date = dates[i + 1];
      lines.push('BEGIN:VEVENT', 'UID:provisional-' + year + '-' + i + '@inspiredtax.co.za',
        'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + compact(date),
        'DTEND;VALUE=DATE:' + compact(date + day), 'TRANSP:TRANSPARENT',
        'SUMMARY:' + event + ' (' + taxYear + ')',
        'URL:https://inspiredtax.co.za/guides/tax-guide.html#deadlines', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR', '');
    add.download = 'InspiredTax-' + year + '-' + (year + 1) + '.ics';
    add.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    add.querySelector('span').textContent = 'Add to calendar';
    add.setAttribute('aria-label', 'Add to calendar — download ' + taxYear + ' payment dates (.ics)');
  }
})();

(() => {
  'use strict';
  const list = document.querySelector('.tour-list');
  const options = [...list.querySelectorAll('button')];
  const phone = document.querySelector('.phone');
  const shot = phone.querySelector('img');
  const video = phone.querySelector('video');
  const zoom = document.querySelector('#screen-dialog');
  const preview = zoom.querySelector('img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = options[0];

  // Keep the actual screenshot underneath. A blocked video or a reduced
  // motion setting still shows the selected screen in every browser.
  video.addEventListener('playing', () => {
    if (!video.paused) video.classList.add('playing');
  });
  for (const event of ['ended', 'error', 'pause']) {
    video.addEventListener(event, () => video.classList.remove('playing'));
  }

  function showScreen(button) {
    const name = button.dataset.screen;
    const label = button.textContent.trim();
    current = button;
    document.querySelector('.screen-label span').textContent = label;
    for (const choice of options) {
      choice.setAttribute('aria-pressed', choice === button);
      choice.closest('.tour-option').classList.toggle('selected', choice === button);
    }
    video.pause();
    video.classList.remove('playing');
    phone.href = shot.src = 'assets/app/phone-' + name + '.jpg';
    phone.setAttribute('aria-label', 'Enlarge the ' + label + ' example');
    video.removeAttribute('src');
    if (!zoom.open && !motion.matches && !navigator.connection?.saveData && video.canPlayType('video/webm')) {
      video.src = 'assets/app/phone-' + name + '.webm';
      video.play().catch(() => { /* The static screen remains available. */ });
    } else {
      video.load();
    }
    if (zoom.open) showPreview();
  }

  function showPreview() {
    const title = current.textContent.trim();
    zoom.querySelector('strong').textContent = title;
    zoom.querySelector('span').textContent = (options.indexOf(current) + 1) + ' of ' + options.length;
    preview.src = phone.href;
    preview.alt = title + ' screen with sample figures. ' +
      current.closest('.tour-option').querySelector('p').textContent;
    zoom.scrollTop = 0;
  }

  function step(direction) {
    const next = (options.indexOf(current) + direction + options.length) % options.length;
    showScreen(options[next]);
  }
  for (const button of document.querySelectorAll('#tour [data-step]')) {
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  }
  for (const target of [phone, zoom]) {
    target.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
  }

  // Leave vertical scrolling and pinch zoom to the browser. A deliberate
  // sideways swipe changes the active screenshot without opening the link.
  for (const target of [phone, preview]) {
    let start;
    target.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    target.addEventListener('touchcancel', () => { start = null; });
    target.addEventListener('touchend', event => {
      if (!start || window.visualViewport?.scale > 1) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      const dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (event.cancelable) event.preventDefault();
      step(dx < 0 ? 1 : -1);
    }, { passive: false });
  }

  list.classList.add('ready');
  options.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => showScreen(button));
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      showScreen(current);
    }, { threshold: .25 });
    observer.observe(phone);
  }
  motion.addEventListener('change', () => {
    if (motion.matches) showScreen(current);
  });
  phone.addEventListener('click', event => {
    if (!zoom.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    video.pause();
    showPreview();
    zoom.showModal();
    zoom.scrollTop = 0;
  });
  zoom.addEventListener('click', event => {
    if (event.target === zoom) zoom.close();
  });
})();

(() => {
  'use strict';
  const modal = document.querySelector('#calc-modal');
  if (!modal.showModal) return;
  const frame = document.querySelector('#calc-frame');
  const mode = modal.querySelector('.mode');
  const modeLabel = document.querySelector('#calc-theme-label');
  const title = document.querySelector('#calc-modal-title');
  let opener, saved;

  function prepareCalculator(doc) {
    // Keep the individual calculators and their tax logic independent. Only
    // adapt their shared presentation when opened in this same-origin frame.
    const sheet = doc.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('assets/calculator.css', document.baseURI).href;
    doc.documentElement.classList.toggle('light', modal.classList.contains('calc-light'));
    // Make the next theme's geometry available before restoring the scroll offset.
    const stylesReady = new Promise(resolve => {
      sheet.onload = sheet.onerror = resolve;
    });
    doc.head.append(sheet);

    doc.querySelector('.itax-calc-wrap').setAttribute('role', 'main');
    const heading = doc.querySelector('.itax-header-title');
    heading.setAttribute('role', 'heading');
    heading.setAttribute('aria-level', '1');
    // Make title-only instructions available without a mouse.
    for (const tip of doc.querySelectorAll('label[for] span[title]')) {
      const label = tip.closest('label');
      const row = doc.createElement('div');
      row.className = 'field-label';
      const button = doc.createElement('button');
      const help = doc.createElement('p');
      help.className = 'field-help';
      help.id = label.htmlFor + '-help';
      help.textContent = tip.title;
      help.hidden = true;
      tip.remove();
      button.type = 'button';
      button.textContent = '?';
      button.setAttribute('aria-label', 'Help with ' + label.textContent.trim());
      button.setAttribute('aria-controls', help.id);
      button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => {
        help.hidden = !help.hidden;
        button.setAttribute('aria-expanded', !help.hidden);
      });
      label.replaceWith(row, help);
      row.append(label, button);
    }

    const toggle = doc.querySelector('.itax-expl-toggle');
    if (toggle) {
      toggle.setAttribute('role', 'button');
      toggle.tabIndex = 0;
      toggle.setAttribute('aria-controls', toggle.nextElementSibling.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', toggle.classList.contains('open'));
      });
      toggle.addEventListener('keydown', event => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          toggle.click();
        }
      });
    }

    const verification = doc.querySelector('.itax-verify-block');
    if (verification) {
      verification.querySelector('.itax-label').id = 'verify-title';
      const radios = verification.querySelector('.itax-radio-group');
      radios.setAttribute('role', 'radiogroup');
      radios.setAttribute('aria-labelledby', 'verify-title');
    }

    // Show the total on explicit calculation. Typing alone never moves focus.
    doc.querySelector('.itax-calc-btn').addEventListener('click', () => {
      const total = doc.querySelector('.itax-results.visible .itax-result-box');
      if (total) {
        total.tabIndex = -1;
        total.focus({ preventScroll: true });
        total.scrollIntoView({ block: 'center' });
      }
    });
    return stylesReady;
  }

  function load(light) {
    mode.disabled = true;
    modeLabel.textContent = light ? 'Dark mode' : 'Light mode';
    modal.classList.toggle('calc-light', light);
    const url = 'calculators/' + opener.dataset.calculator + (light ? '-light.html' : '-dark.html');
    frame.contentWindow.location.replace(new URL(url, document.baseURI).href);
  }

  document.querySelectorAll('[data-calculator]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      title.textContent = link.querySelector('h3')?.textContent || link.textContent;
      frame.title = title.textContent + ' calculator';
      modal.showModal();
      load(document.documentElement.dataset.theme === 'light');
    });
  });

  // The two standalone variants share controls. Preserve their values and
  // scroll position only while switching theme in this open dialog.
  mode.addEventListener('click', () => {
    const doc = frame.contentDocument;
    saved = {
      top: frame.contentWindow.scrollY,
      fields: [...doc.querySelectorAll('input,select')].map(field => ({
        id: field.id, name: field.name, value: field.value, checked: field.checked
      })),
      expanded: doc.querySelector('.itax-expl-toggle.open')?.id,
      help: [...doc.querySelectorAll('.field-label button[aria-expanded=true]')].map(
        button => button.getAttribute('aria-controls'))
    };
    load(!modal.classList.contains('calc-light'));
  });

  frame.addEventListener('load', async () => {
    const doc = frame.contentDocument;
    if (!modal.open || !doc || doc.URL === 'about:blank') return;
    if (!doc.querySelector('.itax-calc-wrap')) return;
    const stylesReady = prepareCalculator(doc);
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        modal.close();
      }
    });
    await stylesReady;
    if (!modal.open || frame.contentDocument !== doc) return;
    mode.disabled = false;
    if (saved) {
      for (const entry of saved.fields) {
        const field = entry.id ? doc.getElementById(entry.id) :
          [...doc.getElementsByName(entry.name)].find(input => input.value === entry.value);
        if (!field) continue;
        if (field.type === 'radio') field.checked = entry.checked;
        else field.value = entry.value;
        field.dispatchEvent(new Event(field.type === 'number' ? 'input' : 'change'));
      }
      if (saved.expanded) doc.getElementById(saved.expanded)?.click();
      for (const id of saved.help) doc.querySelector('[aria-controls="' + id + '"]')?.click();
      mode.focus({ preventScroll: true });
      frame.contentWindow.scrollTo(0, saved.top);
      saved = null;
    }
  });
  modal.addEventListener('click', event => {
    if (event.target === modal) modal.close();
  });
  modal.addEventListener('close', () => {
    if (modal.open) return;
    saved = null;
    frame.contentWindow.location.replace('about:blank');
    opener.focus({ preventScroll: true });
  });
})();


// The four fixed deductions in this example only span the 36% and 39%
// bands. See the 2026/27 table in provisional-tax-calculator-south-africa.
(() => {
  'use strict';
  const group = document.querySelector('.scenario');
  const inputs = [...document.querySelectorAll('.deduction')].map(row => {
    const term = row.querySelector('dt');
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = row.dataset.amount;
    box.checked = true;
    box.autocomplete = 'off';
    box.setAttribute('aria-describedby', row.querySelector('dd').id);
    label.append(box, term.textContent);
    term.replaceChildren(label);
    box.addEventListener('change', updateExample);
    return box;
  });
  const gross = 862000;
  const primary = 17820;
  const credits = 376 * 2 * 12;
  const rand = amount => 'R' + amount.toLocaleString('en-GB');
  function afterRebate(income) {
    const tax = income <= 695800
      ? 125599 + (income - 530200) * 36 / 100
      : 185215 + (income - 695800) * 39 / 100;
    return tax - primary;
  }
  const baseline = afterRebate(gross) - credits;

  function updateExample() {
    const checked = inputs.filter(box => box.checked);
    const taxable = gross - checked.reduce((sum, box) => sum + Number(box.value), 0);
    const rebated = afterRebate(taxable);
    const due = rebated - credits;
    const difference = baseline - due;
    const rate = (100 * due / gross).toFixed(1) + '%';
    group.querySelector('[data-planned=yes]').setAttribute('aria-pressed', checked.length === inputs.length);
    group.querySelector('[data-planned=no]').setAttribute('aria-pressed', !checked.length);
    document.querySelector('#wf-taxable').textContent = rand(taxable);
    document.querySelector('#wf-rebated').textContent = rand(rebated);
    document.querySelector('#wf-tax').textContent = rand(due);
    document.querySelector('#wf-selected').textContent = rand(due);
    document.querySelector('#wf-saved').textContent = rand(difference);
    document.querySelector('#wf-rate').textContent = rate;
    document.querySelector('.tax-chart').style.setProperty('--share', (100 * due / baseline) + '%');
    document.querySelector('#example-result').textContent =
      'Estimated annual tax ' + rand(due) + '. Difference ' + rand(difference) + '. Effective rate ' + rate + '.';
  }

  group.addEventListener('click', event => {
    const choice = event.target.closest('button');
    if (!choice) return;
    inputs.forEach(input => { input.checked = choice.dataset.planned === 'yes'; });
    updateExample();
  });
  const printButton = document.querySelector('#print-example');
  if (window.print) {
    printButton.hidden = false;
    printButton.addEventListener('click', () => window.print());
  }
  group.hidden = false;
  document.querySelector('#example-hint').textContent =
    'Select any combination of qualifying deductions to see how their tax changes.';
})();
