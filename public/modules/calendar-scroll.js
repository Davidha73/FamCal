// JustUs - Collapsible Mobile Calendar Module (Interactive Drag-to-Scrub)
(function () {
  'use strict';

  const SCROLL_COLLAPSE_THRESHOLD = 56;
  const DRAG_ACTIVATION_PX = 6;
  const TRANSITION_MS = 280;

  let animationCleanupTimer = null;
  let lastTransitionAt = 0;

  // Interactive drag state (shared for pointer & touch on handle)
  let drag = null;
  let suppressNextHandleClick = false;

  function isCalendarTabActive() {
    const activeTab = localStorage.getItem('famcal-active-tab') || 'calendar';
    return activeTab === 'calendar';
  }

  function isBusy() {
    return Date.now() - lastTransitionAt < TRANSITION_MS;
  }

  function doCardsFitBelowFullCalendar() {
    const eventsContainer = document.getElementById('calendar-events');
    const bottomNav = document.getElementById('app-bottom-nav') || document.querySelector('.bottom-nav-bar');
    if (!eventsContainer) return true;

    const cards = eventsContainer.querySelectorAll('.event-card');
    if (cards.length === 0) return true;

    const navTop = bottomNav ? bottomNav.getBoundingClientRect().top : (window.innerHeight - 64);
    const lastCard = cards[cards.length - 1];
    const scrollOffset = window.scrollY || document.documentElement.scrollTop || 0;
    const lastCardBottom = lastCard.getBoundingClientRect().bottom + scrollOffset;
    const targetBottom = navTop + scrollOffset;

    return lastCardBottom <= (targetBottom + 4);
  }

  function updateScrollState() {
    if (!isCalendarTabActive() || !window.FamCalCalendar) {
      document.body.classList.remove('no-calendar-scroll');
      return;
    }

    const currentMode = window.FamCalCalendar.getViewMode();
    if (currentMode === 'month' && doCardsFitBelowFullCalendar()) {
      document.body.classList.add('no-calendar-scroll');
    } else {
      document.body.classList.remove('no-calendar-scroll');
    }
  }

  function clearAnimationTimer() {
    if (animationCleanupTimer) {
      clearTimeout(animationCleanupTimer);
      animationCleanupTimer = null;
    }
  }

  function measureSingleRowHeight(daysGrid) {
    const firstCell = daysGrid.querySelector('.calendar-day-cell');
    if (firstCell) {
      const h = firstCell.getBoundingClientRect().height;
      if (h > 0) return Math.round(h);
    }
    return 44;
  }

  function setViewSmoothly(nextMode, persist = true) {
    if (!window.FamCalCalendar) return;
    const currentMode = window.FamCalCalendar.getViewMode();
    if (currentMode === nextMode) return;

    lastTransitionAt = Date.now();
    const daysGrid = document.getElementById('calendar-days-grid');
    const fixedContainer = document.getElementById('calendar-fixed-container');

    if (!daysGrid) {
      window.FamCalCalendar.setViewMode(nextMode, persist);
      if (fixedContainer) fixedContainer.classList.toggle('is-collapsed', nextMode === 'week');
      updateScrollState();
      return;
    }

    clearAnimationTimer();
    daysGrid.classList.remove('is-dragging');

    const startHeight = daysGrid.getBoundingClientRect().height;
    daysGrid.style.height = `${startHeight}px`;

    window.FamCalCalendar.setViewMode(nextMode, persist);
    if (fixedContainer) fixedContainer.classList.toggle('is-collapsed', nextMode === 'week');

    daysGrid.style.height = 'auto';
    const targetHeight = daysGrid.getBoundingClientRect().height;
    daysGrid.style.height = `${startHeight}px`;
    void daysGrid.offsetHeight;

    requestAnimationFrame(() => {
      daysGrid.style.height = `${targetHeight}px`;
      updateScrollState();
    });

    animationCleanupTimer = setTimeout(() => {
      daysGrid.style.height = '';
      animationCleanupTimer = null;
    }, TRANSITION_MS + 40);
  }

  function startDrag(clientY, pointerType) {
    if (!isCalendarTabActive() || !window.FamCalCalendar) return;
    const daysGrid = document.getElementById('calendar-days-grid');
    if (!daysGrid) return;

    clearAnimationTimer();
    const startMode = window.FamCalCalendar.getViewMode();
    const startHeight = daysGrid.getBoundingClientRect().height;

    drag = {
      startY: clientY,
      lastY: clientY,
      startMode,
      startHeight,
      weekHeight: startMode === 'week' ? startHeight : measureSingleRowHeight(daysGrid),
      monthHeight: startMode === 'month' ? startHeight : startHeight,
      currentHeight: startHeight,
      activated: false,
      preparedMonth: startMode === 'month',
      pointerType
    };
  }

  function moveDrag(clientY) {
    if (!drag || !window.FamCalCalendar) return;
    const daysGrid = document.getElementById('calendar-days-grid');
    const fixedContainer = document.getElementById('calendar-fixed-container');
    if (!daysGrid) return;

    const deltaY = clientY - drag.startY;
    drag.lastY = clientY;

    if (!drag.activated) {
      if (Math.abs(deltaY) < DRAG_ACTIVATION_PX) return;
      drag.activated = true;
      suppressNextHandleClick = true;
      daysGrid.classList.add('is-dragging');

      // If starting in week view and dragging down, render month rows so they reveal live
      if (drag.startMode === 'week' && !drag.preparedMonth) {
        drag.preparedMonth = true;
        daysGrid.style.height = 'auto';
        window.FamCalCalendar.setViewMode('month', false);
        drag.monthHeight = daysGrid.getBoundingClientRect().height;
        drag.weekHeight = measureSingleRowHeight(daysGrid);
        drag.startHeight = drag.weekHeight;
        daysGrid.style.height = `${drag.weekHeight}px`;
        void daysGrid.offsetHeight;
      } else if (drag.startMode === 'month') {
        drag.monthHeight = daysGrid.getBoundingClientRect().height;
        drag.weekHeight = measureSingleRowHeight(daysGrid);
      }
    }

    const rawHeight = drag.startHeight + deltaY;
    const clamped = Math.max(drag.weekHeight, Math.min(drag.monthHeight, rawHeight));
    drag.currentHeight = clamped;
    daysGrid.style.height = `${clamped}px`;

    if (fixedContainer) {
      const progress = (clamped - drag.weekHeight) / Math.max(1, drag.monthHeight - drag.weekHeight);
      fixedContainer.classList.toggle('is-collapsed', progress < 0.5);
    }
  }

  function endDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;

    if (!d.activated || !window.FamCalCalendar) return;

    const daysGrid = document.getElementById('calendar-days-grid');
    const fixedContainer = document.getElementById('calendar-fixed-container');
    if (!daysGrid) return;

    const span = Math.max(1, d.monthHeight - d.weekHeight);
    const progress = (d.currentHeight - d.weekHeight) / span;
    const deltaY = d.lastY - d.startY;

    let targetMode;
    if (d.startMode === 'week') {
      targetMode = (progress > 0.25 || deltaY > 36) ? 'month' : 'week';
    } else {
      targetMode = (progress < 0.75 || deltaY < -36) ? 'week' : 'month';
    }

    const targetHeight = targetMode === 'month' ? d.monthHeight : d.weekHeight;
    lastTransitionAt = Date.now();
    daysGrid.classList.remove('is-dragging');
    void daysGrid.offsetHeight;

    requestAnimationFrame(() => {
      daysGrid.style.height = `${targetHeight}px`;
      if (fixedContainer) fixedContainer.classList.toggle('is-collapsed', targetMode === 'week');
    });

    animationCleanupTimer = setTimeout(() => {
      window.FamCalCalendar.setViewMode(targetMode, true);
      daysGrid.style.height = '';
      updateScrollState();
      animationCleanupTimer = null;
    }, TRANSITION_MS + 20);

    setTimeout(() => {
      suppressNextHandleClick = false;
    }, 80);
  }

  function init() {
    const fixedContainer = document.getElementById('calendar-fixed-container');
    const collapseHandle = document.getElementById('calendar-collapse-handle');
    const eventsContainer = document.getElementById('calendar-events');

    if (!fixedContainer) return;

    window.addEventListener('famcal-events-rendered', () => {
      requestAnimationFrame(updateScrollState);
    });

    window.addEventListener('famcal-view-changed', (e) => {
      if (e.detail && e.detail.mode) {
        fixedContainer.classList.toggle('is-collapsed', e.detail.mode === 'week');
      }
      lastTransitionAt = Date.now();
      updateScrollState();
    });

    window.addEventListener('famcal-tab-changed', (e) => {
      if (e.detail && e.detail.tab === 'calendar') {
        requestAnimationFrame(updateScrollState);
      } else {
        document.body.classList.remove('no-calendar-scroll');
      }
    });

    window.addEventListener('resize', updateScrollState);

    if (eventsContainer && window.MutationObserver) {
      const observer = new MutationObserver(() => {
        requestAnimationFrame(updateScrollState);
      });
      observer.observe(eventsContainer, { childList: true });
    }

    if (collapseHandle) {
      collapseHandle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (suppressNextHandleClick) {
          suppressNextHandleClick = false;
          return;
        }
        if (!window.FamCalCalendar) return;
        const nextMode = window.FamCalCalendar.getViewMode() === 'month' ? 'week' : 'month';
        setViewSmoothly(nextMode, true);
      });

      collapseHandle.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        startDrag(e.clientY, e.pointerType);
        if (collapseHandle.setPointerCapture) {
          try { collapseHandle.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      collapseHandle.addEventListener('pointermove', (e) => {
        if (!drag) return;
        if (e.cancelable) e.preventDefault();
        moveDrag(e.clientY);
      });

      collapseHandle.addEventListener('pointerup', () => endDrag());
      collapseHandle.addEventListener('pointercancel', () => endDrag());
    }

    window.addEventListener('scroll', () => {
      if (drag || isBusy() || !isCalendarTabActive() || !window.FamCalCalendar) return;
      const scrollPos = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollPos > SCROLL_COLLAPSE_THRESHOLD && window.FamCalCalendar.getViewMode() === 'month') {
        window.scrollTo({ top: 0, behavior: 'auto' });
        setViewSmoothly('week', true);
      }
    }, { passive: true });

    requestAnimationFrame(updateScrollState);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
