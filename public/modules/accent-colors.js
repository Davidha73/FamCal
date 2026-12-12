// JustUs - Accent Color Picker Module
(function () {
  'use strict';

  const STORAGE_KEY = 'famcal-accent-color';
  const DEFAULT_ACCENT = 'gold';
  const ACCENT_LABELS = {
    gold: 'iPhone Gold',
    coral: 'Coral',
    iris: 'Iris',
    teal: 'Teal',
    rose: 'Rose',
    blue: 'Blue'
  };

  function applyAccent(colorKey) {
    const key = ACCENT_LABELS[colorKey] ? colorKey : DEFAULT_ACCENT;
    document.documentElement.setAttribute('data-accent', key);
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch (_) {}

    const labelEl = document.getElementById('accent-color-label');
    if (labelEl) {
      labelEl.textContent = ACCENT_LABELS[key];
    }

    const swatches = document.querySelectorAll('.accent-swatch');
    swatches.forEach((btn) => {
      const isActive = btn.dataset.accent === key;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  // Apply immediately to avoid flash of default color
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || DEFAULT_ACCENT;
    if (ACCENT_LABELS[saved]) {
      document.documentElement.setAttribute('data-accent', saved);
    }
  } catch (_) {}

  function init() {
    const picker = document.getElementById('accent-picker-row');
    const saved = localStorage.getItem(STORAGE_KEY) || DEFAULT_ACCENT;
    applyAccent(saved);

    if (!picker) return;
    picker.addEventListener('click', (e) => {
      const btn = e.target.closest('.accent-swatch');
      if (!btn || !btn.dataset.accent) return;
      applyAccent(btn.dataset.accent);
    });
  }

  window.FamCalAccent = {
    apply: applyAccent,
    get: () => localStorage.getItem(STORAGE_KEY) || DEFAULT_ACCENT
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
