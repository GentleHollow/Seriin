# SÉRIN — 3D Editorial Lipstick Showcase (Locked Engineering Specification)

> Single source of truth for building the **SÉRIN** 3D lipstick landing page. Every decision, hex token, mesh name, coordinate, material property, and scroll timing stop is LOCKED. Do NOT improvise alternatives, do NOT add excluded libraries, and do NOT modify or delete the original `lipstick.glb`.

---

## 1. Locked Stack, Versions & Strict Exclusions

- **Build tool:** `Vite` (Vanilla JS template, ES Modules). Set `base: './'` in `vite.config.js` so root hosts (Vercel/Netlify) and subpath hosts (GitHub Pages) both resolve assets cleanly.
- **Styling:** `HTML5` + `Tailwind CSS v3` (pin `"tailwindcss": "^3.4"`, `"postcss": "^8.4"`, `"autoprefixer": "^10.4"` with explicit `tailwind.config.js` and `postcss.config.js` so v3 directives never collide with Tailwind v4).
- **3D Engine:** `"three": "^0.170"` using `WebGLRenderer`, `GLTFLoader` (`three/examples/jsm/loaders/GLTFLoader.js`), `RoomEnvironment` (`three/examples/jsm/environments/RoomEnvironment.js`), `PMREMGenerator`, `ACESFilmicToneMapping`, `SRGBColorSpace`, and `THREE.Color.lerpColors`.
- **Animation:** `"gsap": "^3.12"` with `ScrollTrigger` (`scrub: 1`) and `gsap.matchMedia()`.
- **Optional Smooth Scroll:** Do NOT install `Lenis`. Leave a clean commented-out hook inside `src/main.js` only.
- **Strict Exclusions (DO NOT install or use):**
  - NO React / React Three Fiber
  - NO `OrbitControls` (hijacks scroll)
  - NO external HDR / EXR environment files
  - NO real-time cast shadows (`renderer.shadowMap.enabled = false`)
  - NO post-processing passes (Bloom, Blur, EffectComposer)
  - NO `DRACOLoader` / Draco compression (asset is already ~150 KB procedural)
  - NO `backdrop-filter: blur` anywhere over the animated `<canvas>` (kills FPS on integrated GPUs)
  - NO CSS `invert()`, filters, or `mix-blend-mode: difference` on `<canvas>`
- **Code Documentation Standard (Interview-Ready):** Add concise comments explaining _WHY_ key engineering blocks exist (`PMREMGenerator` + `dispose()`, `lerpColors`, `devicePixelRatio` clamp, `alpha: true` seamless background, `camera.near`/`far` precision around `0.004` gap, 4-layer rig + `modelRoot`, `innerPlug.visible` threshold, `matchMedia`, `ignoreMobileResize`).

---

## 2. Asset Handling & Project File Structure

- **Original Asset Safety:** **COPY** (never move, overwrite, or re-export) the existing `lipstick.glb` (~150 KB) into `public/models/lipstick.glb`. Always load via `` `${import.meta.env.BASE_URL}models/lipstick.glb` `` (never hardcoded `/models/...`).
- **Fallback Image:** Wire `` `${import.meta.env.BASE_URL}images/lipstick-fallback.webp` `` behind/over `<canvas>` for `webglcontextlost`. If the `.webp` file does not exist yet in `public/images/`, hide the broken `<img>` cleanly on `onerror` and show an editorial typographic Obsidian Matte fallback card so zero 404 console/broken-image glitches appear.
- **Target File Tree:**
  - `vite.config.js` (`base: './'`)
  - `tailwind.config.js` & `postcss.config.js`
  - `package.json`
  - `index.html` — 4 editorial sections (`400svh` total), fixed minimal navbar (`SÉRIN` left; `Craft` and `Shades` right only), thin scroll-progress hairline, 3 circular shade swatch buttons, lightweight loading overlay, `webglcontextlost` fallback wrapper, fixed `<canvas>`, and optional `?debug=1` HUD container.
  - `src/style.css` — Google Fonts (`Cormorant Garamond` 300/400/Italic + `Inter` 300/400/500), Tailwind v3 directives, CSS custom properties, `svh` heights, `clamp()` fluid typography/spacing, `overflow-x: clip`, crisp `0.4s` navbar `.nav-light` transition, loader fade-out.
  - `src/config.js` — Single source of truth for palette hexes, `INVERT_CASING = true`, `ENABLE_BULLET_SHEEN = true`, `SCROLL_HEIGHT_SVH = 400`, lighting values, Blender coordinates, `TIMELINE_STOPS`, `SHADE_PRESETS`, and `RESPONSIVE_PROFILES`.
  - `src/scene.js` — WebGLRenderer, camera, lights, `RoomEnvironment`, `GLTFLoader`, 4-layer rig + `modelRoot`, case-insensitive node/material binding, material cloning & `.map` clearing, idle float, desktop pointer tilt, `resize` math, unsplit Y-shader fallback, `webglcontextlost`/`restored`.
  - `src/scroll.js` — Single normalized `0 -> 100` GSAP timeline with `scrub: 1`, `State Proxy` unifying scroll inversion and swatches, `gsap.matchMedia()` (3 profiles), `lerpColors`, reactive `InnerPlug` visibility guard, closed-center Y compensation, `Collar` `clearcoat`/`roughness` morph, navbar `.nav-light` `onEnter`/`onLeaveBack` toggle, scroll progress hairline, smooth nav link scrolling derived from `TIMELINE_STOPS`, swatch click tweens, `document.fonts.ready` refresh, `ignoreMobileResize: true`.
  - `src/main.js` — Bootstraps `scene.js` and `scroll.js`, `requestAnimationFrame` loop, `visibilitychange` throttling, `prefers-reduced-motion` handling, `?debug=1` HUD, commented `Lenis` hook.
  - `README.md` — Concise portfolio doc: Live Demo section (ready for Vercel/GitHub Pages URL once deployed), 5–8s GIF note, 3 performance bullets (procedural ~150 KB mesh with zero Draco, `RoomEnvironment` with zero HDR/post-processing, mobile `svh` + `webglcontextlost` fallback), and test summary.

---

## 3. Exact Blender 5.3.1 `.glb` Specs (`public/models/lipstick.glb`)

Built procedurally in Blender 5.3.1 (`Lipstick_Rig` collection only, lathe profiles, `EdgeSplit`, `Apply Modifiers: ON`, `Selected Objects: ON`, `+Y Up`, zero baked textures, no lights/camera/floor). **World origin `(0, 0, 0)` is at the bottom center of the base.**

### Mesh & Material Names (Match Case-Insensitively)

| Object / Mesh Name                   | Exported Material    | Role                                                                                      |
| :----------------------------------- | :------------------- | :---------------------------------------------------------------------------------------- |
| `Bullet` (child/mesh: `Bullet_Mesh`) | `Mat_Bullet_Crimson` | Wax core, flat ~56° beveled slant cut + Bézier edge, **slanted face points toward `+Z`**. |
| `Casing`                             | `Mat_Casing_Gold`    | Joined lower base + shorter hollow upper neck.                                            |
| `Collar`                             | `Mat_Collar_Black`   | Stepped ring between base and neck (`Clearcoat: 1.0` in export).                          |
| `InnerPlug`                          | `Mat_InnerPlug`      | Matte dark cap inside upper neck cavity (stays fixed `#0A0A0B`).                          |

- **Traversal Safety:** When binding `bulletNode` and `innerPlugNode`, match the **topmost node** whose lowercased name equals `'bullet'` / `'innerplug'` (fallback: `.includes('bullet')` / `.includes('innerplug')`) so animating `bulletNode.position.y` and `bulletNode.rotation.y` moves the whole object even if Blender nests `Bullet_Mesh` inside `Bullet`. Traverse all descendant meshes to clone materials (`child.material = child.material.clone()`), clear `.map = null; needsUpdate = true;`, and store `materials.bullet`, `materials.casing`, `materials.collar` (plus keep `innerPlugNode` and keep its material permanently matte `#0A0A0B`, `metalness: 0.0`, `roughness: 0.92`).
- **Unsplit Fallback:** If no `Bullet` mesh is found, attach a minimal local-Y threshold `onBeforeCompile` shader so the app still renders cleanly without throwing.

### Exact Coordinates & Mechanical Offsets (`+Y Up`)

- Extended total height: **`1.000`** (`Y = 0.000` to `1.000`). Base outer radius: **`0.100`** (`diameter = 0.200`).
- Closed height: **`0.620`** (`Y = 0.000` to `0.620`).
- `Casing` base: `0.000–0.420`. `Collar`: `0.420–0.490` (radius `0.0928 -> 0.0836`). `Casing` neck: `0.490–0.620` (outer `0.078`, inner cavity `0.070`).
- `InnerPlug`: `0.596–0.609` (radius `0.0692`).
- `Bullet` (exported extended): `Y_bot = 0.430`, taper `0.720`, lower slant lip `Y_front = 0.810`, tip peak `Y_peak = 1.000`, base radius `0.0665` (~95% of `0.070`).
- **Retracted / Extended Offsets:**
  - `BULLET_HIDDEN_Y = -0.395` (bottom sits at `0.035` above `0.000` floor; peak sits at `0.605`, tucked `0.004` below `0.609` `InnerPlug` top).
  - `BULLET_EXTENDED_Y = 0.0`.
- **CRITICAL `InnerPlug` Guard (Both Directions!):** Update on every timeline `onUpdate` AND initial setup:
  `innerPlugNode.visible = bulletNode.position.y <= -0.392;`
  (At `-0.392`, tip peak reaches `0.608`, right under `0.609`. This prevents Z-clipping on emergence AND guarantees `InnerPlug` reappears cleanly when scrolling back up to `0%`.)
- **Centering Pivot (`modelRoot`):** Offset `modelRoot.position.y = -0.50` inside `spinGroup` so tilted spins rotate around the visual midpoint of the extended lipstick.
- **Closed-Center Hero Compensation:** Because closed height is `0.620` (local `-0.50` to `+0.12`, visual center `-0.19`), elevate `tiltGroup.position.y` by `+0.19 * heroScale` at `0%` and smoothly lerp that offset to `0.0` as `bulletNode.position.y` reaches `0.0`.

---

## 4. Locked Color System & PBR Transitions (`INVERT_CASING = true`)

Start **Light-on-Dark** (Editorial Option 1), invert the **entire product + page** inside a tight `10%` scroll band (`66% -> 76%`). Store every hex as `new THREE.Color('#HEX')` and interpolate via `color.lerpColors(start, end, p)` (never raw RGB math).

| Token                                    | Start — Dark Obsidian (`0%–66%`)                                                    | End — Light Alabaster (`76%–100%`)                                                  |
| :--------------------------------------- | :---------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| **Page Background (CSS only)**           | `Obsidian Matte` `#0B0B0C`                                                          | `Warm Alabaster` `#F4EFEA`                                                          |
| **Primary Text**                         | `Chalk White` `#F2EFEA`                                                             | `Charcoal Ink` `#141416`                                                            |
| **Muted / Meta Text**                    | `Ash Silver` `#9A958E`                                                              | `Warm Taupe` `#6E655D`                                                              |
| **UI Accents & Borders**                 | `Champagne Hairline` `#C9B79C`                                                      | `Smoked Bronze` `#6B5A45`                                                           |
| **Bullet Color**                         | `Porcelain Rose Satin` `#E2ABA2`                                                    | `Oxblood Velvet` `#4A0E1B`                                                          |
| **Bullet PBR**                           | `metalness: 0`, `roughness: 0.42`, `clearcoat: 0.28`, `clearcoatRoughness: 0.22`    | `metalness: 0`, `roughness: 0.52`, `clearcoat: 0.12`, `clearcoatRoughness: 0.30`    |
| **Casing Color** (`INVERT_CASING: true`) | `Brushed Pearl Champagne` `#DFD5C5`                                                 | `Matte Gunmetal` `#1D1D20`                                                          |
| **Casing PBR**                           | `metalness: 0.96`, `roughness: 0.20`, `clearcoat: 0.08`, `clearcoatRoughness: 0.16` | `metalness: 0.82`, `roughness: 0.36`, `clearcoat: 0.0`, `clearcoatRoughness: 0.24`  |
| **Collar Color**                         | `Gloss Jet Black` `#070709`                                                         | `Brushed Antique Gold` `#C4A66B`                                                    |
| **Collar PBR**                           | `metalness: 0.88`, `roughness: 0.10`, `clearcoat: 1.0`, `clearcoatRoughness: 0.04`  | `metalness: 0.94`, `roughness: 0.28`, `clearcoat: 0.15`, `clearcoatRoughness: 0.20` |
| **InnerPlug (STATIC)**                   | `#0A0A0B`, `metalness: 0`, `roughness: 0.92`                                        | Unchanged                                                                           |
| **Key DirectionalLight**                 | `#FFF7F0`, intensity `2.2`                                                          | `#FFFFFF`, intensity `2.8`                                                          |
| **Rim DirectionalLight**                 | `#F0DEC5`, intensity `1.8`                                                          | `#D8DEE8`, intensity `1.2`                                                          |
| **AmbientLight**                         | `#FFFFFF`, intensity `0.22`                                                         | `#FFFFFF`, intensity `0.30`                                                         |
| **scene.environmentIntensity**           | `0.35`                                                                              | `0.75`                                                                              |

- Guard all `clearcoat` / `clearcoatRoughness` / `sheen` mutations with `'prop' in mat`.
- `ENABLE_BULLET_SHEEN = true`: apply `sheen = 0.35`, `sheenRoughness = 0.6`, subtle warm `sheenColor` matching bullet base on `MeshPhysicalMaterial` for satin-velvet wax realism.
- Document `INVERT_CASING = false` cleanly inside `src/config.js`: locks `Casing` to `#D6AF66` (`metalness: 0.96`, `roughness: 0.20`, `clearcoat: 0.08`) if toggled later.
- **Exact Shade Presets (Stage 5 Picker — Consistent Numbering):**
  1. `No. 01 — Porcelain Rose`: `#E2ABA2` (`roughness: 0.42`, `clearcoat: 0.28`, `clearcoatRoughness: 0.22`)
  2. `No. 02 — Oxblood Velvet`: `#4A0E1B` (`roughness: 0.52`, `clearcoat: 0.12`, `clearcoatRoughness: 0.30`) — default active after inversion
  3. `No. 03 — Classic Crimson`: `#7B0712` (`roughness: 0.36`, `clearcoat: 0.28`, `clearcoatRoughness: 0.22`) — exact match to Blender `Mat_Bullet_Crimson`

---

## 5. Three.js Engine, Rig & Seamless Alpha Rules

- **Canvas CSS:** `position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0;`.
- **Seamless Alpha:** Set `scene.background = null` and `alpha: true` on `WebGLRenderer`. Animate page background via CSS on `document.documentElement` / `body` ONLY (never `scene.background`), preventing `ACESFilmicToneMapping` gray-box mismatch around `<canvas>`.
- **Renderer:** `antialias: true`, `alpha: true`, `powerPreference: 'high-performance'`, `setPixelRatio(Math.min(window.devicePixelRatio, 2))`, `toneMapping = THREE.ACESFilmicToneMapping`, `toneMappingExposure = 1.04`, `outputColorSpace = THREE.SRGBColorSpace`.
- **Camera:** `THREE.PerspectiveCamera(35, aspect, 0.1, 50)` at `(0, 0, 3.2)`. (`near: 0.1`, `far: 50` protects Z-buffer precision across the `0.004` `InnerPlug` clearance.)
- **Environment Reflections (CRITICAL):**
  ```js
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(
    new RoomEnvironment(),
    0.04,
  ).texture;
  pmremGenerator.dispose(); // Free GPU memory immediately
  ```
- **Nested 4-Layer Hierarchy + `modelRoot` (Strict Separation of Concerns):**
  ```
  Scene
   └── floatGroup         // Idle vertical breathing float via requestAnimationFrame ONLY
        └── pointerGroup  // Subtle ±2.5° desktop-only mouse tilt gated by (hover: hover) and (pointer: fine)
             └── tiltGroup     // GSAP ScrollTrigger: position.x, position.y, scale, rotation.z
                  └── spinGroup     // GSAP ScrollTrigger: rotation.y full 360° around tilted axis
                       └── modelRoot (position.y = -0.50 static centering offset)
                            ├── Casing
                            ├── Collar
                            ├── InnerPlug
                            └── Bullet (local position.y & rotation.y)
  ```
- **Typography:** Load Google Fonts `Cormorant Garamond` (`300`, `400`, `400 italic`) and `Inter` (`300`, `400`, `500`, uppercase `tracking-widest` for meta labels).

---

## 6. Multi-Viewport Responsive Math (Zero Hardcoded Offsets)

Compute world frustum dimensions at depth `d = Math.abs(camera.position.z)`:

- `visibleHeight = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)`
- `visibleWidth = visibleHeight * camera.aspect`
- **Ultrawide Safety Clamp:** `effectiveWidth = Math.min(visibleWidth, visibleHeight * 1.95)` so desktop lipstick never drifts away from the `max-w` left copy on 21:9 screens.
- **Diagonal Tilted Bounding Box (Zero Tip Clipping During 360° Spin):**
  - `tiltedHeight = 1.000 * Math.cos(tiltRad) + 0.200 * Math.sin(tiltRad)`
  - `tiltedWidth = 1.000 * Math.sin(tiltRad) + 0.200 * Math.cos(tiltRad)`
  - Compute `maxScale = Math.min((profile.maxHeightRatio * visibleHeight) / tiltedHeight, (profile.maxWidthRatio * visibleWidth) / tiltedWidth)`.
- **3 `gsap.matchMedia()` Profiles:**
  1. **Desktop Wide** (`(min-width: 1024px) and (min-aspect-ratio: 135/100)`):
     - Hero center scale: `~0.72 * visibleHeight` (clamped by `maxScale`).
     - Rest position: `x = +0.26 * effectiveWidth`, `y = -0.06 * visibleHeight`, rest scale `~0.74 * heroScale`.
     - Tilt inward toward left copy: `rotation.z = +THREE.MathUtils.degToRad(22)` (positive CCW tilts top `+Y` left toward `-X`).
     - Copy stays left with `max-w-md` / `max-w-lg` cap.
  2. **Tablet / Split-Screen** (`(min-width: 768px) and (max-width: 1023px), (min-width: 768px) and (max-aspect-ratio: 135/100)`):
     - Hero center scale: `~0.64 * visibleHeight` (clamped by `maxScale`).
     - Rest position: `x = +0.20 * effectiveWidth`, `y = -0.04 * visibleHeight`, rest scale `~0.58 * visibleHeight`.
     - Tilt: `+15°` (`+0.262 rad`).
  3. **Mobile Portrait** (`(max-width: 767px)` or `(max-aspect-ratio: 85/100)`):
     - NEVER move down-right! Stay horizontally centered (`x = 0`).
     - Hero center scale: `~0.62 * visibleHeight` (clamped to `0.78 * visibleWidth` wide).
     - After opening, shrink and rest vertically in the upper zone (`y = +0.16 * visibleHeight`, scale `~0.50 * visibleHeight`) with editorial copy cleanly positioned below and clear of mobile bottom browser bars (`svh` + bottom safe padding).
     - Tilt during spin: subtle `+10°` (`+0.175 rad`).
- Bind `resize` and `orientationchange` with a `150ms` debounce updating camera/renderer and calling `ScrollTrigger.refresh()`. Wait for `document.fonts.ready.then(() => ScrollTrigger.refresh())`. Set `ScrollTrigger.config({ ignoreMobileResize: true })`.

---

## 7. Normalized Scroll Choreography (`0` to `100` Timeline, `400svh`, `scrub: 1`)

Build ONE master GSAP `timeline` with `duration: 100` (every position equals scroll percentage directly) bound to `#scroll-track` (`start: 'top top'`, `end: 'bottom bottom'`, `scrub: 1`).

1. **`0%` — Closed Big Center Hero:**
   - Tube centered upright (`bullet.position.y = -0.395`, `bullet.rotation.y = -3 * Math.PI`, `tiltGroup.position.x = 0`, `tiltGroup.position.y = +0.19 * heroScale`, `scale = heroScale`, `tiltGroup.rotation.z = 0`, `spinGroup.rotation.y = 0`). `InnerPlug` visible.
   - Copy visible immediately so closed cylinder reads unmistakably as luxury lipstick: giant split/soft-opacity `SÉRIN` behind/flanking tube + `Sculpted Satin Lipstick` + `No. 01 — Porcelain Rose` + subtle `Scroll to twist` cue.
2. **`0% -> 25%` — Mechanical Twist-Up in Center:**
   - Ease: `power1.inOut` (geared mechanical feel).
   - `bullet.position.y: -0.395 -> 0.0`.
   - **`bullet.rotation.y: -3 * Math.PI -> 0.0`** (1.5 full turns ending strictly at `0.0` so the `+Z` slanted bevel lands facing forward toward the viewer!).
   - Closed-center compensation smoothly settles: `tiltGroup.position.y: +0.19 * heroScale -> 0.0`.
   - `InnerPlug` flips `visible = false` reactively once `bullet.position.y > -0.392`.
   - Hero `Scroll to twist` cue fades out (`0% -> 12%`) and split hero `SÉRIN` drifts softly outward/fades (`12% -> 25%`).
3. **`20% -> 45%` (5% overlap with end of Stage 1) — Shrink & Travel:**
   - Shrink smoothly to profile rest scale and travel to desktop down-right (or mobile upper center).
   - Reveal Section 2 editorial copy on left (or below on mobile): _`Sculpted in Light.`_ / `No. 01 — Porcelain Rose`.
4. **`45% -> 66%` — Tilt & 360° Bevel Spin:**
   - `tiltGroup.rotation.z` tilts inward (`+22°` desktop, `+15°` tablet, `+10°` mobile).
   - `spinGroup.rotation.y: 0 -> Math.PI * 2` (full 360° around the tilted local axis).
   - **Key Light Sweep:** shift `keyLight.position.x` gently opposite the spin so specular highlights glide across the metallic cylinder and `~56°` beveled cut.
   - Slight safe scale polish (`1.0x -> 1.06x` within `maxScale`).
   - Section 3 copy: _`~56° Precision Bevel`_ / `Satin-Matte Pigment`.
5. **`66% -> 76%` — Tight 10% Inversion Window (`power2.inOut`):**
   - Animate `state.inversionProgress: 0 -> 1` strictly across this 10-unit band (never stretch across 40%+, prevents muddy gray mid-tones).
   - Synchronize via `State Proxy`: CSS background/text/muted/accent vars, `Key Light`, `Rim Light`, `AmbientLight`, `scene.environmentIntensity`, `bullet` (blending toward active swatch state!), `casing` (if `INVERT_CASING`), and `collar` (including `clearcoat` `1.0 -> 0.15` & `roughness` `0.10 -> 0.28`).
   - Switch navbar crisply with `.nav-light` class toggled via `ScrollTrigger` `onEnter` / `onLeaveBack` at `~71%` (`transition: color 0.4s ease, border-color 0.4s ease`).
   - Gently nudge `camera.position.y: 0 -> +0.12` to spotlight the inverted upper bullet.
   - Section 4 copy flips to _`Same Form. Darker Mood.`_ and shade counter switches `01 -> 02` (`No. 02 — Oxblood Velvet`).
6. **`76% -> 100%` (resting `85% -> 100%`) — Settle & 3-Shade Picker:**
   - `tiltGroup.rotation.z -> 0`, `camera.position.y -> 0`, lipstick upright over `#F4EFEA`.
   - Expose 3 minimal circular swatch buttons (`pointer-events: auto`): `No. 01 — Porcelain Rose` (`#E2ABA2`), `No. 02 — Oxblood Velvet` (`#4A0E1B`, active default), `No. 03 — Classic Crimson` (`#7B0712`).
   - **State Proxy Sync:** Clicking any swatch tweens `state.swatchColor`, `state.swatchRoughness`, `state.swatchClearcoat`, `state.swatchClearcoatRoughness` (`0.55s`, `power2.out`) and updates the active ring + label. Compute final rendered `bulletMat` values from `lerp(darkStartBullet, state.swatch..., ease(state.inversionProgress))` so scrolling back up into Dark Mode blends smoothly with zero jump!

---

## 8. Accessibility, Performance & QA

- **`prefers-reduced-motion: reduce`:** Start with `bullet` already open (`0.0`), `InnerPlug` hidden, disable idle float / pointer tilt / 360° spin, keep clean color inversion & working 3-shade picker.
- **Tab Visibility:** Listen to `visibilitychange` and pause/skip rendering when `document.hidden` is true.
- **`webglcontextlost` / `restored`:** Prevent default, reveal fallback image/editorial block cleanly, recover on restore.
- **Navbar Anchor Links:** `Craft` and `Shades` smooth-scroll using `TIMELINE_STOPS` (`45%` and `92%` of total scrollable height).
- **`?debug=1` HUD:** Hidden unless URL has `?debug=1`. Shows scroll %, active profile (`desktop`/`tablet`/`mobile`), `bullet.position.y`, `innerPlug.visible`, camera XYZ, and active shade.
- **Payload Budget:** `lipstick.glb` ~150 KB (`< 1–2 MB`), fallback WebP + fonts `< 500 KB`, total initial payload `< 3 MB`.
- **Verification Gates:**
  1. `npm run build` succeeds with zero errors/warnings about missing imports.
  2. Test desktop browser with **Hardware Acceleration disabled**.
  3. Test mobile portrait & landscape (`svh` stability, zero tip clipping, zero horizontal overflow).
  4. Verify scroll-up from `100% -> 0%` restores `InnerPlug` cleanly and resets `Bullet` color smoothly.
