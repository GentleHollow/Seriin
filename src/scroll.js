import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { computeHeroMetrics } from './metrics.js';

gsap.registerPlugin(ScrollTrigger);

function smoothRange(val, start, end) {
  const t = THREE.MathUtils.clamp((val - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}

export function initScroll(sceneContext) {
  const {
    scene,
    camera,
    lights,
    lightState,
    groups,
    nodes,
    materials,
    renderFrame,
    onResize,
    onTick,
  } = sceneContext;
  const { tiltGroup, spinGroup } = groups;
  const { bulletNode, innerPlugNode } = nodes;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDebug = new URLSearchParams(window.location.search).get('debug') === '1';
  const htmlEl = document.documentElement;
  const scrollTrack = document.getElementById('scroll-track');
  const bgLayer = document.getElementById('bg-layer');

  const progressBar = document.getElementById('scroll-progress');
  const scrollCue = document.getElementById('scroll-cue');
  const heroCopy = document.getElementById('hero-copy');
  const craftCopy = document.getElementById('craft-copy');
  const bevelCopy = document.getElementById('bevel-copy');
  const shadesCopy = document.getElementById('shades-copy');
  const shadeMeta = document.getElementById('shade-meta');

  const uiVarTargets = [
    document.getElementById('editorial-stage'),
    document.getElementById('site-header'),
    document.getElementById('slide-nav'),
    progressBar,
    document.getElementById('cursor-dot'),
    document.getElementById('cursor-ring'),
  ].filter(Boolean);

  const slideDots = Array.from(document.querySelectorAll('.slide-dot'));
  const slideCounter = document.getElementById('slide-counter');

  const debugScroll = isDebug ? document.getElementById('debug-scroll') : null;
  const debugProfile = isDebug ? document.getElementById('debug-profile') : null;
  const debugScale = isDebug ? document.getElementById('debug-scale') : null;
  const debugBullet = isDebug ? document.getElementById('debug-bullet') : null;
  const debugPlug = isDebug ? document.getElementById('debug-plug') : null;
  const debugCam = isDebug ? document.getElementById('debug-cam') : null;
  const debugShade = isDebug ? document.getElementById('debug-shade') : null;

  let metrics = computeHeroMetrics(camera);

  const defaultLightShade = CONFIG.SHADES['No. 02'];
  const state = {
    progress: 0,
    inversionProgress: 0,
    activeShade: 'No. 02',
    swatchColor: new THREE.Color(defaultLightShade.color),
    swatchSheenColor: new THREE.Color(defaultLightShade.sheenColor),
    swatchRoughness: defaultLightShade.roughness,
    swatchClearcoat: defaultLightShade.clearcoat,
    swatchClearcoatRoughness: defaultLightShade.clearcoatRoughness,
    swatchSheen: defaultLightShade.sheen,
    swatchSheenRoughness: defaultLightShade.sheenRoughness,
  };

  const animProxy = {
    bulletY: CONFIG.BULLET_HIDDEN_Y,
    bulletRotY: -3 * Math.PI,
    travel: 0,
    tiltFactor: 0,
    spinY: 0,
    camY: 0,
    inv: 0,
  };

  const darkC = CONFIG.COLORS.dark;
  const lightC = CONFIG.COLORS.light;
  const bulletDarkPBR = CONFIG.BULLET_DARK_PBR;
  const lerpColor = new THREE.Color();

  const colorCache = { text: -1, muted: -1, accent: -1 };
  let lastInv = -1;
  let lastNavLight = null;
  let lastProgressScale = -1;
  let lastCueOpacity = -1;
  const copyCache = new WeakMap();

  function setScopedColorVar(key, name, color) {
    const hexInt = color.getHex();
    if (colorCache[key] === hexInt) return;
    colorCache[key] = hexInt;
    const hex = `#${hexInt.toString(16).padStart(6, '0')}`;
    for (let i = 0; i < uiVarTargets.length; i++) {
      uiVarTargets[i].style.setProperty(name, hex);
    }
  }

  let activeSlideIndex = 0;
  let navTargetIndex = null;
  let autoScrollTween = null;
  const autoScrollObj = { y: 0 };

  function getNearestSlideIndex(progress01) {
    let closestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < CONFIG.SNAP_POINTS.length; i++) {
      const diff = Math.abs(progress01 - CONFIG.SNAP_POINTS[i]);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    }
    return closestIdx;
  }

  function updateSlideNav(progress01) {
    const idx = getNearestSlideIndex(progress01);
    if (idx === activeSlideIndex && slideCounter?.dataset.init === '1') return;

    activeSlideIndex = idx;
    slideDots.forEach((dot, i) => {
      const isCurrent = i === idx;
      dot.classList.toggle('active', isCurrent);
      if (isCurrent) {
        dot.setAttribute('aria-current', 'step');
      } else {
        dot.removeAttribute('aria-current');
      }
    });

    if (slideCounter) {
      const totalStr = String(CONFIG.SLIDES.length).padStart(2, '0');
      slideCounter.textContent = `${CONFIG.SLIDES[idx].num} / ${totalStr}`;
      slideCounter.dataset.init = '1';
    }
  }

  function cancelAutoScroll() {
    if (autoScrollTween) {
      autoScrollTween.kill();
      autoScrollTween = null;
    }
    navTargetIndex = null;
  }

  function goToSlide(targetIdx) {
    if (!scrollTrack) return;
    const clampedIdx = THREE.MathUtils.clamp(targetIdx, 0, CONFIG.SLIDES.length - 1);
    const maxScroll = Math.max(scrollTrack.offsetHeight - window.innerHeight, 0);
    const currentProgress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    const targetProgressVal = CONFIG.SNAP_POINTS[clampedIdx];
    const targetY = targetProgressVal * maxScroll;

    cancelAutoScroll();
    navTargetIndex = clampedIdx;

    if (prefersReducedMotion) {
      window.scrollTo({ top: targetY, behavior: 'instant' });
      navTargetIndex = null;
      return;
    }

    const dist = Math.abs(targetProgressVal - currentProgress);
    const duration = THREE.MathUtils.clamp(0.65 + dist * 1.9, 0.8, 1.35);

    autoScrollObj.y = window.scrollY;
    autoScrollTween = gsap.to(autoScrollObj, {
      y: targetY,
      duration,
      ease: 'sine.inOut',
      onUpdate: () => {
        window.scrollTo({ top: autoScrollObj.y, behavior: 'instant' });
      },
      onComplete: () => {
        autoScrollTween = null;
        navTargetIndex = null;
      },
    });
  }

  window.addEventListener('wheel', cancelAutoScroll, { passive: true });
  window.addEventListener('touchstart', cancelAutoScroll, { passive: true });

  function applyTransformAndPlug() {
    const bulletT = THREE.MathUtils.clamp(
      (animProxy.bulletY - CONFIG.BULLET_HIDDEN_Y) /
        (CONFIG.BULLET_EXTENDED_Y - CONFIG.BULLET_HIDDEN_Y),
      0,
      1
    );

    const openMidY = THREE.MathUtils.lerp(
      CONFIG.CLOSED_MID_Y_OFFSET,
      CONFIG.OPEN_MID_Y_OFFSET,
      bulletT
    );

    const startScale = THREE.MathUtils.lerp(metrics.heroScale, metrics.openHeroScale, bulletT);
    const baseScale = THREE.MathUtils.lerp(startScale, metrics.restScale, animProxy.travel);
    const currentScale = THREE.MathUtils.lerp(baseScale, metrics.shadesScale, animProxy.inv);

    const heroCenterY = openMidY * startScale + metrics.openHeroMidY * bulletT;
    const basePosY = THREE.MathUtils.lerp(heroCenterY, metrics.restY, animProxy.travel);
    const currentPosY = THREE.MathUtils.lerp(basePosY, metrics.shadesY, animProxy.inv);
    const currentPosX = THREE.MathUtils.lerp(0, metrics.restX, animProxy.travel);

    if (bulletNode) {
      bulletNode.position.y = animProxy.bulletY;
      bulletNode.rotation.y = animProxy.bulletRotY;
    }

    if (bulletNode && innerPlugNode) {
      const shouldShowPlug = bulletNode.position.y <= CONFIG.INNER_PLUG_HIDE_Y;
      if (innerPlugNode.visible !== shouldShowPlug) {
        innerPlugNode.visible = shouldShowPlug;
      }
    }

    tiltGroup.scale.setScalar(currentScale);
    tiltGroup.position.set(currentPosX, currentPosY, 0);
    tiltGroup.rotation.z = animProxy.tiltFactor * metrics.tiltAngle;
    spinGroup.rotation.y = animProxy.spinY;
    camera.position.y = animProxy.camY;

    lightState.baseKeyX = 3 - Math.sin(animProxy.spinY) * 1.5;
    if (prefersReducedMotion && lights.keyLight) {
      lights.keyLight.position.x = lightState.baseKeyX;
    }

    if (isDebug) {
      if (debugScale) debugScale.textContent = `Scale: ${currentScale.toFixed(3)}`;
      if (debugBullet && bulletNode) {
        debugBullet.textContent = `Bullet Y: ${bulletNode.position.y.toFixed(3)}`;
      }
      if (debugPlug && innerPlugNode) {
        debugPlug.textContent = `InnerPlug: ${innerPlugNode.visible}`;
      }
      if (debugCam) {
        debugCam.textContent = `Camera: ${camera.position.x.toFixed(1)}, ${camera.position.y.toFixed(
          1
        )}, ${camera.position.z.toFixed(1)}`;
      }
    }
  }

  function updateInversionAndColors(p, force = false) {
    state.inversionProgress = p;
    if (!force && p !== 0 && p !== 1 && Math.abs(p - lastInv) < 0.0003) return;
    lastInv = p;

    if (bgLayer) {
      bgLayer.style.opacity = p.toFixed(4);
    }

    lerpColor.copy(darkC.text).lerp(lightC.text, p);
    setScopedColorVar('text', '--text-color', lerpColor);

    lerpColor.copy(darkC.muted).lerp(lightC.muted, p);
    setScopedColorVar('muted', '--muted-color', lerpColor);

    lerpColor.copy(darkC.accent).lerp(lightC.accent, p);
    setScopedColorVar('accent', '--accent-color', lerpColor);

    const isLight = p > 0.5;
    if (isLight !== lastNavLight) {
      lastNavLight = isLight;
      htmlEl.classList.toggle('nav-light', isLight);
    }

    if (lights.ambientLight) {
      lerpColor.copy(darkC.ambientLight).lerp(lightC.ambientLight, p);
      lights.ambientLight.color.copy(lerpColor);
      lights.ambientLight.intensity = THREE.MathUtils.lerp(0.85, 1.0, p);
    }
    if (lights.keyLight) {
      lerpColor.copy(darkC.keyLight).lerp(lightC.keyLight, p);
      lights.keyLight.color.copy(lerpColor);
      lights.keyLight.intensity = THREE.MathUtils.lerp(2.3, 2.75, p);
    }
    if (lights.rimLight) {
      lerpColor.copy(darkC.rimLight).lerp(lightC.rimLight, p);
      lights.rimLight.color.copy(lerpColor);
      lightState.baseRimIntensity = THREE.MathUtils.lerp(1.7, 1.15, p);
      lights.rimLight.intensity = lightState.baseRimIntensity + lightState.rimPulse;
    }

    scene.environmentIntensity = THREE.MathUtils.lerp(darkC.envIntensity, lightC.envIntensity, p);

    if (materials.bullet) {
      lerpColor.copy(darkC.bullet).lerp(state.swatchColor, p);
      materials.bullet.color.copy(lerpColor);
      materials.bullet.roughness = THREE.MathUtils.lerp(
        bulletDarkPBR.roughness,
        state.swatchRoughness,
        p
      );
      materials.bullet.clearcoat = THREE.MathUtils.lerp(
        bulletDarkPBR.clearcoat,
        state.swatchClearcoat,
        p
      );
      materials.bullet.clearcoatRoughness = THREE.MathUtils.lerp(
        bulletDarkPBR.clearcoatRoughness,
        state.swatchClearcoatRoughness,
        p
      );
      if (CONFIG.ENABLE_BULLET_SHEEN) {
        materials.bullet.sheen = THREE.MathUtils.lerp(bulletDarkPBR.sheen, state.swatchSheen, p);
        materials.bullet.sheenRoughness = THREE.MathUtils.lerp(
          bulletDarkPBR.sheenRoughness,
          state.swatchSheenRoughness,
          p
        );
        lerpColor.copy(darkC.bulletSheen).lerp(state.swatchSheenColor, p);
        materials.bullet.sheenColor.copy(lerpColor);
      }
      materials.bullet.envMapIntensity = THREE.MathUtils.lerp(
        bulletDarkPBR.envMapIntensity,
        0.52,
        p
      );
    }

    if (CONFIG.INVERT_CASING && materials.casing) {
      lerpColor.copy(darkC.casing).lerp(lightC.casing, p);
      materials.casing.color.copy(lerpColor);
      materials.casing.metalness = THREE.MathUtils.lerp(0.94, 0.84, p);
      materials.casing.roughness = THREE.MathUtils.lerp(0.1, 0.22, p);
      materials.casing.clearcoat = THREE.MathUtils.lerp(0.85, 0.35, p);
      materials.casing.clearcoatRoughness = THREE.MathUtils.lerp(0.05, 0.12, p);
    }

    if (materials.collar) {
      lerpColor.copy(darkC.collar).lerp(lightC.collar, p);
      materials.collar.color.copy(lerpColor);
      materials.collar.metalness = THREE.MathUtils.lerp(0.25, 0.94, p);
      materials.collar.roughness = THREE.MathUtils.lerp(0.05, 0.14, p);
      materials.collar.clearcoat = THREE.MathUtils.lerp(1.0, 0.65, p);
      materials.collar.clearcoatRoughness = THREE.MathUtils.lerp(0.02, 0.08, p);
    }
  }

  function applyCopyBlock(el, opacity, yOffset, allowPointer = false) {
    if (!el) return;
    const op = Math.round(opacity * 1000) / 1000;
    const y = Math.round(yOffset * 10) / 10;
    const pe = allowPointer && op > 0.25 ? 'auto' : 'none';
    const vis = op === 0 ? 'hidden' : 'visible';
    const prev = copyCache.get(el);
    if (prev && prev.op === op && (op === 0 || prev.y === y) && prev.pe === pe && prev.vis === vis) {
      return;
    }
    copyCache.set(el, { op, y, pe, vis });
    el.style.opacity = op;
    el.style.visibility = vis;
    el.style.transform = `translate3d(0, ${y}px, 0)`;
    el.style.pointerEvents = pe;
  }

  function updateEditorialCopy(pct) {
    if (scrollCue) {
      const cueOp = Math.round(0.72 * Math.max(0, 1 - pct / 8) * 1000) / 1000;
      if (cueOp !== lastCueOpacity) {
        lastCueOpacity = cueOp;
        scrollCue.style.opacity = cueOp;
        scrollCue.style.visibility = cueOp === 0 ? 'hidden' : 'visible';
      }
    }

    const heroIn = easeOutQuad(THREE.MathUtils.clamp((pct - 5) / 11, 0, 1));
    const heroOut = smoothRange(pct, 27, 33);
    applyCopyBlock(heroCopy, heroIn * (1 - heroOut), (1 - heroIn) * 28 - heroOut * 18, false);

    const craftIn = smoothRange(pct, 36, 41.5);
    const craftOut = smoothRange(pct, 50, 54.5);
    applyCopyBlock(craftCopy, craftIn * (1 - craftOut), (1 - craftIn) * 24 - craftOut * 18, false);

    const bevelIn = smoothRange(pct, 56, 62);
    const bevelOut = smoothRange(pct, 71, 74.5);
    applyCopyBlock(bevelCopy, bevelIn * (1 - bevelOut), (1 - bevelIn) * 24 - bevelOut * 18, false);

    const shadesIn = smoothRange(pct, 88, 95);
    applyCopyBlock(shadesCopy, shadesIn, (1 - shadesIn) * 24, true);
  }

  const tl = gsap.timeline({ paused: true });

  tl.to(
    animProxy,
    {
      bulletY: CONFIG.BULLET_EXTENDED_Y,
      bulletRotY: 0.0,
      ease: 'power1.inOut',
      duration: 22,
    },
    0
  )
    .to(
      animProxy,
      {
        travel: 1,
        ease: 'power2.inOut',
        duration: 18,
      },
      26
    )
    .to(
      animProxy,
      {
        tiltFactor: 1,
        ease: 'power2.out',
        duration: 12,
      },
      46
    )
    .to(
      animProxy,
      {
        spinY: Math.PI * 2,
        ease: 'none',
        duration: 28,
      },
      46
    )
    .to(
      animProxy,
      {
        inv: 1,
        tiltFactor: 0,
        ease: 'power2.inOut',
        duration: 15,
      },
      75
    )
    .to(
      animProxy,
      {
        keyframes: [
          { camY: 0.14, duration: 7.5, ease: 'power2.out' },
          { camY: 0, duration: 7.5, ease: 'power2.inOut' },
        ],
      },
      75
    )
    .to({}, { duration: 10 }, 90);

  let targetProgress = 0;
  let smoothProgress = 0;
  let lastAppliedProgress = -1;

  function applyAll(progress01) {
    state.progress = progress01 * 100;
    applyTransformAndPlug();
    updateInversionAndColors(animProxy.inv);
    updateEditorialCopy(state.progress);
    updateSlideNav(progress01);

    if (progressBar) {
      const scaleX = Math.round(progress01 * 10000) / 10000;
      if (scaleX !== lastProgressScale) {
        lastProgressScale = scaleX;
        progressBar.style.transform = `scaleX(${scaleX})`;
      }
    }

    if (isDebug) {
      if (debugScroll) debugScroll.textContent = `Scroll: ${state.progress.toFixed(1)}%`;
      if (debugProfile) debugProfile.textContent = `Profile: ${metrics.profileName}`;
    }
  }

  ScrollTrigger.config({ ignoreMobileResize: true });

  ScrollTrigger.create({
    trigger: '#scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    snap: prefersReducedMotion
      ? false
      : {
          snapTo: CONFIG.SNAP_POINTS,
          directional: true,
          inertia: false,
          delay: 0.18,
          duration: { min: 0.45, max: 0.9 },
          ease: 'sine.inOut',
        },
    onUpdate: (self) => {
      targetProgress = self.progress;
    },
  });

  function syncMetrics() {
    metrics = computeHeroMetrics(camera);
    lastAppliedProgress = smoothProgress;
    tl.progress(smoothProgress);
    applyAll(smoothProgress);
    renderFrame();
  }
  onResize(syncMetrics);

  slideDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = Number(dot.getAttribute('data-slide'));
      if (!Number.isNaN(idx)) goToSlide(idx);
    });
  });

  document.querySelectorAll('header a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = anchor.getAttribute('href').substring(1);
      const slideIdx = CONFIG.NAV_SLIDE_INDEX[targetId];
      if (slideIdx !== undefined) goToSlide(slideIdx);
    });
  });

  const shadeButtons = Array.from(document.querySelectorAll('.shade-btn'));
  const targetColor = new THREE.Color();
  const targetSheen = new THREE.Color();
  let shadeMetaTimer = null;

  const swatchTweenProxy = {
    r: state.swatchColor.r,
    g: state.swatchColor.g,
    b: state.swatchColor.b,
    sr: state.swatchSheenColor.r,
    sg: state.swatchSheenColor.g,
    sb: state.swatchSheenColor.b,
    roughness: defaultLightShade.roughness,
    clearcoat: defaultLightShade.clearcoat,
    clearcoatRoughness: defaultLightShade.clearcoatRoughness,
    sheen: defaultLightShade.sheen,
    sheenRoughness: defaultLightShade.sheenRoughness,
  };

  function selectShade(shadeKey) {
    const shadeData = CONFIG.SHADES[shadeKey];
    if (!shadeData) return;

    shadeButtons.forEach((b) => {
      const isActive = b.getAttribute('data-shade') === shadeKey;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-pressed', String(isActive));
    });

    if (shadeMeta) {
      clearTimeout(shadeMetaTimer);
      shadeMeta.style.opacity = '0';
      shadeMetaTimer = setTimeout(() => {
        shadeMeta.textContent = `${shadeKey} · ${shadeData.finish} · ${shadeData.mood}`;
        shadeMeta.style.opacity = '1';
      }, 150);
    }

    targetColor.set(shadeData.color);
    targetSheen.set(shadeData.sheenColor);

    gsap.killTweensOf(swatchTweenProxy);

    swatchTweenProxy.r = state.swatchColor.r;
    swatchTweenProxy.g = state.swatchColor.g;
    swatchTweenProxy.b = state.swatchColor.b;
    swatchTweenProxy.sr = state.swatchSheenColor.r;
    swatchTweenProxy.sg = state.swatchSheenColor.g;
    swatchTweenProxy.sb = state.swatchSheenColor.b;
    swatchTweenProxy.roughness = state.swatchRoughness;
    swatchTweenProxy.clearcoat = state.swatchClearcoat;
    swatchTweenProxy.clearcoatRoughness = state.swatchClearcoatRoughness;
    swatchTweenProxy.sheen = state.swatchSheen;
    swatchTweenProxy.sheenRoughness = state.swatchSheenRoughness;

    state.activeShade = shadeKey;

    gsap.to(swatchTweenProxy, {
      r: targetColor.r,
      g: targetColor.g,
      b: targetColor.b,
      sr: targetSheen.r,
      sg: targetSheen.g,
      sb: targetSheen.b,
      roughness: shadeData.roughness,
      clearcoat: shadeData.clearcoat,
      clearcoatRoughness: shadeData.clearcoatRoughness,
      sheen: shadeData.sheen,
      sheenRoughness: shadeData.sheenRoughness,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        state.swatchColor.setRGB(swatchTweenProxy.r, swatchTweenProxy.g, swatchTweenProxy.b);
        state.swatchSheenColor.setRGB(
          swatchTweenProxy.sr,
          swatchTweenProxy.sg,
          swatchTweenProxy.sb
        );
        state.swatchRoughness = swatchTweenProxy.roughness;
        state.swatchClearcoat = swatchTweenProxy.clearcoat;
        state.swatchClearcoatRoughness = swatchTweenProxy.clearcoatRoughness;
        state.swatchSheen = swatchTweenProxy.sheen;
        state.swatchSheenRoughness = swatchTweenProxy.sheenRoughness;
        updateInversionAndColors(state.inversionProgress, true);
      },
    });

    gsap.killTweensOf(lightState);
    lightState.rimPulse = 0;
    if (!prefersReducedMotion) {
      gsap.to(lightState, {
        keyframes: [
          { rimPulse: 0.9, duration: 0.14, ease: 'power2.out' },
          { rimPulse: 0, duration: 0.45, ease: 'power2.inOut' },
        ],
      });
    }

    if (isDebug && debugShade) {
      debugShade.textContent = `Shade: ${shadeKey} — ${shadeData.name}`;
    }
  }

  shadeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const shadeKey = btn.getAttribute('data-shade');
      if (shadeKey) selectShade(shadeKey);
    });
  });

  const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const spotlight = document.getElementById('mouse-spotlight');
  const cursorDot = document.getElementById('cursor-dot');
  const cursorRing = document.getElementById('cursor-ring');

  let pointerTick = null;

  if (isFinePointer && !prefersReducedMotion && spotlight && cursorDot && cursorRing) {
    let pointerSeen = false;
    let spotVisible = false;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let spotX = targetX;
    let spotY = targetY;
    let ringX = targetX;
    let ringY = targetY;
    let lastDotX = -9999;
    let lastDotY = -9999;
    let lastSpotX = -9999;
    let lastSpotY = -9999;
    let lastRingX = -9999;
    let lastRingY = -9999;
    let ringScale = 1;
    let targetRingScale = 1;
    let lastRingScale = -1;
    let isHovered = false;
    let isDown = false;

    function syncRingScale() {
      targetRingScale = isDown ? 0.78 : isHovered ? 1.55 : 1;
    }

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!pointerSeen) {
          pointerSeen = true;
          document.body.classList.add('has-custom-cursor');
          spotX = ringX = e.clientX;
          spotY = ringY = e.clientY;
          lastDotX = lastDotY = lastSpotX = lastSpotY = lastRingX = lastRingY = -9999;
        }
        targetX = e.clientX;
        targetY = e.clientY;
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', () => {
      document.body.classList.remove('has-custom-cursor');
      if (spotVisible) {
        spotlight.style.opacity = '0';
        spotVisible = false;
      }
      pointerSeen = false;
      isHovered = false;
      isDown = false;
      syncRingScale();
    });

    window.addEventListener('pointerdown', () => {
      isDown = true;
      syncRingScale();
    });
    window.addEventListener('pointerup', () => {
      isDown = false;
      syncRingScale();
    });
    window.addEventListener('pointercancel', () => {
      isDown = false;
      syncRingScale();
    });

    const magneticEls = document.querySelectorAll('.magnetic-el');
    magneticEls.forEach((el) => {
      const quickX = gsap.quickTo(el, 'x', { duration: 0.25, ease: 'power2.out' });
      const quickY = gsap.quickTo(el, 'y', { duration: 0.25, ease: 'power2.out' });
      let cachedRect = null;

      el.addEventListener('pointerenter', () => {
        cachedRect = el.getBoundingClientRect();
        isHovered = true;
        cursorRing.classList.add('cursor-hover');
        syncRingScale();
      });
      el.addEventListener('pointermove', (e) => {
        if (!cachedRect) cachedRect = el.getBoundingClientRect();
        const relX = (e.clientX - (cachedRect.left + cachedRect.width / 2)) * 0.16;
        const relY = (e.clientY - (cachedRect.top + cachedRect.height / 2)) * 0.16;
        quickX(THREE.MathUtils.clamp(relX, -4, 4));
        quickY(THREE.MathUtils.clamp(relY, -4, 4));
      });
      el.addEventListener('pointerleave', () => {
        cachedRect = null;
        isHovered = false;
        cursorRing.classList.remove('cursor-hover');
        syncRingScale();
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 0.42,
          ease: 'elastic.out(1, 0.48)',
          overwrite: 'auto',
        });
      });
    });

    pointerTick = (dt) => {
      if (!pointerSeen) return;
      if (!spotVisible) {
        spotlight.style.opacity = '1';
        spotVisible = true;
      }

      if (Math.abs(targetX - lastDotX) > 0.1 || Math.abs(targetY - lastDotY) > 0.1) {
        lastDotX = targetX;
        lastDotY = targetY;
        cursorDot.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
      }

      const spotAlpha = 1 - Math.exp(-5.4 * dt);
      const ringAlpha = 1 - Math.exp(-10.5 * dt);
      const scaleAlpha = 1 - Math.exp(-12.0 * dt);

      spotX += (targetX - spotX) * spotAlpha;
      spotY += (targetY - spotY) * spotAlpha;
      ringX += (targetX - ringX) * ringAlpha;
      ringY += (targetY - ringY) * ringAlpha;
      ringScale += (targetRingScale - ringScale) * scaleAlpha;

      if (Math.abs(spotX - lastSpotX) > 0.15 || Math.abs(spotY - lastSpotY) > 0.15) {
        lastSpotX = spotX;
        lastSpotY = spotY;
        spotlight.style.transform = `translate3d(${spotX.toFixed(1)}px, ${spotY.toFixed(1)}px, 0)`;
      }

      if (
        Math.abs(ringX - lastRingX) > 0.1 ||
        Math.abs(ringY - lastRingY) > 0.1 ||
        Math.abs(ringScale - lastRingScale) > 0.002
      ) {
        lastRingX = ringX;
        lastRingY = ringY;
        lastRingScale = ringScale;
        cursorRing.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0) scale(${ringScale.toFixed(3)})`;
      }
    };
  }

  onTick((dt) => {
    if (prefersReducedMotion) {
      smoothProgress = targetProgress;
    } else {
      const scrollAlpha = 1 - Math.exp(-12 * dt);
      smoothProgress += (targetProgress - smoothProgress) * scrollAlpha;
      if (Math.abs(targetProgress - smoothProgress) < 0.00005) {
        smoothProgress = targetProgress;
      }
    }

    if (Math.abs(smoothProgress - lastAppliedProgress) > 0.00001) {
      lastAppliedProgress = smoothProgress;
      tl.progress(smoothProgress);
      applyAll(smoothProgress);
    }

    if (pointerTick) pointerTick(dt);
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const currentIdx = navTargetIndex !== null ? navTargetIndex : activeSlideIndex;

    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      goToSlide(currentIdx + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      goToSlide(currentIdx - 1);
    } else if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault();
      goToSlide(e.shiftKey ? currentIdx - 1 : currentIdx + 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToSlide(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goToSlide(CONFIG.SLIDES.length - 1);
    } else if (e.key === '1') {
      selectShade('No. 01');
    } else if (e.key === '2') {
      selectShade('No. 02');
    } else if (e.key === '3') {
      selectShade('No. 03');
    } else if (e.key === 'h' || e.key === 'H') {
      document.body.classList.toggle('ui-hidden');
    }
  });

  const maxScroll = scrollTrack ? Math.max(scrollTrack.offsetHeight - window.innerHeight, 1) : 1;
  const initialProgress = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);

  targetProgress = initialProgress;
  smoothProgress = initialProgress;
  lastAppliedProgress = initialProgress;
  tl.progress(smoothProgress);
  applyAll(smoothProgress);
  ScrollTrigger.refresh();
  renderFrame();

  document.fonts.ready.then(() => {
    ScrollTrigger.refresh();
    syncMetrics();
  });

  return { tl, state, syncMetrics, goToSlide, selectShade };
}