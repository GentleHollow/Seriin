import gsap from 'gsap';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { computeHeroMetrics } from './metrics.js';

export async function initScene(onProgress) {
  const canvas = document.getElementById('webgl-canvas');
  if (!canvas) throw new Error('Canvas element #webgl-canvas not found.');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 5.2);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#2E2820');

  const softboxConfigs = [
    { color: 0xfffaf2, intensity: 3.6, w: 1.3, h: 10, pos: [-4.5, 1.5, 5.0] },
    { color: 0xffffff, intensity: 4.2, w: 0.65, h: 10, pos: [4.2, 1.0, 4.5] },
    { color: 0xf5e6cf, intensity: 2.6, w: 2.2, h: 9, pos: [0.5, 3.0, -5.5] },
    { color: 0xdbe4f0, intensity: 1.8, w: 1.2, h: 9, pos: [-5.5, 0.5, -3.5] },
    { color: 0xffffff, intensity: 2.8, w: 6.0, h: 3.0, pos: [0, 6.5, 1.0] },
    { color: 0xffe9cc, intensity: 1.0, w: 4.0, h: 2.0, pos: [0, -5.0, 3.0] },
    { color: 0xf5dfbc, intensity: 1.15, w: 7.0, h: 10.0, pos: [-6.5, 0.0, 2.5] },
    { color: 0xf5dfbc, intensity: 1.15, w: 7.0, h: 10.0, pos: [6.5, 0.0, 2.5] },
  ];

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const panelMaterials = [];
  softboxConfigs.forEach((cfg) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.color).multiplyScalar(cfg.intensity),
      side: THREE.DoubleSide,
    });
    panelMaterials.push(mat);
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.scale.set(cfg.w, cfg.h, 1);
    mesh.position.set(...cfg.pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  });

  const envRT = pmremGenerator.fromScene(envScene, 0.012);
  scene.environment = envRT.texture;
  scene.environmentIntensity = CONFIG.COLORS.dark.envIntensity;

  planeGeo.dispose();
  panelMaterials.forEach((m) => m.dispose());
  pmremGenerator.dispose();

  const ambientLight = new THREE.AmbientLight(CONFIG.COLORS.dark.ambientLight, 0.85);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(CONFIG.COLORS.dark.keyLight, 2.3);
  keyLight.position.set(3, 4, 4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(CONFIG.COLORS.dark.rimLight, 1.7);
  rimLight.position.set(-3, 0.5, -3);
  scene.add(rimLight);

  const lights = { ambientLight, keyLight, rimLight };
  const lightState = {
    baseKeyX: 3,
    baseKeyY: 4,
    baseRimX: -3,
    baseRimIntensity: 1.7,
    rimPulse: 0,
  };

  const sceneRoot = new THREE.Group();
  scene.add(sceneRoot);

  const tiltGroup = new THREE.Group();
  sceneRoot.add(tiltGroup);

  const spinGroup = new THREE.Group();
  tiltGroup.add(spinGroup);

  const modelRoot = new THREE.Group();
  modelRoot.position.y = CONFIG.MODEL_PIVOT_Y;
  spinGroup.add(modelRoot);

  const groups = { sceneRoot, tiltGroup, spinGroup, modelRoot };
  const nodes = { bulletNode: null, innerPlugNode: null };
  const materials = { bullet: null, casing: null, collar: null };

  const loader = new GLTFLoader();
  const modelUrl = `${import.meta.env.BASE_URL}models/lipstick.glb`;
  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      modelUrl,
      resolve,
      (xhr) => {
        if (onProgress && xhr.total > 0) {
          onProgress(Math.min(92, (xhr.loaded / xhr.total) * 92));
        }
      },
      reject
    );
  });

  const modelObject = gltf.scene;
  modelRoot.add(modelObject);

  const oldMaterials = new Set();

  modelObject.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = false;
    child.receiveShadow = false;

    const lowerMatName = child.material?.name?.toLowerCase() || '';
    const lowerMeshName = child.name.toLowerCase();

    if (child.material) {
      oldMaterials.add(child.material);
      ['map', 'roughnessMap', 'metalnessMap', 'normalMap', 'aoMap', 'emissiveMap'].forEach(
        (key) => {
          if (child.material[key]) {
            child.material[key].dispose();
            child.material[key] = null;
          }
        }
      );
    }

    if (lowerMeshName.includes('bullet') || lowerMatName.includes('bullet')) {
      nodes.bulletNode = child;
      const mat = new THREE.MeshPhysicalMaterial({
        color: CONFIG.COLORS.dark.bullet.clone(),
        metalness: 0.0,
        roughness: CONFIG.BULLET_DARK_PBR.roughness,
        clearcoat: CONFIG.BULLET_DARK_PBR.clearcoat,
        clearcoatRoughness: CONFIG.BULLET_DARK_PBR.clearcoatRoughness,
        sheen: CONFIG.ENABLE_BULLET_SHEEN ? CONFIG.BULLET_DARK_PBR.sheen : 0,
        sheenRoughness: CONFIG.BULLET_DARK_PBR.sheenRoughness,
        sheenColor: CONFIG.COLORS.dark.bulletSheen.clone(),
        envMapIntensity: CONFIG.BULLET_DARK_PBR.envMapIntensity,
      });
      child.material = mat;
      materials.bullet = mat;
    } else if (lowerMeshName.includes('casing') || lowerMatName.includes('casing')) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: CONFIG.COLORS.dark.casing.clone(),
        metalness: 0.94,
        roughness: 0.1,
        clearcoat: 0.85,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.45,
      });
      child.material = mat;
      materials.casing = mat;
    } else if (lowerMeshName.includes('collar') || lowerMatName.includes('collar')) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: CONFIG.COLORS.dark.collar.clone(),
        metalness: 0.25,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.65,
      });
      child.material = mat;
      materials.collar = mat;
    } else if (
      lowerMeshName.includes('plug') ||
      lowerMeshName.includes('inner') ||
      lowerMatName.includes('plug')
    ) {
      nodes.innerPlugNode = child;
      child.material = new THREE.MeshStandardMaterial({
        color: CONFIG.COLORS.dark.innerPlug.clone(),
        metalness: 0.0,
        roughness: 0.92,
        envMapIntensity: 0.15,
      });
    } else {
      child.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x888888),
        metalness: 0.5,
        roughness: 0.3,
        envMapIntensity: 0.8,
      });
    }
  });

  oldMaterials.forEach((m) => m.dispose());

  function applyInitialState() {
    const metrics = computeHeroMetrics(camera);
    tiltGroup.scale.setScalar(metrics.heroScale);
    tiltGroup.position.set(0, CONFIG.CLOSED_MID_Y_OFFSET * metrics.heroScale, 0);
    tiltGroup.rotation.set(0, 0, 0);
    spinGroup.rotation.set(0, 0, 0);

    if (nodes.bulletNode) {
      nodes.bulletNode.position.y = CONFIG.BULLET_HIDDEN_Y;
      nodes.bulletNode.rotation.y = -3 * Math.PI;
    }
    if (nodes.innerPlugNode) {
      nodes.innerPlugNode.visible = true;
    }
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    return metrics;
  }

  applyInitialState();

  let mouseX = 0;
  let mouseY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    },
    { passive: true }
  );

  let tickerActive = false;
  let isPaused = false;
  let contextLost = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      contextLost = true;
      if (tickerActive) {
        gsap.ticker.remove(tick);
        tickerActive = false;
      }
      const fallback = document.getElementById('webgl-fallback');
      if (fallback) {
        fallback.classList.remove('hidden');
        fallback.classList.add('flex');
      }
    },
    false
  );

  const resizeListeners = [];
  const tickListeners = [];
  let resizeRaf = null;

  window.addEventListener('resize', () => {
    if (resizeRaf !== null) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      for (let i = 0; i < resizeListeners.length; i++) {
        resizeListeners[i]();
      }
    });
  });

  let lastTime = performance.now();
  let elapsedTime = 0;

  function renderFrame() {
    if (contextLost) return;
    renderer.render(scene, camera);
  }

  function tick() {
    if (isPaused || contextLost) return;

    const now = performance.now();
    const dt = Math.min(Math.max((now - lastTime) * 0.001, 0), 0.05);
    lastTime = now;

    if (!reducedMotion) {
      elapsedTime += dt;
      modelRoot.position.y = CONFIG.MODEL_PIVOT_Y + Math.sin(elapsedTime * 1.2) * 0.008;

      const parallaxAlpha = 1 - Math.exp(-4.2 * dt);
      sceneRoot.rotation.y += (mouseX * 0.055 - sceneRoot.rotation.y) * parallaxAlpha;
      sceneRoot.rotation.x += (mouseY * 0.045 - sceneRoot.rotation.x) * parallaxAlpha;

      const keyAlpha = 1 - Math.exp(-5.0 * dt);
      const rimAlpha = 1 - Math.exp(-4.4 * dt);
      const targetKeyX = lightState.baseKeyX + mouseX * 2.8;
      const targetKeyY = lightState.baseKeyY + mouseY * 1.5;
      const targetRimX = lightState.baseRimX - mouseX * 1.6;
      keyLight.position.x += (targetKeyX - keyLight.position.x) * keyAlpha;
      keyLight.position.y += (targetKeyY - keyLight.position.y) * keyAlpha;
      rimLight.position.x += (targetRimX - rimLight.position.x) * rimAlpha;
    }

    rimLight.intensity = lightState.baseRimIntensity + lightState.rimPulse;
    for (let i = 0; i < tickListeners.length; i++) {
      tickListeners[i](dt);
    }
    renderFrame();
  }

  function setPaused(paused) {
    isPaused = paused;
    if (paused && tickerActive) {
      gsap.ticker.remove(tick);
      tickerActive = false;
    } else if (!paused && !contextLost && !tickerActive) {
      lastTime = performance.now();
      gsap.ticker.add(tick);
      tickerActive = true;
    }
  }

  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(tick);
  tickerActive = true;

  return {
    scene,
    camera,
    renderer,
    lights,
    lightState,
    groups,
    nodes,
    materials,
    applyInitialState,
    renderFrame,
    setPaused,
    onResize: (fn) => resizeListeners.push(fn),
    onTick: (fn) => tickListeners.push(fn),
  };
}