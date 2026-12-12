// JustUs - "What's New" First-Open Update Sheet
(function () {
  'use strict';

  const APP_VERSION = '2.33.0';
  const SEEN_KEY = 'famcal-last-seen-version';

  const HIGHLIGHTS = [
    { icon: 'card_giftcard', title: 'Secret Christmas Lists', text: 'Others can claim gift items without spoiling the surprise for the list author.' },
    { icon: 'cake', title: 'Yearly Birthdays', text: 'Add birthdays in Settings to save them yearly to Google Calendar with a unique highlight.' },
    { icon: 'add_reaction', title: 'Message Reactions', text: 'Press and hold any message to react with emoji and notify the author.' },
    { icon: 'ac_unit', title: 'December Snow & Blizzards', text: 'Enjoy settling snow, scalloped drifts, and occasional blizzards with live Settings controls.' },
    { icon: 'palette', title: 'OLED Black & Slide-Up Sheets', text: 'True black dark mode, custom Highlight Colours, unified iOS sheets, and Agenda actions.' }
  ];

  function openWhatsNew() {
    const backdrop = document.getElementById('whats-new-backdrop');
    const listEl = document.getElementById('whats-new-list');
    const versionEl = document.getElementById('whats-new-version');
    if (!backdrop) return;

    if (versionEl) versionEl.textContent = `Version ${APP_VERSION}`;
    if (listEl) {
      listEl.innerHTML = HIGHLIGHTS.map((item) =>
        `<li class="whats-new-item">` +
          `<span class="material-symbols-rounded whats-new-icon" aria-hidden="true">${item.icon}</span>` +
          `<div class="whats-new-item-text">` +
            `<strong>${item.title}</strong>` +
            `<span>${item.text}</span>` +
          `</div>` +
        `</li>`
      ).join('');
    }

    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeWhatsNew() {
    const backdrop = document.getElementById('whats-new-backdrop');
    if (backdrop) {
      backdrop.classList.add('hidden');
      backdrop.setAttribute('aria-hidden', 'true');
    }
    try {
      localStorage.setItem(SEEN_KEY, APP_VERSION);
    } catch (_) {}
  }

  function init() {
    const backdrop = document.getElementById('whats-new-backdrop');
    const closeBtn = document.getElementById('whats-new-close-btn');
    const doneBtn = document.getElementById('whats-new-done-btn');

    if (closeBtn) closeBtn.addEventListener('click', closeWhatsNew);
    if (doneBtn) doneBtn.addEventListener('click', closeWhatsNew);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeWhatsNew();
      });
    }

    let seenVersion = null;
    try {
      seenVersion = localStorage.getItem(SEEN_KEY);
    } catch (_) {}

    if (seenVersion !== APP_VERSION) {
      setTimeout(openWhatsNew, 450);
    }
  }

  window.FamCalWhatsNew = {
    open: openWhatsNew,
    close: closeWhatsNew,
    version: APP_VERSION
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
