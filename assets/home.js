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
