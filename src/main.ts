import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import './styles/main.css';
import { AudioEngine } from './audio/AudioEngine';
import { FountainEngine } from './fountain/FountainEngine';
import { ShowDirector } from './game/ShowDirector';
import { CanalCityEnvironment } from './scene/CanalCityEnvironment';
import { WaterOpticsPass } from './scene/WaterOpticsPass';
import { CameraPreset, TimeOfDay, VenueId } from './types/fountain';
import { ConsoleUI } from './ui/ConsoleUI';

const CAMERA_PRESETS_BY_VENUE: Record<
  VenueId,
  Record<Exclude<CameraPreset, 'auto'>, { pos: [number, number, number]; target: [number, number, number] }>
> = {
  'canal-city': {
    stage: { pos: [0, 6.2, 26.2], target: [0, 4.3, -2.0] },
    nozzle: { pos: [-10.5, 2.0, 7.0], target: [1.5, 2.1, -1.0] },
    balcony: { pos: [13.2, 11.4, 15.8], target: [0, 4.5, -1.5] },
    atrium: { pos: [0, 15.5, 30.0], target: [0, 11.0, -10.0] },
  },
  'shatin-ntp': {
    stage: { pos: [6.8, 3.8, 16.4], target: [0, 3.8, -3.2] },
    nozzle: { pos: [-9.2, 1.4, 5.8], target: [0.5, 1.8, -2.5] },
    balcony: { pos: [-14.2, 8.8, 12.2], target: [0, 3.6, -3.0] },
    atrium: { pos: [0, 12.4, 22.0], target: [0, 5.4, -5.2] },
  },
  'tung-chung': {
    stage: { pos: [7.5, 4.0, 18.2], target: [-1.0, 3.8, -3.5] },
    nozzle: { pos: [-8.5, 1.35, 7.6], target: [1.5, 1.8, -1.5] },
    balcony: { pos: [12.5, 3.4, 9.5], target: [-11.5, 4.6, -4.5] },
    atrium: { pos: [-2.0, 13.5, 24.0], target: [0, 4.2, -5.0] },
  },
  'tat-tung': {
    stage: { pos: [2.2, 2.5, 11.4], target: [-1.6, 3.0, -4.5] },
    nozzle: { pos: [-11.2, 1.45, 7.0], target: [-1.2, 1.35, -1.5] },
    balcony: { pos: [-8.4, 2.1, 6.4], target: [-3.4, 2.0, -6.5] },
    atrium: { pos: [5.5, 9.8, 15.8], target: [-1.8, 2.0, -3.5] },
  },
  neyagawa: {
    stage: { pos: [0.5, 4.2, 22.5], target: [0, 3.0, -1.0] },
    nozzle: { pos: [-10.5, 1.8, 10.5], target: [0, 2.8, 0] },
    balcony: { pos: [14.5, 8.2, 16.5], target: [-1.0, 2.8, -2.0] },
    atrium: { pos: [0, 16.0, 26.5], target: [0, 2.5, -2.0] },
  },
  ogimachi: {
    stage: { pos: [3.0, 4.4, 21.0], target: [-1.5, 4.0, -3.5] },
    nozzle: { pos: [5.5, 1.6, 5.8], target: [-1.5, 1.6, 0.0] },
    balcony: { pos: [-3.8, 2.9, 8.2], target: [-7.8, 0.9, 1.4] },
    atrium: { pos: [0.0, 15.5, 23.0], target: [-1.5, 2.2, -2.5] },
  },
};

const PRESET_ORDER: CameraPreset[] = ['stage', 'nozzle', 'balcony', 'atrium', 'auto'];

function main(): void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 240);
  camera.position.set(...CAMERA_PRESETS_BY_VENUE['canal-city'].stage.pos);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Post-processing with MSAA WebGL2 render target + selective UnrealBloomPass
  const composerTarget = new THREE.WebGLRenderTarget(width, height, {
    samples: 4,
    type: THREE.HalfFloatType,
  });
  const composer = new EffectComposer(renderer, composerTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.19, // strength
    0.36, // radius
    0.89 // threshold
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // OrbitControls inside the Canal City canyon
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...CAMERA_PRESETS_BY_VENUE['canal-city'].stage.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 5;
  controls.maxDistance = 42;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.update();

  // Core Systems
  let punchShake = 0;
  const audio = new AudioEngine();
  const env = new CanalCityEnvironment(scene, renderer);
  const fountain = new FountainEngine(
    scene,
    env.waterSurface,
    (normX, colorHex, strength) => {
      env.panorama.triggerBurst(normX, colorHex, strength);
    },
    (strength) => {
      punchShake = Math.min(1, punchShake + strength * 0.35);
    }
  );

  // Real-time planar mirror reflection + background refraction passes (512×512)
  const waterOptics = new WaterOpticsPass(512);
  env.setOptics(waterOptics.reflectTexture, waterOptics.reflectMatrix);
  fountain.setOptics(waterOptics.reflectTexture, waterOptics.reflectMatrix);
  fountain.setRefractTexture(waterOptics.refractTexture);

  let ui: ConsoleUI;
  const director = new ShowDirector(audio, fountain, env, (results) => {
    ui.showResults(results);
  });

  // Smooth Camera Preset Transition State
  let currentCameraPreset: CameraPreset = 'stage';
  let camTransitionActive = false;
  let camTransT = 0;
  const camStartPos = new THREE.Vector3();
  const camEndPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camEndTarget = new THREE.Vector3();

  const selectCameraPreset = (preset: CameraPreset, immediate = false) => {
    currentCameraPreset = preset;
    if (preset === 'auto') {
      camTransitionActive = false;
      return;
    }
    const cfg = CAMERA_PRESETS_BY_VENUE[env.getVenue()][preset];
    if (immediate) {
      camera.position.set(...cfg.pos);
      controls.target.set(...cfg.target);
      controls.update();
      camTransitionActive = false;
      return;
    }
    camStartPos.copy(camera.position);
    camStartTarget.copy(controls.target);
    camEndPos.set(...cfg.pos);
    camEndTarget.set(...cfg.target);
    camTransT = 0;
    camTransitionActive = true;
  };

  // Cancel camera auto/transition if user manually grabs OrbitControls
  controls.addEventListener('start', () => {
    camTransitionActive = false;
    if (currentCameraPreset === 'auto') {
      currentCameraPreset = 'stage';
      ui.syncCameraButtons('stage');
    }
  });

  const setTimeOfDay = (tod: TimeOfDay) => {
    env.setTimeOfDay(tod);
    // Reduce bloom gently so projection walls and sunlit surfaces stay restful
    bloomPass.strength = tod === 'day' ? 0.1 : tod === 'dusk' ? 0.16 : 0.19;
  };

  const selectVenue = (venue: VenueId, immediateCamera = false) => {
    director.setVenue(venue);
    const tod = env.getTimeOfDay();
    bloomPass.strength = tod === 'day' ? 0.1 : tod === 'dusk' ? 0.16 : 0.19;
    selectCameraPreset('stage', immediateCamera);
    ui.syncCameraButtons('stage');
    ui.syncTimeButtons(tod);
  };

  ui = new ConsoleUI(director, fountain, env, audio, {
    onSelectCamera: selectCameraPreset,
    onCycleCamera: () => {
      const idx = PRESET_ORDER.indexOf(currentCameraPreset);
      const next = PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
      selectCameraPreset(next);
      ui.syncCameraButtons(next);
    },
    onSetTimeOfDay: setTimeOfDay,
    onSelectVenue: selectVenue,
  });

  // Direct 3D Basin Water Conducting (Click water to pulse nozzles; Shift+Drag to sweep)
  const raycaster = new THREE.Raycaster();
  const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();
  const ndc = new THREE.Vector2();

  let downX = 0;
  let downY = 0;
  let pointerDown = false;
  let lastSweepTime = 0;

  const raycastWater = (clientX: number, clientY: number): THREE.Vector3 | null => {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.ray.intersectPlane(waterPlane, hitPoint);
    if (!hit) return null;
    if (Math.abs(hit.x) <= 22 && hit.z >= -10 && hit.z <= 8.5) {
      return hit;
    }
    return null;
  };

  canvas.addEventListener('pointerdown', (e) => {
    pointerDown = true;
    downX = e.clientX;
    downY = e.clientY;
    if (e.shiftKey) {
      controls.enabled = false;
      const pt = raycastWater(e.clientX, e.clientY);
      if (pt) {
        audio.ensureStarted();
        director.triggerWaterPoint(pt.x, pt.z);
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerDown || !e.shiftKey) return;
    const now = performance.now();
    if (now - lastSweepTime < 55) return;
    const pt = raycastWater(e.clientX, e.clientY);
    if (pt) {
      lastSweepTime = now;
      director.triggerWaterPoint(pt.x, pt.z, false);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    controls.enabled = true;
    if (!pointerDown) return;
    pointerDown = false;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist < 6 && !e.shiftKey) {
      const pt = raycastWater(e.clientX, e.clientY);
      if (pt) {
        audio.ensureStarted();
        director.triggerWaterPoint(pt.x, pt.z);
      }
    }
  });

  canvas.addEventListener('pointercancel', () => {
    controls.enabled = true;
    pointerDown = false;
  });

  // Responsive Resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // Expose read-only inspection helper on window for debugging & verification
  (window as unknown as Record<string, unknown>).__CANAL_CITY__ = {
    getState: () => {
      const hud = director.getHUDState();
      return {
        venue: env.getVenue(),
        mode: hud.mode,
        playing: hud.playing,
        showId: hud.show.id,
        cameraPreset: currentCameraPreset,
        timeOfDay: env.getTimeOfDay(),
        nozzleCount: fountain.getActiveNozzleCount(),
        activePressures: fountain.getAllCurrentPressures().map((v) => Number(v.toFixed(2))),
        score: hud.score,
        combo: hud.combo,
        hype: Number(hud.hype.toFixed(2)),
        currentBeat: Number(hud.currentBeat.toFixed(2)),
        crowd: env.getVenue() === 'tung-chung' ? env.getTungChungCrowdStats() : undefined,
      };
    },
  };

  // Main Animation Loop
  let lastTime = performance.now() / 1000;
  const startTime = lastTime;

  const animate = () => {
    requestAnimationFrame(animate);
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - lastTime));
    lastTime = now;
    const elapsed = now - startTime;

    // Camera transition / Auto cinematic orbit
    if (camTransitionActive) {
      camTransT = Math.min(1, camTransT + dt * 1.45);
      const ease = 1 - Math.pow(1 - camTransT, 3);
      camera.position.lerpVectors(camStartPos, camEndPos, ease);
      controls.target.lerpVectors(camStartTarget, camEndTarget, ease);
      if (camTransT >= 1) camTransitionActive = false;
    } else if (currentCameraPreset === 'auto') {
      const theta = Math.sin(elapsed * 0.24) * 0.72;
      const r = 17.5 + Math.cos(elapsed * 0.17) * 3.2;
      const camY = 5.4 + Math.sin(elapsed * 0.31) * 3.4;
      camera.position.lerp(
        new THREE.Vector3(Math.sin(theta) * r, camY, Math.cos(theta) * r + 1.5),
        Math.min(1, dt * 1.8)
      );
      controls.target.lerp(new THREE.Vector3(0, 4.8, -2.5), Math.min(1, dt * 1.8));
    }

    controls.update();

    const energy = audio.getAudioEnergy(dt);
    director.update(dt, elapsed, energy);
    const hud = director.getHUDState();

    fountain.setDayFactor(env.getDayFactor());
    fountain.update(dt, elapsed, hud.beatPhase);

    const totalFlow = fountain.getTotalFlow();
    audio.updateWaterBed(totalFlow);

    env.update(
      dt,
      elapsed,
      hud.beatPhase,
      energy,
      fountain.getPalette(),
      hud.combo,
      hud.hype,
      totalFlow,
      env.getVenue() === 'tung-chung'
        ? fountain.getTungChungActiveJets()
        : env.getVenue() === 'ogimachi'
        ? fountain.getOgimachiActiveJets()
        : fountain.getNeyagawaActiveJets()
    );

    ui.update(dt);

    let shakeX = 0;
    let shakeY = 0;
    if (punchShake > 0.002) {
      shakeX = (Math.random() - 0.5) * 0.04 * punchShake;
      shakeY = (Math.random() - 0.5) * 0.05 * punchShake;
      camera.position.x += shakeX;
      camera.position.y += shakeY;
      punchShake *= Math.exp(-dt * 9.5);
    } else {
      punchShake = 0;
    }

    waterOptics.update(
      renderer,
      scene,
      camera,
      env.getWaterPlaneY(),
      [...env.getOpticsHiddenMeshes(), ...fountain.getReflectHiddenObjects()],
      fountain.getActiveEngineGroups()
    );

    composer.render();

    if (shakeX !== 0 || shakeY !== 0) {
      camera.position.x -= shakeX;
      camera.position.y -= shakeY;
    }
  };

  animate();
}

main();
