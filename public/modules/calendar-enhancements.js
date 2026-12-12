// JustUs - Calendar Enhancements Module
// Member filter chips, offline event cache, day preview popover, recurrence helper, shift quick actions.
(function () {
  'use strict';

  const EVENTS_CACHE_KEY = 'famcal-events-cache';
  const EVENTS_CACHE_META_KEY = 'famcal-events-cache-time';
  const FILTER_KEY = 'famcal-member-filter';

  let activeMemberFilter = localStorage.getItem(FILTER_KEY) || 'All';
  let previewPopover = null;
  let longPressTimer = null;

  function getMemberFilter() {
    return activeMemberFilter;
  }

  function syncFilterUI() {
    const select = document.getElementById('calendar-member-filter');
    if (select) {
      select.value = activeMemberFilter;
    }
  }

  function setMemberFilter(member, onChange) {
    activeMemberFilter = member || 'All';
    try {
      localStorage.setItem(FILTER_KEY, activeMemberFilter);
    } catch (_) {}
    syncFilterUI();
    if (typeof onChange === 'function') onChange(activeMemberFilter);
  }

  function initMemberFilters(onChange) {
    const select = document.getElementById('calendar-member-filter');
    if (!select) return;
    syncFilterUI();
    select.addEventListener('change', () => {
      setMemberFilter(select.value || 'All', onChange);
    });
  }

  function filterEvents(events, getEventMemberFn) {
    if (!Array.isArray(events)) return [];
    if (!activeMemberFilter || activeMemberFilter === 'All') return events;
    return events.filter((evt) => getEventMemberFn(evt) === activeMemberFilter);
  }

  // Offline event caching
  function saveEventsCache(events) {
    try {
      localStorage.setItem(EVENTS_CACHE_KEY, JSON.stringify(events || []));
      localStorage.setItem(EVENTS_CACHE_META_KEY, new Date().toISOString());
    } catch (err) {
      console.warn('Failed to cache events offline:', err);
    }
  }

  function loadEventsCache() {
    try {
      const raw = localStorage.getItem(EVENTS_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function getEventsCacheTimestamp() {
    try {
      return localStorage.getItem(EVENTS_CACHE_META_KEY);
    } catch (_) {
      return null;
    }
  }

  // Recurrence RRULE builder
  function buildRecurrenceRule(frequency, countVal) {
    if (!frequency || frequency === 'none') return null;
    let rule = '';
    if (frequency === 'daily') rule = 'RRULE:FREQ=DAILY';
    else if (frequency === 'weekly') rule = 'RRULE:FREQ=WEEKLY';
    else if (frequency === 'fortnightly') rule = 'RRULE:FREQ=WEEKLY;INTERVAL=2';
    else if (frequency === 'monthly') rule = 'RRULE:FREQ=MONTHLY';
    else return null;

    const count = parseInt(countVal, 10);
    if (!isNaN(count) && count >= 2 && count <= 365) {
      rule += `;COUNT=${count}`;
    }
    return [rule];
  }

  function isShiftEvent(evt) {
    const title = (evt && evt.summary) || '';
    return /\bshift\b/i.test(title);
  }

  // Day preview popover (hover / long-press)
  function ensurePopover() {
    if (previewPopover) return previewPopover;
    previewPopover = document.createElement('div');
    previewPopover.id = 'day-preview-popover';
    previewPopover.className = 'day-preview-popover';
    previewPopover.setAttribute('role', 'tooltip');
    previewPopover.setAttribute('aria-hidden', 'true');
    document.body.appendChild(previewPopover);
    return previewPopover;
  }

  function hideDayPreview() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    if (!previewPopover) return;
    previewPopover.classList.remove('is-visible');
    previewPopover.setAttribute('aria-hidden', 'true');
  }

  function showDayPreview(anchorEl, dateObj, events, getEventMemberFn) {
    if (!anchorEl || !dateObj) return;
    const pop = ensurePopover();
    const dateLabel = new Intl.DateTimeFormat('default', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }).format(dateObj);

    const safeEvents = Array.isArray(events) ? events.slice(0, 5) : [];
    const headerHtml = `<div class="day-preview-date">${dateLabel}</div>`;

    let bodyHtml = '';
    if (safeEvents.length === 0) {
      bodyHtml = '<div class="day-preview-empty">No events</div>';
    } else {
      const items = safeEvents.map((evt) => {
        const member = getEventMemberFn ? getEventMemberFn(evt) : 'Other';
        const memberClass = (member || 'other').toLowerCase();
        const rawTitle = evt.summary || '(Untitled)';
        const cleanTitle = rawTitle.replace(/^\[(Dad|Mum|Owen|Liv|Olivia|Other)\]/i, '$1');
        const escaped = cleanTitle
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<div class="day-preview-item"><span class="member-dot dot-${memberClass}"></span><span class="day-preview-text">${escaped}</span></div>`;
      });
      if (events.length > 5) {
        items.push(`<div class="day-preview-empty">+${events.length - 5} more</div>`);
      }
      bodyHtml = `<div class="day-preview-list">${items.join('')}</div>`;
    }

    pop.innerHTML = headerHtml + bodyHtml;

    const rect = anchorEl.getBoundingClientRect();
    const popWidth = 220;
    let left = rect.left + rect.width / 2 - popWidth / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - popWidth - 12));
    let top = rect.top - 8;

    pop.classList.add('is-visible');
    pop.setAttribute('aria-hidden', 'false');
    const popHeight = pop.offsetHeight || 72;
    if (top - popHeight < 12) {
      top = rect.bottom + 8;
    } else {
      top = top - popHeight;
    }

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function attachDayPreview(btn, dateObj, getEventsFn, getEventMemberFn) {
    if (!btn) return;
    btn.addEventListener('mouseenter', () => {
      if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
      showDayPreview(btn, dateObj, getEventsFn(dateObj), getEventMemberFn);
    });
    btn.addEventListener('mouseleave', hideDayPreview);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('selectstart', (e) => e.preventDefault());
    btn.addEventListener('touchstart', () => {
      longPressTimer = setTimeout(() => {
        showDayPreview(btn, dateObj, getEventsFn(dateObj), getEventMemberFn);
      }, 420);
    }, { passive: true });
    btn.addEventListener('touchend', () => {
      setTimeout(hideDayPreview, 900);
    }, { passive: true });
    btn.addEventListener('touchmove', hideDayPreview, { passive: true });
  }

  window.addEventListener('scroll', hideDayPreview, { passive: true });

  window.FamCalEnhancements = {
    initMemberFilters,
    getMemberFilter,
    setMemberFilter,
    filterEvents,
    saveEventsCache,
    loadEventsCache,
    getEventsCacheTimestamp,
    buildRecurrenceRule,
    isShiftEvent,
    attachDayPreview,
    hideDayPreview
  };
})();
