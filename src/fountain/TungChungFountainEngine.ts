import * as THREE from 'three';
import {
  BANK_ORDER,
  BankId,
  ChaseMode,
  CircleMode,
  COLOR_PALETTES,
  FanStyle,
  FormationId,
  PaletteId,
  PunchPattern,
  TUNG_CHUNG_TOTAL_NOZZLES,
  WiggleMode,
} from '../types/fountain';
import { WaterSurface } from '../scene/WaterSurface';
import { createWaterDropletTexture } from '../scene/textures';

const BANK_COUNT = BANK_ORDER.length; // 10 (uses 6 zone slots: punch, geyser, matrix, circle, fan, ring)
const MAX_PARTICLES = 9000;
const GRAVITY = -14.8;
const TILE_SIZE = 1.2;
const CORNER_COLS = 15; // c = 1..15 across 16 tiles (-9.6..+9.6)
const CORNER_ROWS = 11; // r = 1..11 across 12 tiles (-7.2..+7.2)
const MAX_HEIGHT = 11.0;
const cornerX = (c: number): number => -9.6 + c * TILE_SIZE;
const cornerZ = (r: number): number => -7.2 + r * TILE_SIZE;

// Active Tung Chung control zone indices inside BANK_ORDER:
// 0 = punch (Random Burst: all 165), 5 = geyser (Center 5x5: 25),
// 2 = matrix (Main Grid 9x11: 99), 9 = circle (Side Flanks 2x2x9: 36),
// 1 = fan (Cross Lines: 22), 4 = ring (Outer Border: 30)
const ACTIVE_ZONES = [0, 5, 2, 9, 1, 4] as const;

interface CornerNozzle {
  c: number;
  r: number;
  x: number;
  z: number;
  frac: number;
  phase: number;
  height: number;
  targetPower: number; // 0..1 of MAX_HEIGHT (11m)
  holdTimer: number; // seconds left before decaying back toward 0
  color: THREE.Color;
  zones: number[];
}

/**
 * Unified 165-nozzle dry-deck fountain engine for Tung Chung Citygate Outlets (Kinetica).
 * Every recessed nozzle underneath the 15×11 square granite tile corners (1.2m pitch) is the
 * exact same nozzle type with the exact same max power (11m).
 * Each push varies power and randomly chooses which nozzles inside the zone fire water.
 */
export class TungChungFountainEngine {
  readonly group = new THREE.Group();
  readonly nozzleCount = TUNG_CHUNG_TOTAL_NOZZLES; // 165

  private readonly waterSurface: WaterSurface;
  private readonly onPunchShock?: (strength: number) => void;

  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private bankRollTimers: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  private paletteId: PaletteId = 'kinetica';
  private fanStyle: FanStyle = 'dual';
  private punchPattern: PunchPattern = 'volley';
  private chaseMode: ChaseMode = 'wave';
  private circleMode: CircleMode = 'crown';
  private chaseSpeed = 1.0;
  private strobeEnabled = false;
  private dayFactor = 1.0;
  private rollStepCursor = 0;
  private climaxTimer = 0;
  private lastTime = 0;

  // One identical set of 165 recessed square-corner bores, LED lenses, and vertical aerated jets
  private nozzles: CornerNozzle[] = [];
  private zoneIndices = new Map<number, number[]>();
  private bezelMesh!: THREE.InstancedMesh;
  private ledPixelMesh!: THREE.InstancedMesh;
  private jetInstMesh!: THREE.InstancedMesh;
  private jetMat!: THREE.ShaderMaterial;

  // Natural falling droplet spray particles (zero artificial ground fog)
  private particlePoints!: THREE.Points;
  private particleMat!: THREE.ShaderMaterial;
  private pPos = new Float32Array(MAX_PARTICLES * 3);
  private pCol = new Float32Array(MAX_PARTICLES * 3);
  private pSize = new Float32Array(MAX_PARTICLES);
  private pAlpha = new Float32Array(MAX_PARTICLES);
  private pVel = new Float32Array(MAX_PARTICLES * 3);
  private pAge = new Float32Array(MAX_PARTICLES);
  private pLife = new Float32Array(MAX_PARTICLES);
  private pDrag = new Float32Array(MAX_PARTICLES);
  private pOpacity = new Float32Array(MAX_PARTICLES);
  private pAngle = new Float32Array(MAX_PARTICLES);
  private writeCursor = 0;

  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();
  private readonly whiteColor = new THREE.Color('#eef7ff');
  private readonly darkLensTint = new THREE.Color('#2a3638');
  private readonly bankSurfaceColors: THREE.Color[] = Array.from({ length: BANK_COUNT }, () => new THREE.Color());
  private readonly bankSurfaceIntensity: number[] = new Array(BANK_COUNT).fill(0);
  private readonly activeJetPoints: { x: number; z: number; height: number }[] = [];

  constructor(waterSurface: WaterSurface, onPunchShock?: (strength: number) => void) {
    this.waterSurface = waterSurface;
    this.onPunchShock = onPunchShock;
    this.group.visible = false;

    this.pAge.fill(999);
    this.pPos.fill(-50);

    for (const z of ACTIVE_ZONES) {
      this.zoneIndices.set(z, []);
    }

    this.buildUniformGridAndHardware();
    this.buildParticleSystem();
  }

  private buildUniformGridAndHardware(): void {
    // 1. Build 165 identical nozzles strictly under every interior 1.2m square tile corner
    for (let r = 1; r <= CORNER_ROWS; r++) {
      for (let c = 1; c <= CORNER_COLS; c++) {
        const idx = this.nozzles.length;
        const zones: number[] = [0]; // bank 0 (punch): all 165 corners
        if (c >= 6 && c <= 10 && r >= 4 && r <= 8) zones.push(5); // bank 5 (geyser): inner 5×5 (25)
        if (c >= 3 && c <= 13 && r >= 2 && r <= 10) zones.push(2); // bank 2 (matrix): 9×11 (99)
        if ((c <= 2 || c >= 14) && r >= 2 && r <= 10) zones.push(9); // bank 9 (circle): twin 2×9 flanks (36)
        if (c === r + 2 || c === 14 - r) zones.push(1); // bank 1 (fan): crossing diagonals (22)
        if (r === 1 || r === 11) zones.push(4); // bank 4 (ring): front & rear borders (30)

        for (const z of zones) {
          this.zoneIndices.get(z)?.push(idx);
        }

        this.nozzles.push({
          c,
          r,
          x: cornerX(c),
          z: cornerZ(r),
          frac: (c - 1) / (CORNER_COLS - 1),
          phase: r * 0.42 + c * 0.28,
          height: 0,
          targetPower: 0,
          holdTimer: 0,
          color: new THREE.Color('#00c8ff'),
          zones,
        });
      }
    }

    // 2. Recessed Circular Dark-Stainless Pockets directly under every square corner (165)
    const bezelGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.008, 16);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#202629',
      roughness: 0.36,
      metalness: 0.84,
    });
    this.bezelMesh = new THREE.InstancedMesh(bezelGeo, bezelMat, this.nozzles.length);

    // 3. Recessed Circular RGB LED Lenses inside each corner bore (165)
    const ledGeo = new THREE.RingGeometry(0.032, 0.078, 14);
    ledGeo.rotateX(-Math.PI / 2);
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.ledPixelMesh = new THREE.InstancedMesh(ledGeo, ledMat, this.nozzles.length);

    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.x, -0.071, n.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.bezelMesh.setMatrixAt(i, this.dummy.matrix);

      this.dummy.position.set(n.x, -0.066, n.z);
      this.dummy.updateMatrix();
      this.ledPixelMesh.setMatrixAt(i, this.dummy.matrix);
      this.ledPixelMesh.setColorAt(i, n.color);
    }
    this.bezelMesh.instanceMatrix.needsUpdate = true;
    this.ledPixelMesh.instanceMatrix.needsUpdate = true;
    if (this.ledPixelMesh.instanceColor) this.ledPixelMesh.instanceColor.needsUpdate = true;
    this.group.add(this.bezelMesh);
    this.group.add(this.ledPixelMesh);

    // 4. ONE Unified Slender Vertical Aerated Jet InstancedMesh (165 identical nozzles, max 11m)
    //    NOTE: do NOT redeclare `instanceColor` in custom ShaderMaterial GLSL!
    const jetGeo = new THREE.CylinderGeometry(0.048, 0.076, 1.0, 8, 8, true);
    jetGeo.translate(0, 0.5, 0);

    this.jetMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDayFactor: { value: 1.0 },
        uRefractMap: { value: null as THREE.Texture | null },
        uHasRefract: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vColor;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec4 vClipPos;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(1.0);
          #endif
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vClipPos = projectionMatrix * viewMatrix * wp;
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDayFactor;
        uniform sampler2D uRefractMap;
        uniform float uHasRefract;
        varying vec2 vUv;
        varying vec3 vColor;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec4 vClipPos;
        void main() {
          float ripple = 0.72 + 0.28 * sin(vUv.y * 30.0 - uTime * 17.0);
          float streak = 0.8 + 0.2 * sin(vUv.x * 18.84955 + vUv.y * 10.0 - uTime * 6.5);
          float tipFade = smoothstep(1.0, 0.68, vUv.y);
          float baseFade = smoothstep(0.0, 0.04, vUv.y);

          // Fresnel crystalline water-sheet refraction & backlit sunlight scattering
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0), 2.1);
          vec3 sunDir = normalize(vec3(16.0, 48.0, 18.0));
          float scatter = pow(max(0.0, dot(V, -sunDir)), 2.4) * 0.28 * uDayFactor;
          float spec = pow(max(abs(dot(N, normalize(sunDir + V))), 0.0), 48.0) * 0.55 * uDayFactor;

          float alpha = tipFade * baseFade * mix(0.86, 0.78, uDayFactor) * mix(0.68, 1.0, fresnel) * ripple * streak;
          // Daytime: refracted pale-sky core + crisp crystalline rim + subtle iridescent crest shimmer
          float ledGrad = smoothstep(0.92, 0.0, vUv.y);
          vec3 nightCol = mix(vec3(0.9, 0.96, 1.0), vColor * 1.15, 0.4 + 0.6 * ledGrad);
          vec3 dayCore = mix(vec3(0.76, 0.89, 0.96), vec3(1.0, 1.0, 1.0), clamp(fresnel * 0.88 + ripple * 0.35 + scatter, 0.0, 1.0));
          float prismMask = smoothstep(0.42, 0.88, vUv.y) * fresnel * uDayFactor * 0.14;
          vec3 prism = 0.5 + 0.5 * cos(vUv.y * 14.0 + uTime * 2.0 + vec3(0.0, 2.094, 4.188));
          vec3 dayCol = mix(dayCore, prism, prismMask) + vec3(spec);
          vec3 finalCol = mix(nightCol, dayCol, uDayFactor * 0.88);

          if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
            vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
            vec2 disp = N.xy * (0.024 + 0.01 * ripple);
            vec3 bg;
            bg.r = texture2D(uRefractMap, clamp(suv + disp + vec2(0.003, 0.0), 0.002, 0.998)).r;
            bg.g = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).g;
            bg.b = texture2D(uRefractMap, clamp(suv + disp - vec2(0.003, 0.0), 0.002, 0.998)).b;
            finalCol = mix(bg * vec3(0.92, 0.97, 1.0), finalCol, clamp(fresnel * 0.72 + 0.38, 0.0, 1.0));
          }

          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    });

    this.jetInstMesh = new THREE.InstancedMesh(jetGeo, this.jetMat, this.nozzles.length);
    this.jetInstMesh.frustumCulled = false;
    for (let i = 0; i < this.nozzles.length; i++) {
      this.dummy.position.set(this.nozzles[i].x, -0.065, this.nozzles[i].z);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.jetInstMesh.setMatrixAt(i, this.dummy.matrix);
      this.jetInstMesh.setColorAt(i, this.nozzles[i].color);
    }
    this.jetInstMesh.instanceMatrix.needsUpdate = true;
    if (this.jetInstMesh.instanceColor) this.jetInstMesh.instanceColor.needsUpdate = true;
    this.group.add(this.jetInstMesh);
  }

  private buildParticleSystem(): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(this.pAngle, 1));

    const tex = createWaterDropletTexture();
    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uMap: { value: tex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aAngle;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vAngle;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vAngle = aAngle;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (190.0 / max(1.0, -mv.z)), 1.0, 72.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vAngle;
        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vAngle);
          float s = sin(vAngle);
          uv = mat2(c, -s, s, c) * uv + 0.5;
          vec4 t = texture2D(uMap, uv);
          gl_FragColor = vec4(vColor, t.a * vAlpha);
        }
      `,
    });

    this.particlePoints = new THREE.Points(geo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.group.add(this.particlePoints);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    color: THREE.Color,
    opacity = 0.58,
    drag = 0.42
  ): void {
    const i = this.writeCursor;
    this.writeCursor = (this.writeCursor + 1) % MAX_PARTICLES;
    const i3 = i * 3;
    this.pPos[i3] = x;
    this.pPos[i3 + 1] = y;
    this.pPos[i3 + 2] = z;
    this.pVel[i3] = vx;
    this.pVel[i3 + 1] = vy;
    this.pVel[i3 + 2] = vz;
    this.pCol[i3] = color.r;
    this.pCol[i3 + 1] = color.g;
    this.pCol[i3 + 2] = color.b;
    this.pSize[i] = size;
    this.pAge[i] = 0;
    this.pLife[i] = life;
    this.pOpacity[i] = opacity;
    this.pDrag[i] = drag;
    this.pAngle[i] = Math.random() * Math.PI * 2;
    this.pAlpha[i] = opacity;
  }

  /**
   * Core Tung Chung Kinetica behavior: every push rolls a fresh push-level power scalar,
   * randomly chooses which square-corner nozzles inside the zone fire water, and gives each
   * active nozzle an individual randomized height/power up to 11m max power.
   */
  private rollZonePush(bankIdx: number, pushStrength: number): void {
    const indices = this.zoneIndices.get(bankIdx);
    if (!indices || indices.length === 0) return;

    const pal = COLOR_PALETTES[this.paletteId];
    const pushPower = (0.45 + Math.random() * 0.55) * THREE.MathUtils.clamp(pushStrength, 0.2, 1.15);
    const holdDur = 0.52 + Math.random() * 0.45;
    const step = this.rollStepCursor++;
    const sweepCenter = (step % 7) / 6;

    // Color accent per zone (overridden at night into vibrant rainbow corner pixels)
    const zoneColorIdx = bankIdx === 0 ? 0 : bankIdx === 5 ? 0 : bankIdx === 2 ? 2 : bankIdx === 9 ? 1 : bankIdx === 1 ? 2 : 1;

    // Bank 0 (Pad 1 — Rand Burst): fire only a FEW distinct random nozzles and shoot ALL of them up high
    if (bankIdx === 0) {
      let pool = indices;
      if (this.punchPattern === 'sweep-lr') {
        const filtered = indices.filter((idx) => Math.abs(this.nozzles[idx].frac - sweepCenter) < 0.22);
        if (filtered.length > 0) pool = filtered;
      } else if (this.punchPattern === 'alternate') {
        const filtered = indices.filter((idx) => (this.nozzles[idx].c + this.nozzles[idx].r) % 2 === step % 2);
        if (filtered.length > 0) pool = filtered;
      }

      let targetCount = 4 + Math.floor(Math.random() * 3); // volley: 4–6 nozzles
      if (this.punchPattern === 'center-pair') {
        targetCount = 2 + Math.floor(Math.random() * 3); // Sparse: 2–4 nozzles
      } else if (this.punchPattern === 'sweep-lr') {
        targetCount = 3 + Math.floor(Math.random() * 3); // Sweep: 3–5 nozzles
      } else if (this.punchPattern === 'step') {
        targetCount = 2 + Math.floor(Math.random() * 2); // 2–3 nozzles
      }

      const pickCount = Math.min(targetCount, pool.length);
      const anchorIdx = pool[Math.floor(Math.random() * pool.length)];
      const anchor = this.nozzles[anchorIdx];
      // Pick a tight organic cluster of nearby square-corner nozzles around the random anchor
      const chosen = pool
        .map((idx) => {
          const n = this.nozzles[idx];
          const dist = Math.hypot(n.c - anchor.c, n.r - anchor.r);
          return { idx, score: idx === anchorIdx ? -1 : dist + Math.random() * 0.65 };
        })
        .sort((a, b) => a.score - b.score)
        .slice(0, pickCount)
        .map((item) => item.idx);

      const highBoost = Math.max(0.9, pushStrength);
      for (const idx of chosen) {
        const n = this.nozzles[idx];
        n.targetPower = THREE.MathUtils.clamp((0.86 + Math.random() * 0.14) * highBoost, 0.85, 1.0);
        n.holdTimer = Math.max(n.holdTimer, 0.85 + Math.random() * 0.3);
        n.color.set(pal.colors[Math.floor(Math.random() * 3)]);
      }
      this.onPunchShock?.(0.65);
      return;
    }

    let anyFired = false;
    for (const idx of indices) {
      const n = this.nozzles[idx];
      let chance = 0.34;

      if (bankIdx === 2) {
        // Main Grid (9×11)
        const f = (n.c - 3) / 10;
        if (this.chaseMode === 'ltr') chance = Math.abs(f - sweepCenter) < 0.26 ? 0.72 : 0.08;
        else if (this.chaseMode === 'rtl') chance = Math.abs(f - (1 - sweepCenter)) < 0.26 ? 0.72 : 0.08;
        else if (this.chaseMode === 'center-out') {
          const d = Math.abs(f - 0.5) * 2;
          chance = d < 0.52 ? 0.58 : 0.16;
        } else if (this.chaseMode === 'alternate') chance = (n.c + n.r) % 2 === step % 2 ? 0.55 : 0.05;
        else if (this.chaseMode === 'all') chance = 0.56;
        else chance = 0.3 + 0.24 * Math.sin(f * Math.PI * 2.0 + this.lastTime * 1.4);
      } else if (bankIdx === 9) {
        // Side Flanks (2×2×9)
        const rf = (n.r - 2) / 8;
        if (this.circleMode === 'spin') chance = Math.abs(rf - sweepCenter) < 0.28 ? 0.7 : 0.12;
        else if (this.circleMode === 'spiral') chance = (n.r + step) % 3 === 0 ? 0.72 : 0.14;
        else if (this.circleMode === 'bloom') chance = 0.55 - Math.abs(rf - 0.5) * 0.65;
        else chance = 0.42;
      } else if (bankIdx === 1) {
        // Cross Lines (22)
        if (this.fanStyle === 'sheet') {
          const onMain = n.c === n.r + 2;
          chance = (onMain ? 0 : 1) === step % 2 ? 0.68 : 0.08;
        } else if (this.fanStyle === 'peacock') {
          chance = 0.5;
        } else {
          chance = 0.44;
        }
      } else {
        // Center Zone (25) or Outer Border (30)
        chance = 0.38;
      }

      if (Math.random() < chance) {
        const indivPower = (0.18 + Math.random() * 0.82) * pushPower;
        n.targetPower = Math.min(1, Math.max(n.holdTimer > 0.1 ? n.targetPower * 0.7 : 0, indivPower));
        n.holdTimer = holdDur * (0.7 + Math.random() * 0.6);
        n.color.set(pal.colors[(zoneColorIdx + Math.floor(Math.random() * 2)) % 3]);
        anyFired = true;
      }
    }

    // Guarantee at least a couple of jets pop on every explicit manual push
    if (!anyFired) {
      const pick = indices[Math.floor(Math.random() * indices.length)];
      const n = this.nozzles[pick];
      n.targetPower = Math.min(1, (0.35 + Math.random() * 0.65) * pushPower);
      n.holdTimer = holdDur;
      n.color.set(pal.colors[zoneColorIdx]);
    }

    if (bankIdx === 0 && pushPower > 0.72) {
      this.onPunchShock?.(pushPower * 0.5);
    }
  }

  // --- Shared Control API ---
  setDayFactor(df: number): void {
    this.dayFactor = df;
    const blend = df > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.particleMat.blending !== blend) {
      this.particleMat.blending = blend;
      this.particleMat.needsUpdate = true;
    }
  }

  setRefractTexture(tex: THREE.Texture): void {
    this.jetMat.uniforms.uRefractMap.value = tex;
    this.jetMat.uniforms.uHasRefract.value = 1.0;
  }

  setMasterPressure(val: number): void {
    this.masterPressure = THREE.MathUtils.clamp(val, 0.2, 1.4);
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
  }

  setFanStyle(style: FanStyle): void {
    this.fanStyle = style;
  }

  setPunchPattern(pattern: PunchPattern): void {
    this.punchPattern = pattern;
  }

  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
  }

  setCircleMode(mode: CircleMode): void {
    this.circleMode = mode;
  }

  setWiggleMode(_mode: WiggleMode): void {
    // Bank 8 (Ground Mist) removed for Tung Chung
  }

  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.6);
  }

  setStrobe(enabled: boolean): void {
    this.strobeEnabled = enabled;
  }

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0 || !(ACTIVE_ZONES as readonly number[]).includes(idx)) return;
    const prev = this.targetPressure[idx];
    const clamped = THREE.MathUtils.clamp(pressure, 0, 1);
    this.targetPressure[idx] = clamped;
    if (clamped > 0.25 && prev <= 0.25) {
      this.rollZonePush(idx, clamped);
      this.bankRollTimers[idx] = (0.55 + Math.random() * 0.35) / this.chaseSpeed;
    }
  }

  firePunch(pattern: PunchPattern = this.punchPattern, strength = 1.0): void {
    const prev = this.punchPattern;
    this.punchPattern = pattern;
    this.rollZonePush(0, strength);
    this.punchPattern = prev;
    this.bankPulseBoost[0] = Math.max(this.bankPulseBoost[0], Math.min(1, strength));
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 1.8;
    const pal = COLOR_PALETTES[this.paletteId];
    for (const n of this.nozzles) {
      if (Math.random() < 0.62) {
        n.targetPower = 0.45 + Math.random() * 0.55;
        n.holdTimer = 0.85 + Math.random() * 0.7;
        n.color.set(pal.colors[Math.floor(Math.random() * 3)]);
      }
    }
    for (const z of ACTIVE_ZONES) {
      this.bankPulseBoost[z] = 0.95;
    }
    this.onPunchShock?.(0.8);
  }

  triggerWaterPoint(wx: number, wz: number): BankId {
    this.waterSurface.addRipple(wx, wz, 1.2);
    const pal = COLOR_PALETTES[this.paletteId];
    let hitAny = false;
    for (const n of this.nozzles) {
      if (Math.hypot(n.x - wx, n.z - wz) < 3.4 && Math.random() < 0.6) {
        n.targetPower = 0.24 + Math.random() * 0.72;
        n.holdTimer = 0.65 + Math.random() * 0.5;
        n.color.set(pal.colors[Math.floor(Math.random() * 3)]);
        hitAny = true;
      }
    }
    return hitAny ? 'matrix' : 'punch';
  }

  applyFormation(formation: FormationId): void {
    this.targetPressure.fill(0);
    if (formation === 'stop') return;

    if (formation === 'finale') {
      this.targetPressure[0] = 0.9;
      this.targetPressure[5] = 0.95;
      this.targetPressure[2] = 0.92;
      this.targetPressure[9] = 0.9;
      this.targetPressure[1] = 0.88;
      this.targetPressure[4] = 0.85;
      this.triggerClimaxSurge();
    } else if (formation === 'side-arch') {
      // Center + Flanks
      this.targetPressure[5] = 0.95;
      this.targetPressure[9] = 0.92;
      this.rollZonePush(5, 0.95);
      this.rollZonePush(9, 0.92);
    } else if (formation === 'fan-punch') {
      // Cross + Burst
      this.targetPressure[1] = 0.92;
      this.targetPressure[0] = 0.82;
      this.rollZonePush(1, 0.92);
      this.rollZonePush(0, 0.82);
    } else if (formation === 'whip-cross') {
      // Random Scatter across all 165 nozzles
      this.targetPressure[0] = 0.88;
      this.targetPressure[2] = 0.75;
      this.rollZonePush(0, 0.88);
    } else if (formation === 'aquatree') {
      // Calm Kinetica ambient idle: gentle sparse random pops
      this.targetPressure[2] = 0.38;
      this.targetPressure[4] = 0.28;
      this.rollZonePush(2, 0.38);
      this.rollZonePush(4, 0.28);
    }
  }

  getAllCurrentPressures(): number[] {
    return [...this.currentPressure];
  }

  getTotalFlow(): number {
    let activeSum = 0;
    for (const n of this.nozzles) activeSum += n.height / MAX_HEIGHT;
    return Math.min(1, activeSum / 26);
  }

  getActiveJetPoints(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.activeJetPoints;
  }

  resetAll(): void {
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.bankRollTimers.fill(0);
    this.activeJetPoints.length = 0;
    for (const n of this.nozzles) {
      n.height = 0;
      n.targetPower = 0;
      n.holdTimer = 0;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pPos[i * 3 + 1] = -50;
    }
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, dt);
    this.lastTime = time;
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    const pal = COLOR_PALETTES[this.paletteId];
    const strobeOn = !this.strobeEnabled || Math.sin(time * 28.0) > 0;

    // 1. Update bank pressures & periodically re-roll random subsets while held/active
    for (const z of ACTIVE_ZONES) {
      this.bankPulseBoost[z] = Math.max(0, this.bankPulseBoost[z] - safeDt * 0.9);
      const climaxAdd = this.climaxTimer > 0 ? 0.9 : 0;
      const target = Math.min(1.05, Math.max(this.targetPressure[z], this.bankPulseBoost[z], climaxAdd));
      const rate = target > this.currentPressure[z] ? 6.0 : 3.2;
      this.currentPressure[z] = THREE.MathUtils.lerp(
        this.currentPressure[z],
        target,
        Math.min(1, safeDt * rate)
      );

      if (this.currentPressure[z] > 0.2) {
        this.bankRollTimers[z] -= safeDt;
        if (this.bankRollTimers[z] <= 0) {
          this.rollZonePush(z, this.currentPressure[z]);
          this.bankRollTimers[z] = (0.55 + Math.random() * 0.35) / this.chaseSpeed;
        }
      }
    }

    // 2. Update all 165 uniform vertical aerated jets + recessed LED pixels
    this.jetMat.uniforms.uTime.value = time;
    this.jetMat.uniforms.uDayFactor.value = this.dayFactor;

    const nightBoost = 1 - this.dayFactor;
    const kColors = ['#00c8ff', '#ff3b8d', '#38e890', '#ffd166', '#9d5cff', '#ff5e4d'];
    this.activeJetPoints.length = 0;

    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      if (n.holdTimer > 0) {
        n.holdTimer = Math.max(0, n.holdTimer - safeDt);
      } else {
        n.targetPower = 0;
      }

      const targetH = n.targetPower * MAX_HEIGHT * this.masterPressure;
      const slewRate = targetH > n.height ? 8.2 : 4.2;
      n.height = THREE.MathUtils.lerp(n.height, targetH, Math.min(1, safeDt * slewRate));
      if (n.height < 0.01 && targetH === 0) n.height = 0;
      if (n.height > 0.35) {
        this.activeJetPoints.push({ x: n.x, z: n.z, height: n.height });
      }

      const visH = Math.max(0.001, n.height);
      const active = n.height > 0.08;
      // Uniform nozzle bore radius across all 165 corners (slight natural spread on taller plumes)
      const rScale = active ? 0.92 + Math.min(0.45, (n.height / MAX_HEIGHT) * 0.45) : 0.001;

      this.dummy.position.set(n.x, -0.065, n.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(rScale, visH, rScale);
      this.dummy.updateMatrix();
      this.jetInstMesh.setMatrixAt(i, this.dummy.matrix);
      this.jetInstMesh.setColorAt(i, strobeOn ? n.color : this.whiteColor);

      // LED lens directly under the square corner tracks this nozzle's own active height/power
      const powerFrac = Math.min(1, n.height / MAX_HEIGHT);
      if (nightBoost > 0.2) {
        const hex = kColors[Math.floor((n.frac * 5.99 + n.phase + time * 0.35) % 6 + 6) % 6];
        this.tempColor.set(hex);
        const brightness = (0.22 + powerFrac * 0.78) * (strobeOn ? 1 : 0.2) * (0.45 + nightBoost * 0.55);
        this.tempColor.multiplyScalar(brightness);
      } else {
        this.tempColor.set(pal.colors[i % 3]).lerp(this.darkLensTint, 0.65 - powerFrac * 0.25);
      }
      this.ledPixelMesh.setColorAt(i, this.tempColor);

      // Natural falling spray droplets off active jets (no artificial ground fog)
      if (n.height > 2.2 && Math.random() < safeDt * (4.5 + powerFrac * 14)) {
        this.tempColor.lerpColors(n.color, this.whiteColor, 0.48 + this.dayFactor * 0.44);
        this.spawnParticle(
          n.x + (Math.random() - 0.5) * 0.16,
          n.height * (0.68 + Math.random() * 0.28),
          n.z + (Math.random() - 0.5) * 0.16,
          (Math.random() - 0.5) * 1.1,
          0.9 + Math.random() * 1.5,
          (Math.random() - 0.5) * 1.1,
          0.34 + Math.random() * 0.28,
          0.65 + Math.random() * 0.4,
          this.tempColor,
          0.54,
          0.38
        );
      }
    }
    this.jetInstMesh.instanceMatrix.needsUpdate = true;
    if (this.jetInstMesh.instanceColor) this.jetInstMesh.instanceColor.needsUpdate = true;
    if (this.ledPixelMesh.instanceColor) this.ledPixelMesh.instanceColor.needsUpdate = true;

    // 3. Feed WaterSurface subtle dynamic bank reflections
    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankSurfaceColors[i].set(pal.colors[i % 3]);
      this.bankSurfaceIntensity[i] = Math.min(1, this.currentPressure[i] * 0.8) * (0.28 + nightBoost * 0.72);
    }
    this.waterSurface.setBankLights(this.bankSurfaceColors, this.bankSurfaceIntensity);

    // 4. Integrate pooled falling-droplet spray particles
    const posAttr = this.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
    const alphaAttr = this.particlePoints.geometry.attributes.aAlpha as THREE.BufferAttribute;
    const colAttr = this.particlePoints.geometry.attributes.aColor as THREE.BufferAttribute;
    const sizeAttr = this.particlePoints.geometry.attributes.aSize as THREE.BufferAttribute;
    const angleAttr = this.particlePoints.geometry.attributes.aAngle as THREE.BufferAttribute;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pAge[i] >= this.pLife[i]) continue;
      this.pAge[i] += safeDt;
      const i3 = i * 3;
      if (this.pAge[i] >= this.pLife[i] || this.pPos[i3 + 1] < -0.05) {
        this.pAlpha[i] = 0;
        this.pPos[i3 + 1] = -50;
        continue;
      }
      const drag = Math.exp(-this.pDrag[i] * safeDt);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 1] += GRAVITY * 0.72 * safeDt;
      this.pVel[i3 + 2] *= drag;
      this.pPos[i3] += this.pVel[i3] * safeDt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * safeDt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * safeDt;
      const frac = this.pAge[i] / this.pLife[i];
      this.pAlpha[i] = this.pOpacity[i] * (1 - frac);
    }
    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    angleAttr.needsUpdate = true;
  }

  dispose(): void {
    this.bezelMesh.geometry.dispose();
    this.ledPixelMesh.geometry.dispose();
    this.jetInstMesh.geometry.dispose();
    this.jetMat.dispose();
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
  }
}
