import * as THREE from 'three';
import { CONFIG } from './config.js';

export function computeHeroMetrics(camera) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const aspect = vw / Math.max(vh, 1);

  const d = Math.abs(camera.position.z);
  const visibleHeight = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const visibleWidth = visibleHeight * camera.aspect;
  const effectiveWidth = Math.min(visibleWidth, visibleHeight * 1.95);

  const isMobile = vw < 768 || aspect < 0.85;
  const isDesktop = vw >= 1024 && aspect >= 1.35;

  let profileName = 'tablet';
  let tiltAngle = THREE.MathUtils.degToRad(5);
  let heroScale;
  let restX;
  let restY;
  let rawRestScale;

  if (isDesktop) {
    profileName = 'desktop';
    heroScale = visibleHeight * 0.85;
    restX = 0.3 * effectiveWidth;
    restY = 0.0425 * (heroScale * 0.74) - 0.015 * visibleHeight;
    rawRestScale = heroScale * 0.74;
    tiltAngle = THREE.MathUtils.degToRad(7);
  } else if (isMobile) {
    profileName = 'mobile';
    heroScale = Math.min(visibleHeight * 0.68, (0.62 * visibleWidth) / CONFIG.CLOSED_WIDTH);
    restX = 0;
    restY = 0.16 * visibleHeight;
    rawRestScale = visibleHeight * 0.46;
    tiltAngle = THREE.MathUtils.degToRad(4);
  } else {
    profileName = 'tablet';
    heroScale = Math.min(visibleHeight * 0.74, (0.68 * visibleWidth) / CONFIG.CLOSED_WIDTH);
    restX = 0.24 * effectiveWidth;
    restY = 0.0425 * (heroScale * 0.74);
    rawRestScale = heroScale * 0.74;
    tiltAngle = THREE.MathUtils.degToRad(5);
  }

  const cosT = Math.cos(tiltAngle);
  const sinT = Math.sin(tiltAngle);
  const tiltedHeight = CONFIG.OPEN_HEIGHT * cosT + CONFIG.CLOSED_WIDTH * sinT;
  const tiltedWidth = CONFIG.OPEN_HEIGHT * sinT + CONFIG.CLOSED_WIDTH * cosT;

  const maxRestScaleByHeight = ((isMobile ? 0.56 : 0.76) * visibleHeight) / tiltedHeight;
  const maxRestScaleByWidth = isMobile
    ? (0.76 * visibleWidth) / tiltedWidth
    : ((visibleWidth / 2 - restX) * 1.72) / tiltedWidth;

  const restScale = Math.min(rawRestScale, maxRestScaleByHeight, Math.max(maxRestScaleByWidth, 0.5));

  const openHeroScale = isMobile ? Math.min(heroScale, visibleHeight * 0.48) : heroScale;
  const openHeroMidY = isMobile ? 0.15 * visibleHeight : 0;
  const shadesScale = isMobile ? Math.min(restScale, visibleHeight * 0.35) : restScale;
  const shadesY = isMobile
    ? 0.21 * visibleHeight + CONFIG.OPEN_MID_Y_OFFSET * shadesScale
    : restY;

  return {
    profileName,
    visibleHeight,
    visibleWidth,
    effectiveWidth,
    heroScale,
    restX,
    restY,
    restScale,
    tiltAngle,
    openHeroScale,
    openHeroMidY,
    shadesScale,
    shadesY,
  };
  return {
    profileName,
    visibleHeight,
    visibleWidth,
    effectiveWidth,
    heroScale,
    restX,
    restY,
    restScale,
    tiltAngle,
  };
}