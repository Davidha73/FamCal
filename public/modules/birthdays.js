// JustUs - Birthdays Module (writes yearly recurring all-day events to Google Calendar)
(function () {
  'use strict';

  function isBirthdayEvent(evt) {
    if (!evt) return false;
    const desc = evt.description || '';
    const summary = evt.summary || '';
    return /\[Category:\s*Birthday\]/i.test(desc) || /\bbirthday\b/i.test(summary);
  }

  function getNextDayStr(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const next = new Date(y, m - 1, d);
    return dateStr;
  }

  function openBirthdayModal(defaultName = '') {
    const backdrop = document.getElementById('birthday-modal-backdrop');
    const nameInput = document.getElementById('birthday-name');
    const dateInput = document.getElementById('birthday-date');
    const form = document.getElementById('birthday-form');
    if (!backdrop) return;
    if (form) form.reset();
    if (nameInput && defaultName) {
      nameInput.value = defaultName;
    }
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    if (nameInput) setTimeout(() => nameInput.focus(), 60);
  }

  function closeBirthdayModal() {
    const backdrop = document.getElementById('birthday-modal-backdrop');
    const form = document.getElementById('birthday-form');
    if (form) form.reset();
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function init() {
    const openBtn = document.getElementById('add-birthday-btn');
    const openSelfBtn = document.getElementById('add-my-birthday-btn');
    const backdrop = document.getElementById('birthday-modal-backdrop');
    const closeBtn = document.getElementById('birthday-modal-close-btn');
    const cancelBtn = document.getElementById('cancel-birthday-btn');
    const form = document.getElementById('birthday-form');
    const submitBtn = document.getElementById('save-birthday-btn');

    if (openBtn) {
      openBtn.addEventListener('click', () => openBirthdayModal(''));
    }
    if (openSelfBtn) {
      openSelfBtn.addEventListener('click', () => {
        const me = localStorage.getItem('famcal-user-profile') || '';
        openBirthdayModal(me);
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closeBirthdayModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeBirthdayModal);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeBirthdayModal();
      });
    }

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameEl = document.getElementById('birthday-name');
        const dateEl = document.getElementById('birthday-date');
        const name = (nameEl ? nameEl.value : '').trim();
        const dateVal = dateEl ? dateEl.value : '';
        if (!name || !dateVal) return;

        const payload = {
          summary: `🎂 ${name}'s Birthday`,
          description: `[Category: Birthday] [Member: Other]`,
          allDay: true,
          start: dateVal,
          end: getNextDayStr(dateVal),
          recurrence: ['RRULE:FREQ=YEARLY']
        };

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
        }

        try {
          const res = await fetch('/api/calendar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) {
            const errText = await res.text();
            throw new Error(`HTTP ${res.status}: ${errText}`);
          }
          closeBirthdayModal();
          const refreshBtn = document.getElementById('refresh-btn');
          if (refreshBtn) refreshBtn.click();
        } catch (err) {
          alert(`Could not save birthday: ${err.message}`);
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Save Birthday';
          }
        }
      });
    }
  }

  window.FamCalBirthdays = {
    isBirthdayEvent,
    openModal: openBirthdayModal,
    closeModal: closeBirthdayModal
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
