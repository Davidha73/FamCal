// JustUs - Quick Search & Agenda View Module (Modal + Inline Layout)
(function () {
  'use strict';

  const VALID_MEMBERS = ['Dad', 'Mum', 'Owen', 'Liv', 'Other'];
  let activeLayout = localStorage.getItem('famcal-calendar-layout') || 'calendar';

  function getEventMember(evt) {
    const desc = (evt && evt.description) || '';
    const mDesc = desc.match(/\[Member:\s*(Dad|Mum|Owen|Liv|Olivia|Other)\]/i);
    if (mDesc && mDesc[1]) {
      let name = mDesc[1].charAt(0).toUpperCase() + mDesc[1].slice(1).toLowerCase();
      if (name === 'Olivia') name = 'Liv';
      if (VALID_MEMBERS.includes(name)) return name;
    }
    const summary = (evt && evt.summary) || '';
    const mSum = summary.match(/^\[?(Dad|Mum|Owen|Liv|Olivia|Other)\]?[:\s-]/i);
    if (mSum && mSum[1]) {
      let name = mSum[1].charAt(0).toUpperCase() + mSum[1].slice(1).toLowerCase();
      if (name === 'Olivia') name = 'Liv';
      if (VALID_MEMBERS.includes(name)) return name;
    }
    return 'Other';
  }

  function getEventStartDate(evt) {
    if (evt.start && evt.start.date && !evt.start.dateTime) {
      const [y, m, d] = evt.start.date.split('-').map(Number);
      return new Date(y, m - 1, d, 0, 0, 0);
    }
    if (evt.start && evt.start.dateTime) {
      return new Date(evt.start.dateTime);
    }
    return null;
  }

  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatGroupHeading(d) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today.getTime() + 86400000);
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (target.getTime() === today.getTime()) return 'Today';
    if (target.getTime() === tomorrow.getTime()) return 'Tomorrow';
    return new Intl.DateTimeFormat('default', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    }).format(target);
  }

  function formatEventTime(evt) {
    if (evt.start && evt.start.date && !evt.start.dateTime) {
      return 'All day';
    }
    const start = evt.start && evt.start.dateTime ? new Date(evt.start.dateTime) : null;
    const end = evt.end && evt.end.dateTime ? new Date(evt.end.dateTime) : null;
    if (!start || isNaN(start.getTime())) return '';
    const fmt = new Intl.DateTimeFormat('default', { hour: '2-digit', minute: '2-digit' });
    if (end && !isNaN(end.getTime())) {
      return `${fmt.format(start)} – ${fmt.format(end)}`;
    }
    return fmt.format(start);
  }

  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderAgendaInto(listEl, inputEl, clearBtn) {
    if (!listEl) return;

    const query = (inputEl ? inputEl.value : '').trim().toLowerCase();
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', query.length === 0);
    }

    const allEvents = (window.FamCalCalendar && typeof window.FamCalCalendar.getEvents === 'function')
      ? window.FamCalCalendar.getEvents()
      : [];

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    let matches = allEvents
      .map((evt) => ({ evt, startDate: getEventStartDate(evt), member: getEventMember(evt) }))
      .filter((entry) => entry.startDate && !isNaN(entry.startDate.getTime()));

    if (query) {
      matches = matches.filter(({ evt, member }) => {
        const title = (evt.summary || '').toLowerCase();
        return title.includes(query) || member.toLowerCase().includes(query);
      });
    } else {
      matches = matches.filter(({ startDate }) => startDate >= todayStart);
    }

    matches.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

    if (matches.length === 0) {
      listEl.innerHTML = query
        ? '<div class="agenda-empty">No matching events found.</div>'
        : '<div class="agenda-empty">No upcoming events loaded yet.</div>';
      return;
    }

    const groups = new Map();
    matches.slice(0, 100).forEach((entry) => {
      const key = formatDateKey(entry.startDate);
      if (!groups.has(key)) {
        groups.set(key, { date: entry.startDate, items: [] });
      }
      groups.get(key).items.push(entry);
    });

    const html = [];
    groups.forEach((group, key) => {
      html.push(`<div class="agenda-date-group">`);
      html.push(`<div class="agenda-date-heading">${escapeHtml(formatGroupHeading(group.date))}</div>`);
      group.items.forEach(({ evt, member }) => {
        const rawTitle = evt.summary || '(Untitled Event)';
        const displayTitle = rawTitle.replace(/^\[(Dad|Mum|Owen|Liv|Olivia|Other)\]/i, '$1').replace(/^Olivia\b/i, 'Liv');
        const timeStr = formatEventTime(evt);
        const meta = timeStr ? `${member} · ${timeStr}` : member;
        const memberClass = (member || 'other').toLowerCase();
        html.push(
          `<button type="button" class="agenda-item" data-date-key="${key}">` +
            `<span class="member-dot dot-${memberClass}"></span>` +
            `<div class="agenda-item-body">` +
              `<span class="agenda-item-title">${escapeHtml(displayTitle)}</span>` +
              `<span class="agenda-item-meta">${escapeHtml(meta)}</span>` +
            `</div>` +
            `<span class="material-symbols-rounded agenda-item-chevron" aria-hidden="true">chevron_right</span>` +
          `</button>`
        );
      });
      html.push(`</div>`);
    });

    listEl.innerHTML = html.join('');
  }

  function applyLayoutUI(layout) {
    activeLayout = layout === 'agenda' ? 'agenda' : 'calendar';
    document.body.classList.toggle('agenda-layout-active', activeLayout === 'agenda');

    const inlineSection = document.getElementById('inline-agenda-view');
    if (inlineSection) {
      inlineSection.classList.toggle('hidden', activeLayout !== 'agenda');
    }

    const selectEl = document.getElementById('calendar-layout-select');
    if (selectEl) {
      selectEl.value = activeLayout;
    }

    const labelEl = document.getElementById('calendar-layout-label');
    if (labelEl) {
      labelEl.textContent = activeLayout === 'agenda' ? 'Agenda List' : 'Calendar Grid';
    }

    if (activeLayout === 'agenda') {
      renderInlineAgenda();
    }
  }

  function renderInlineAgenda() {
    const listEl = document.getElementById('inline-agenda-results-list');
    if (!listEl) return;

    const agendaFilterEl = document.getElementById('agenda-member-filter');
    const activeFilter = (window.FamCalEnhancements && typeof window.FamCalEnhancements.getMemberFilter === 'function')
      ? window.FamCalEnhancements.getMemberFilter()
      : 'All';
    if (agendaFilterEl) {
      agendaFilterEl.value = activeFilter;
    }

    const allEvents = (window.FamCalCalendar && typeof window.FamCalCalendar.getEvents === 'function')
      ? window.FamCalCalendar.getEvents()
      : [];

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    let matches = allEvents
      .map((evt) => ({ evt, startDate: getEventStartDate(evt), member: getEventMember(evt) }))
      .filter((entry) => entry.startDate && !isNaN(entry.startDate.getTime()) && entry.startDate >= todayStart);

    if (activeFilter && activeFilter !== 'All') {
      matches = matches.filter((entry) => entry.member === activeFilter);
    }

    matches.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

    if (matches.length === 0) {
      listEl.innerHTML = '<div class="empty-state"><p class="state-title">No upcoming events</p><p class="state-text">No upcoming family events loaded yet.</p></div>';
      return;
    }

    const groups = new Map();
    matches.slice(0, 100).forEach((entry) => {
      const key = formatDateKey(entry.startDate);
      if (!groups.has(key)) {
        groups.set(key, { date: entry.startDate, items: [] });
      }
      groups.get(key).items.push(entry);
    });

    const html = [];
    groups.forEach((group) => {
      html.push(`<div class="agenda-date-group">`);
      html.push(`<h3 class="agenda-date-heading">${escapeHtml(formatGroupHeading(group.date))}</h3>`);
      group.items.forEach(({ evt, member }) => {
        const rawTitle = evt.summary || '(Untitled Event)';
        const displayTitle = rawTitle.replace(/^\[(Dad|Mum|Owen|Liv|Olivia|Other)\]/i, '$1').replace(/^Olivia\b/i, 'Liv');
        const timeStr = formatEventTime(evt);
        const memberKey = (member || 'other').toLowerCase();
        const isRecurring = Boolean(evt.recurringEventId || (Array.isArray(evt.recurrence) && evt.recurrence.length > 0));
        const badgeHtml = isRecurring
          ? '<span class="event-recurring-badge" title="Recurring event"><span class="material-symbols-rounded">repeat</span></span>'
          : '';
        const isShift = window.FamCalEnhancements && typeof window.FamCalEnhancements.isShiftEvent === 'function'
          && window.FamCalEnhancements.isShiftEvent(evt);
        const safeId = escapeHtml(evt.id || '');
        const swapBtnHtml = isShift
          ? `<button type="button" class="btn-action btn-swap" aria-label="Swap shift member" title="Swap shift" data-action="swap" data-id="${safeId}"><span class="material-symbols-rounded">swap_horiz</span></button>`
          : '';
        const isBirthday = window.FamCalBirthdays && typeof window.FamCalBirthdays.isBirthdayEvent === 'function'
          && window.FamCalBirthdays.isBirthdayEvent(evt);
        html.push(
          `<article class="event-card member-border-${memberKey}${isBirthday ? ' is-birthday' : ''}" data-id="${safeId}">` +
            `<div class="event-title-row">` +
              `<h3 class="event-title">${escapeHtml(displayTitle)}</h3>` +
              badgeHtml +
            `</div>` +
            `<div class="event-bottom-row">` +
              `<div class="event-time-range">${escapeHtml(timeStr)}</div>` +
              `<div class="event-actions">` +
                swapBtnHtml +
                `<button type="button" class="btn-action btn-edit" aria-label="Edit event" data-action="edit" data-id="${safeId}"><span class="material-symbols-rounded">edit</span></button>` +
                `<button type="button" class="btn-action btn-delete" aria-label="Delete event" data-action="delete" data-id="${safeId}"><span class="material-symbols-rounded">delete</span></button>` +
              `</div>` +
            `</div>` +
          `</article>`
        );
      });
      html.push(`</div>`);
    });

    listEl.innerHTML = html.join('');
  }

  function renderModalAgenda() {
    renderAgendaInto(
      document.getElementById('agenda-results-list'),
      document.getElementById('agenda-search-input'),
      document.getElementById('agenda-search-clear')
    );
  }

  function bindAgendaListClick(listEl, onPick) {
    if (!listEl) return;
    listEl.addEventListener('click', (e) => {
      const item = e.target.closest('.agenda-item');
      if (!item) return;
      const key = item.dataset.dateKey;
      if (!key) return;
      const [y, m, d] = key.split('-').map(Number);
      const targetDate = new Date(y, m - 1, d);
      if (window.FamCalCalendar && typeof window.FamCalCalendar.jumpToDate === 'function') {
        window.FamCalCalendar.jumpToDate(targetDate);
      }
      if (typeof onPick === 'function') onPick();
    });
  }

  function init() {
    // Settings layout selector
    const layoutSelect = document.getElementById('calendar-layout-select');
    applyLayoutUI(activeLayout);
    if (layoutSelect) {
      layoutSelect.addEventListener('change', () => {
        const next = layoutSelect.value === 'agenda' ? 'agenda' : 'calendar';
        try {
          localStorage.setItem('famcal-calendar-layout', next);
        } catch (_) {}
        applyLayoutUI(next);
      });
    }

    // Inline agenda is display-only (no click-to-calendar jump)
    const agendaFilterEl = document.getElementById('agenda-member-filter');
    if (agendaFilterEl) {
      agendaFilterEl.addEventListener('change', () => {
        const nextMember = agendaFilterEl.value || 'All';
        if (window.FamCalEnhancements && typeof window.FamCalEnhancements.setMemberFilter === 'function') {
          window.FamCalEnhancements.setMemberFilter(nextMember, () => {
            renderInlineAgenda();
            if (window.FamCalCalendar && typeof window.FamCalCalendar.getSelectedDate === 'function') {
              const sel = window.FamCalCalendar.getSelectedDate();
              if (sel && typeof window.FamCalCalendar.jumpToDate === 'function') {
                window.FamCalCalendar.jumpToDate(sel);
              }
            }
          });
        } else {
          renderInlineAgenda();
        }
      });
    }

    const agendaAddEventBtn = document.getElementById('agenda-add-event-btn');
    if (agendaAddEventBtn) {
      agendaAddEventBtn.addEventListener('click', () => {
        if (typeof window.FamCalOpenEventForm === 'function') {
          window.FamCalOpenEventForm();
        }
      });
    }

    const agendaTodayBtn = document.getElementById('agenda-today-btn');
    const updateAgendaTodayHighlight = () => {
      if (!agendaTodayBtn) return;
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      agendaTodayBtn.classList.toggle('is-at-today', scrollY < 24);
    };
    if (agendaTodayBtn) {
      updateAgendaTodayHighlight();
      window.addEventListener('scroll', updateAgendaTodayHighlight, { passive: true });
      agendaTodayBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Modal search wiring
    const openBtn = document.getElementById('open-agenda-btn');
    const agendaSearchBtn = document.getElementById('agenda-toolbar-search-btn');
    const backdrop = document.getElementById('agenda-modal-backdrop');
    const closeBtn = document.getElementById('agenda-modal-close-btn');
    const modalInput = document.getElementById('agenda-search-input');
    const modalClear = document.getElementById('agenda-search-clear');
    const modalList = document.getElementById('agenda-results-list');

    if (backdrop) {
      const openModal = () => {
        backdrop.classList.remove('hidden');
        backdrop.setAttribute('aria-hidden', 'false');
        renderModalAgenda();
        if (modalInput) setTimeout(() => modalInput.focus(), 60);
      };

      const closeModal = () => {
        backdrop.classList.add('hidden');
        backdrop.setAttribute('aria-hidden', 'true');
      };

      if (openBtn) openBtn.addEventListener('click', openModal);
      if (agendaSearchBtn) agendaSearchBtn.addEventListener('click', openModal);
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
      });

      if (modalInput) modalInput.addEventListener('input', renderModalAgenda);
      if (modalClear && modalInput) {
        modalClear.addEventListener('click', () => {
          modalInput.value = '';
          renderModalAgenda();
          modalInput.focus();
        });
      }
      bindAgendaListClick(modalList, closeModal);
    }

    // Re-render inline agenda whenever events update
    window.addEventListener('famcal-events-rendered', () => {
      if (activeLayout === 'agenda') {
        renderInlineAgenda();
      }
    });
  }

  window.FamCalAgenda = {
    refresh: () => {
      renderInlineAgenda();
      renderModalAgenda();
    },
    setLayout: applyLayoutUI
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
