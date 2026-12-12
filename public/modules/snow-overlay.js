// JustUs - Lightweight December-only snowfall & blizzard overlay (adapted from FlowSuite)
(function () {
  'use strict';

  const SNOW_KEY = 'famcal-snow-enabled';
  const BLIZZARD_KEY = 'famcal-blizzard-enabled';

  const isDecember = new Date().getMonth() === 11;
  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  let activeCleanup = null;
  let isSnowOn = localStorage.getItem(SNOW_KEY) !== 'false';
  let isBlizzardOn = localStorage.getItem(BLIZZARD_KEY) !== 'false';
  let activeTriggerBlizzard = () => {};
  let activeApplyBlizzardEnabled = () => {};

  function startSnow() {
    if (activeCleanup || !isDecember || reducedMotion) return;

    document.documentElement.classList.add('is-december-snow');

    const canvas = document.createElement('canvas');
    canvas.className = 'justus-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      document.documentElement.classList.remove('is-december-snow');
      return;
    }

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const BASE_FLAKES = 55;
    const BLIZZARD_FLAKES = 520;
    const SETTLE_DURATION = 0.6;
    const MIN_BLIZZARD_INTERVAL_MS = 1 * 60 * 1000;
    const MAX_BLIZZARD_INTERVAL_MS = 3 * 60 * 1000;
    const BLIZZARD_DURATION_MS = 10000;
    const BASE_DRIFT_PX = 6;
    const MAX_DRIFT_PX = 38;
    const flakes = [];
    let floorY = 0;
    let frameCount = 0;
    let blizzardIntensity = 0;
    let targetIntensity = 0;
    let driftLevel = 0;
    let blizzardWindDir = 1;
    let blizzardStartTimer = 0;
    let blizzardEndTimer = 0;
    let lastDriftPx = BASE_DRIFT_PX;

    function clearBlizzardTimers() {
      if (blizzardStartTimer) {
        clearTimeout(blizzardStartTimer);
        blizzardStartTimer = 0;
      }
      if (blizzardEndTimer) {
        clearTimeout(blizzardEndTimer);
        blizzardEndTimer = 0;
      }
    }

    function runBlizzardNow() {
      clearBlizzardTimers();
      blizzardWindDir = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.6);
      targetIntensity = 1;
      blizzardEndTimer = setTimeout(() => {
        blizzardEndTimer = 0;
        targetIntensity = 0;
        if (isBlizzardOn) scheduleNextBlizzard();
      }, BLIZZARD_DURATION_MS);
    }

    function scheduleNextBlizzard() {
      clearBlizzardTimers();
      if (!isBlizzardOn) return;
      const delay = MIN_BLIZZARD_INTERVAL_MS + Math.random() * (MAX_BLIZZARD_INTERVAL_MS - MIN_BLIZZARD_INTERVAL_MS);
      blizzardStartTimer = setTimeout(() => {
        blizzardStartTimer = 0;
        if (isBlizzardOn) runBlizzardNow();
      }, delay);
    }

    function getFloorY() {
      const nav = document.getElementById('app-bottom-nav') || document.querySelector('.bottom-nav-bar');
      if (nav) {
        const rect = nav.getBoundingClientRect();
        if (rect.height > 0 && rect.top > 0) {
          return rect.top - 1;
        }
      }
      return height;
    }

    function spawnFlake(randomY = true) {
      const maxY = floorY > 0 ? floorY : window.innerHeight;
      return {
        x: Math.random() * Math.max(width, window.innerWidth),
        y: randomY ? Math.random() * maxY : -6,
        r: 1 + Math.random() * 1.8,
        vy: 14 + Math.random() * 22,
        vx: -6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        sway: 6 + Math.random() * 10,
        alpha: 0.35 + Math.random() * 0.5,
        settle: 0
      };
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      floorY = getFloorY();
    }

    resize();
    for (let i = 0; i < BASE_FLAKES; i += 1) {
      flakes.push(spawnFlake(true));
    }
    scheduleNextBlizzard();

    function tick(now) {
      rafId = 0;
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (blizzardIntensity < targetIntensity) {
        blizzardIntensity = Math.min(targetIntensity, blizzardIntensity + dt * 0.45);
      } else if (blizzardIntensity > targetIntensity) {
        blizzardIntensity = Math.max(targetIntensity, blizzardIntensity - dt * 0.35);
      }

      if (targetIntensity > 0) {
        driftLevel = Math.min(1, driftLevel + dt / (BLIZZARD_DURATION_MS / 1000));
      } else if (driftLevel > 0) {
        driftLevel = Math.max(0, driftLevel - dt * 0.28);
      }

      const driftPx = Math.round((BASE_DRIFT_PX + (MAX_DRIFT_PX - BASE_DRIFT_PX) * driftLevel) * 10) / 10;
      if (driftPx !== lastDriftPx) {
        lastDriftPx = driftPx;
        document.documentElement.style.setProperty('--snow-drift-height', `${driftPx}px`);
      }

      const targetFlakes = Math.round(BASE_FLAKES + (BLIZZARD_FLAKES - BASE_FLAKES) * blizzardIntensity);
      if (flakes.length < targetFlakes) {
        const toAdd = Math.min(14, targetFlakes - flakes.length);
        for (let j = 0; j < toAdd; j += 1) {
          flakes.push(spawnFlake(false));
        }
      }

      frameCount += 1;
      if (frameCount % 20 === 0) {
        floorY = getFloorY();
      }

      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.dataset.theme === 'dark';

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        let alpha = f.alpha;

        if (f.settle > 0) {
          f.settle -= dt;
          if (f.settle <= 0) {
            if (flakes.length > targetFlakes) {
              flakes.splice(i, 1);
              i -= 1;
            } else {
              flakes[i] = spawnFlake(false);
            }
            continue;
          }
          alpha *= f.settle / SETTLE_DURATION;
        } else {
          f.phase += dt * (1.1 + blizzardIntensity * 2.2);
          f.y += f.vy * (1 + blizzardIntensity * 3.8) * dt;
          const gust = Math.sin(now * 0.002 + f.phase * 0.35) * 70;
          const wind = (blizzardWindDir * 280 + gust) * blizzardIntensity;
          f.x += (f.vx + wind + Math.sin(f.phase) * f.sway * (1 + blizzardIntensity * 1.4)) * dt;

          if (f.x < -8) f.x = width + 8;
          else if (f.x > width + 8) f.x = -8;

          const stopY = floorY - f.r;
          if (f.y >= stopY) {
            f.y = stopY;
            f.settle = SETTLE_DURATION;
          }
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${alpha})`
          : `rgba(148, 163, 184, ${alpha * 0.75})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    }

    function onVisibilityChange() {
      if (!document.hidden && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = requestAnimationFrame(tick);

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      clearBlizzardTimers();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.documentElement.classList.remove('is-december-snow');
      document.documentElement.style.removeProperty('--snow-drift-height');
      canvas.remove();
      activeCleanup = null;
      activeTriggerBlizzard = () => {};
      activeApplyBlizzardEnabled = () => {};
    }

    activeTriggerBlizzard = runBlizzardNow;
    activeApplyBlizzardEnabled = (enabled) => {
      if (enabled) {
        if (!blizzardStartTimer && !blizzardEndTimer) scheduleNextBlizzard();
      } else {
        clearBlizzardTimers();
        targetIntensity = 0;
      }
    };
    activeCleanup = cleanup;
  }

  function init() {
    const section = document.getElementById('settings-snow-section');
    const snowToggle = document.getElementById('snow-toggle-input');
    const blizzardToggle = document.getElementById('blizzard-toggle-input');
    const blizzardBtn = document.getElementById('trigger-blizzard-btn');

    if (!isDecember || reducedMotion) {
      if (section) section.classList.add('hidden');
      return;
    }

    if (section) section.classList.remove('hidden');

    if (snowToggle) {
      snowToggle.checked = isSnowOn;
      snowToggle.addEventListener('change', () => {
        isSnowOn = snowToggle.checked;
        try { localStorage.setItem(SNOW_KEY, isSnowOn ? 'true' : 'false'); } catch (_) {}
        if (isSnowOn) startSnow();
        else if (activeCleanup) activeCleanup();
      });
    }

    if (blizzardToggle) {
      blizzardToggle.checked = isBlizzardOn;
      blizzardToggle.addEventListener('change', () => {
        isBlizzardOn = blizzardToggle.checked;
        try { localStorage.setItem(BLIZZARD_KEY, isBlizzardOn ? 'true' : 'false'); } catch (_) {}
        activeApplyBlizzardEnabled(isBlizzardOn);
      });
    }

    if (blizzardBtn) {
      blizzardBtn.addEventListener('click', () => {
        if (!isSnowOn) {
          isSnowOn = true;
          if (snowToggle) snowToggle.checked = true;
          try { localStorage.setItem(SNOW_KEY, 'true'); } catch (_) {}
          startSnow();
        }
        activeTriggerBlizzard();
      });
    }

    if (isSnowOn) startSnow();
  }

  window.FamCalSnow = {
    triggerBlizzard: () => {
      if (!isSnowOn && isDecember && !reducedMotion) {
        isSnowOn = true;
        startSnow();
      }
      activeTriggerBlizzard();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
