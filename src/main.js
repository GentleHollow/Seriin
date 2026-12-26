import './style.css';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initScene } from './scene.js';
import { initScroll } from './scroll.js';

async function boot() {
  const urlParams = new URLSearchParams(window.location.search);
  const hud = document.getElementById('debug-hud');
  if (hud) {
    const showDebug = urlParams.get('debug') === '1';
    hud.classList.toggle('hidden', !showDebug);
    hud.classList.toggle('visible', showDebug);
  }

  const fallbackEl = document.getElementById('webgl-fallback');
  if (fallbackEl) {
    fallbackEl.classList.add('hidden');
    fallbackEl.classList.remove('flex');
  }

  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingBar = document.getElementById('loading-bar');

  try {
    const sceneContext = await initScene((pct) => {
      if (loadingBar) loadingBar.style.width = `${Math.max(8, pct)}%`;
    });

    initScroll(sceneContext);

    if (loadingBar) loadingBar.style.width = '100%';

    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );

    if (loadingOverlay) {
      setTimeout(() => {
        loadingOverlay.style.transition = 'opacity 500ms ease-out, visibility 500ms ease-out';
        loadingOverlay.style.opacity = '0';
        loadingOverlay.style.visibility = 'hidden';
        loadingOverlay.style.pointerEvents = 'none';
        setTimeout(() => loadingOverlay.remove(), 520);
      }, 1000);
    }

    document.addEventListener('visibilitychange', () => {
      sceneContext.setPaused(document.hidden);
      if (document.hidden) {
        ScrollTrigger.getAll().forEach((st) => st.disable(false));
      } else {
        ScrollTrigger.getAll().forEach((st) => st.enable(false));
        ScrollTrigger.refresh();
      }
    });
  } catch (err) {
    console.error('[SÉRIN Boot Error]', err);
    if (loadingOverlay) {
      loadingOverlay.innerHTML = `
        <span class="font-serif text-2xl font-light mb-2">SÉRIN</span>
        <span class="text-xs uppercase tracking-[0.2em] text-[#9A958E]">Failed to load 3D asset.</span>
      `;
    }
  }
}

boot();