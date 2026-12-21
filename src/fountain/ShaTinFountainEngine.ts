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
  SHATIN_TOTAL_NOZZLES,
  WiggleMode,
} from '../types/fountain';
import { WaterSurface } from '../scene/WaterSurface';
import { createWaterDropletTexture } from '../scene/textures';

const BANK_COUNT = BANK_ORDER.length; // 10 (uses 8 slots: punch, fan, matrix, ring, geyser, screen, wiggle, circle)
const MAX_PARTICLES = 12000;
const GRAVITY = -14.8;

const MATRIX_ROWS_Z = [-2.5, -1.1, 0.3, 1.7] as const;
const MATRIX_COLS = 40;
const CURTAIN_COLS = 48;
const WING_COLS_PER_SIDE = 12;
const WING_ROWS_Z = [2.55, 3.45] as const;

interface GridEmitter {
  x: number;
  z: number;
  bankIdx: number; // 2 = matrix, 9 = circle, 1 = fan
  row: number;
  col: number;
  totalCols: number;
  side: -1 | 0 | 1;
  level: number;
  burstTimer: number;
  seed: number;
  color: THREE.Color;
}

interface AirSpireState {
  x: number;
  z: number;
  active: boolean;
  delay: number;
  age: number;
  height: number;
  velY: number;
  maxHeight: number;
  color: THREE.Color;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface CalyxConeState {
  x: number;
  z: number;
  colorA: THREE.Color;
  colorB: THREE.Color;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  phase: number;
}

interface TroughSegment {
  x: number;
  z: number;
  len: number;
  rotY: number;
  rowRef: 'curtain' | 'matrix' | 'wing' | 'perimeter';
  rowIdx: number;
  colFrac: number;
}

/**
 * Dedicated dry-deck fountain engine for Sha Tin New Town Plaza (7/F NTP Sky Garden),
 * modeled directly on reference shows 4dCy1saJkaY (Waterlight Symphony) & RzxyaZ2vcBA (Dusk):
 *   [1] punch  (0): 5   Air Spires — frothy aerated burst columns
 *   [2] geyser (5): 7   High Shooters — feathery crystalline vertical spears
 *   [3] matrix (2): 160 2D Floor Matrix — 4×40 dense dry-deck jets + linear RGB floor LED troughs
 *   [4] circle (9): 48  Rear Curtain — full-width dense silky rear water wall
 *   [5] fan    (1): 48  Twin Wing Blocks — flanking 2×12 dense rainbow dry-deck wings
 *   [6] ring   (4): 3   Calyx Cones — saturated two-tone rotating tulip vortex cones
 *   [7] screen (6): 1   180° Water Fan — central silver slotted half-dome + silky mist-veil fan
 *   [8] wiggle (8): 15  Fog & Center Plume — glowing plaza fog blanket + sapphire foaming plume
 */
export class ShaTinFountainEngine {
  readonly group = new THREE.Group();
  readonly nozzleCount = SHATIN_TOTAL_NOZZLES;

  private readonly waterSurface: WaterSurface;
  private readonly onPunchShock?: (strength: number) => void;

  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  private paletteId: PaletteId = 'christmas';
  private fanStyle: FanStyle = 'dual';
  private punchPattern: PunchPattern = 'volley';
  private chaseMode: ChaseMode = 'wave';
  private circleMode: CircleMode = 'crown';
  private wiggleMode: WiggleMode = 'wave';
  private chaseSpeed = 1.0;
  private strobeEnabled = false;
  private dayFactor = 0;
  private punchStepCursor = 0;
  private punchHoldCooldown = 0;
  private climaxTimer = 0;

  // Flush floor hardware + linear LED troughs
  private gridEmitters: GridEmitter[] = [];
  private ledTileMesh!: THREE.InstancedMesh;
  private troughSegments: TroughSegment[] = [];
  private troughMesh!: THREE.InstancedMesh;
  private jetInstMesh!: THREE.InstancedMesh;
  private jetMat!: THREE.ShaderMaterial;
  private collarMesh!: THREE.InstancedMesh;

  // Bank [1] 5 Air Spires (punch)
  private airSpires: AirSpireState[] = [];

  // Bank [2] 7 High Shooters (geyser)
  private shooterMeshes: THREE.Mesh[] = [];
  private shooterMats: THREE.ShaderMaterial[] = [];
  private shooterXs = [-12.6, -8.4, -4.2, 0, 4.2, 8.4, 12.6];
  private shooterZ = -3.35;
  private shooterLevels: number[] = new Array(7).fill(0);

  // Bank [6] 3 Calyx Vortex Cones (ring)
  private calyxCones: CalyxConeState[] = [];

  // Bank [7] Central Silver Slotted Dome & Silky 180° Water Fan (screen)
  private waterFanMesh!: THREE.Mesh;
  private waterFanMat!: THREE.ShaderMaterial;

  // Bank [8] Low Plaza Fog Blanket + Central Sapphire Foaming Cascade Plume (wiggle)
  private fogMesh!: THREE.Mesh;
  private fogMat!: THREE.ShaderMaterial;
  private centerPlumeMesh!: THREE.Mesh;
  private centerPlumeMat!: THREE.ShaderMaterial;

  // Pooled particle spray system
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
  private readonly tempColor2 = new THREE.Color();
  private readonly bankSurfaceColors: THREE.Color[] = Array.from(
    { length: BANK_COUNT },
    () => new THREE.Color('#38d4e8')
  );
  private readonly bankSurfaceIntensity: number[] = new Array(BANK_COUNT).fill(0);

  constructor(waterSurface: WaterSurface, onPunchShock?: (strength: number) => void) {
    this.waterSurface = waterSurface;
    this.onPunchShock = onPunchShock;
    this.group.visible = false;

    this.buildGridAndFloorHardware();
    this.buildLinearLedTroughs();
    this.buildSilverDomeAndWaterFan();
    this.buildCalyxCones();
    this.buildAirSpires();
    this.buildHighShooters();
    this.buildFogAndCenterPlume();
    this.buildParticleSystem();
  }

  private buildGridAndFloorHardware(): void {
    // 1. 160-jet 2D Floor Matrix (4 straight rows × 40 cols, tight 0.66m spacing)
    for (let r = 0; r < MATRIX_ROWS_Z.length; r++) {
      for (let c = 0; c < MATRIX_COLS; c++) {
        const frac = c / (MATRIX_COLS - 1);
        this.gridEmitters.push({
          x: THREE.MathUtils.lerp(-13.2, 13.2, frac),
          z: MATRIX_ROWS_Z[r],
          bankIdx: 2, // matrix
          row: r,
          col: c,
          totalCols: MATRIX_COLS,
          side: 0,
          level: 0,
          burstTimer: 0,
          seed: (r * 13.7 + c * 2.91) % 6.283,
          color: new THREE.Color('#00d4ff'),
        });
      }
    }

    // 2. 48-jet Full-Width Rear Curtain (dense 0.56m wall behind silver dome)
    for (let c = 0; c < CURTAIN_COLS; c++) {
      const frac = c / (CURTAIN_COLS - 1);
      this.gridEmitters.push({
        x: THREE.MathUtils.lerp(-13.5, 13.5, frac),
        z: -4.65,
        bankIdx: 9, // circle
        row: 0,
        col: c,
        totalCols: CURTAIN_COLS,
        side: 0,
        level: 0,
        burstTimer: 0,
        seed: (c * 1.73) % 6.283,
        color: new THREE.Color('#6d9bff'),
      });
    }

    // 3. 48-jet Twin Wing Blocks (Left 2×12 & Right 2×12 flanking the center 180° fan aisle)
    for (const side of [-1, 1] as const) {
      for (let r = 0; r < WING_ROWS_Z.length; r++) {
        for (let c = 0; c < WING_COLS_PER_SIDE; c++) {
          const frac = c / (WING_COLS_PER_SIDE - 1);
          const x =
            side === -1
              ? THREE.MathUtils.lerp(-13.2, -5.2, frac)
              : THREE.MathUtils.lerp(5.2, 13.2, frac);
          this.gridEmitters.push({
            x,
            z: WING_ROWS_Z[r],
            bankIdx: 1, // fan
            row: r,
            col: side === -1 ? c : WING_COLS_PER_SIDE + c,
            totalCols: WING_COLS_PER_SIDE * 2,
            side,
            level: 0,
            burstTimer: 0,
            seed: (r * 9.1 + c * 3.17 + (side > 0 ? 1.5 : 0)) % 6.283,
            color: new THREE.Color('#35e0a1'),
          });
        }
      }
    }

    // Custom aerated tapered plume geometry (slightly flared misty crown, zero flat cutoff)
    const plumePts: THREE.Vector2[] = [
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.044, 0.25),
      new THREE.Vector2(0.056, 0.58),
      new THREE.Vector2(0.072, 0.84),
      new THREE.Vector2(0.088, 0.96),
      new THREE.Vector2(0.025, 1.0),
    ];
    const jetGeo = new THREE.LatheGeometry(plumePts, 8);
    const seeds = new Float32Array(this.gridEmitters.length);
    for (let i = 0; i < this.gridEmitters.length; i++) {
      seeds[i] = this.gridEmitters[i].seed;
    }
    jetGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));

    // Custom instanced aerated water shader supporting per-instance instanceMatrix + instanceColor
    this.jetMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uDayFactor: { value: 0 },
        uRefractMap: { value: null as THREE.Texture | null },
        uHasRefract: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vSeed;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(1.0);
          #endif
          vSeed = aSeed;
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vClipPos = projectionMatrix * mvPos;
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
        varying float vSeed;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          // Upward-flowing beaded crystal droplets & lacy aerated foam shimmer
          float flow1 = sin(vUv.y * 32.0 - uTime * 21.0 + vSeed * 4.0);
          float flow2 = cos(vUv.x * 16.0 + vUv.y * 18.0 - uTime * 14.0 + vSeed);
          float droplets = 0.68 + 0.32 * (flow1 * 0.62 + flow2 * 0.38);

          // Soft feathered crown apex & clean ground entry
          float topFade = smoothstep(1.0, 0.72, vUv.y);
          float baseFade = smoothstep(0.0, 0.05, vUv.y);

          // Saturated neon LED uplighting lower 70%, sparkling frosted white crest
          float ledZone = smoothstep(0.88, 0.08, vUv.y) * (1.0 - uDayFactor * 0.58);
          vec3 crestWhite = vec3(0.92, 0.96, 1.0);
          vec3 col = mix(crestWhite, vColor, ledZone) * (0.86 + 0.24 * droplets);

          if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
            vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
            vec3 N = normalize(vWorldNormal);
            vec2 disp = N.xy * (0.02 + 0.01 * droplets);
            vec3 bg;
            bg.r = texture2D(uRefractMap, clamp(suv + disp + vec2(0.003, 0.0), 0.002, 0.998)).r;
            bg.g = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).g;
            bg.b = texture2D(uRefractMap, clamp(suv + disp - vec2(0.003, 0.0), 0.002, 0.998)).b;
            col = mix(bg * mix(vColor * 0.65 + vec3(0.35), vec3(0.9, 0.96, 1.0), uDayFactor), col, 0.68);
          }

          // Gentle luminance cap prevents bloom from washing neon colors to white
          col = min(col, vec3(0.94));
          float alpha = droplets * topFade * baseFade * mix(0.84, 0.66, uDayFactor);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.jetInstMesh = new THREE.InstancedMesh(jetGeo, this.jetMat, this.gridEmitters.length);
    this.jetInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.gridEmitters.length; i++) {
      this.dummy.position.set(this.gridEmitters[i].x, -5, this.gridEmitters[i].z);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.jetInstMesh.setMatrixAt(i, this.dummy.matrix);
      this.jetInstMesh.setColorAt(i, this.gridEmitters[i].color);
    }
    this.jetInstMesh.instanceMatrix.needsUpdate = true;
    if (this.jetInstMesh.instanceColor) this.jetInstMesh.instanceColor.needsUpdate = true;
    this.jetInstMesh.frustumCulled = false;
    this.group.add(this.jetInstMesh);

    // Flush stainless recessed nozzle collars + bright square RGB floor LED pixel dots
    const totalHardware = this.gridEmitters.length + 7 + 5 + 3; // 256 + shooters + spires + calyx
    const collarGeo = new THREE.RingGeometry(0.06, 0.115, 12);
    collarGeo.rotateX(-Math.PI / 2);
    const collarMat = new THREE.MeshBasicMaterial({
      color: '#9aa8b8',
      transparent: true,
      opacity: 0.44,
    });
    this.collarMesh = new THREE.InstancedMesh(collarGeo, collarMat, totalHardware);

    const tileGeo = new THREE.PlaneGeometry(0.18, 0.18);
    tileGeo.rotateX(-Math.PI / 2);
    const tileMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.ledTileMesh = new THREE.InstancedMesh(tileGeo, tileMat, totalHardware);

    let hi = 0;
    const placeHW = (x: number, z: number, scale: number) => {
      this.dummy.position.set(x, 0.022, z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.collarMesh.setMatrixAt(hi, this.dummy.matrix);

      this.dummy.position.set(x, 0.025, z);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.ledTileMesh.setMatrixAt(hi, this.dummy.matrix);
      this.ledTileMesh.setColorAt(hi, this.tempColor.set('#182a3c'));
      hi++;
    };

    for (const e of this.gridEmitters) placeHW(e.x, e.z, 0.85);
    for (const sx of this.shooterXs) placeHW(sx, this.shooterZ, 1.35);
    for (const ax of [-10.8, -5.4, 0, 5.4, 10.8]) placeHW(ax, -2.3, 1.55);
    for (const cx of [-6.8, 0, 6.8]) placeHW(cx, -0.35, 1.5);

    this.collarMesh.instanceMatrix.needsUpdate = true;
    this.ledTileMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.collarMesh);
    this.group.add(this.ledTileMesh);
  }

  private buildLinearLedTroughs(): void {
    // Continuous segmented glowing RGB floor LED troughs matching 4dCy1saJkaY (t=560, t=660, t=745)
    const segsPerRow = 40;
    const rowWidth = 27.0;
    const segLen = rowWidth / segsPerRow;

    const addHorizontalRow = (
      z: number,
      rowRef: TroughSegment['rowRef'],
      rowIdx: number,
      xMin = -13.5,
      xMax = 13.5,
      count = segsPerRow
    ) => {
      const len = (xMax - xMin) / count;
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count;
        this.troughSegments.push({
          x: THREE.MathUtils.lerp(xMin, xMax, f),
          z,
          len: len * 0.96,
          rotY: 0,
          rowRef,
          rowIdx,
          colFrac: f,
        });
      }
    };

    // 5 longitudinal jet row LED troughs
    addHorizontalRow(-4.65, 'curtain', 0);
    MATRIX_ROWS_Z.forEach((z, idx) => addHorizontalRow(z, 'matrix', idx));
    // Twin wing front trough segments
    addHorizontalRow(2.55, 'wing', 0, -13.3, -5.1, 14);
    addHorizontalRow(2.55, 'wing', 0, 5.1, 13.3, 14);
    // Outer rectangular glowing perimeter frame (front z = +3.55, left/right x = ±13.5)
    addHorizontalRow(3.55, 'perimeter', 0);
    for (const sx of [-13.5, 13.5]) {
      const sideSegs = 12;
      const sideLen = 8.2 / sideSegs;
      for (let i = 0; i < sideSegs; i++) {
        const f = (i + 0.5) / sideSegs;
        this.troughSegments.push({
          x: sx,
          z: THREE.MathUtils.lerp(-4.65, 3.55, f),
          len: sideLen * 0.96,
          rotY: Math.PI / 2,
          rowRef: 'perimeter',
          rowIdx: 1,
          colFrac: sx < 0 ? 0.05 : 0.95,
        });
      }
    }

    const barGeo = new THREE.PlaneGeometry(1.0, 0.075);
    barGeo.rotateX(-Math.PI / 2);
    const barMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.troughMesh = new THREE.InstancedMesh(barGeo, barMat, this.troughSegments.length);
    for (let i = 0; i < this.troughSegments.length; i++) {
      const s = this.troughSegments[i];
      this.dummy.position.set(s.x, 0.021, s.z);
      this.dummy.rotation.set(0, s.rotY, 0);
      this.dummy.scale.set(s.len, 1, 1);
      this.dummy.updateMatrix();
      this.troughMesh.setMatrixAt(i, this.dummy.matrix);
      this.troughMesh.setColorAt(i, this.tempColor.set('#0e2236'));
    }
    this.troughMesh.instanceMatrix.needsUpdate = true;
    if (this.troughMesh.instanceColor) this.troughMesh.instanceColor.needsUpdate = true;
    void segLen;
    this.group.add(this.troughMesh);
  }

  private buildSilverDomeAndWaterFan(): void {
    // Physical central brushed-steel slotted half-dome nozzle (seen in RzxyaZ2vcBA t=35, t=115)
    const domeGroup = new THREE.Group();
    domeGroup.position.set(0, 0.02, -3.7);

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#cfd6de',
      roughness: 0.22,
      metalness: 0.9,
    });
    const darkSlotMat = new THREE.MeshStandardMaterial({
      color: '#1b222a',
      roughness: 0.7,
      metalness: 0.4,
    });

    const domeShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      steelMat
    );
    domeShell.scale.set(1.06, 1.0, 0.88);
    domeGroup.add(domeShell);

    const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 24), steelMat);
    baseCollar.position.y = 0.07;
    domeGroup.add(baseCollar);

    for (let s = 0; s < 5; s++) {
      const y = 0.14 + s * 0.095;
      const w = Math.sqrt(Math.max(0.05, 0.56 * 0.56 - (y - 0.05) * (y - 0.05))) * 1.48;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, 0.14), darkSlotMat);
      slot.position.set(0, y, 0.44 - s * 0.05);
      domeGroup.add(slot);
    }
    this.group.add(domeGroup);

    // Silky translucent mist-veil 180° semicircular water fan (no harsh zebra spokes!)
    const fanGeo = new THREE.CircleGeometry(11.4, 72, 0, Math.PI);
    this.waterFanMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uDayFactor: { value: 0 },
        uColorA: { value: new THREE.Color('#c8f4ff') },
        uColorB: { value: new THREE.Color('#ff8cd8') },
        uRefractMap: { value: null as THREE.Texture | null },
        uHasRefract: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vLocal;
        varying vec4 vClipPos;
        void main() {
          vLocal = position.xy;
          vClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uDayFactor;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform sampler2D uRefractMap;
        uniform float uHasRefract;
        varying vec2 vLocal;
        varying vec4 vClipPos;

        void main() {
          if (uIntensity <= 0.01) discard;
          float r = length(vLocal) / 11.4;
          if (r > 1.0 || vLocal.y < 0.0) discard;
          float ang = atan(vLocal.y, vLocal.x); // 0..PI

          // Silky high-frequency radial mist filaments (subtle sheen, never zebra-striped)
          float silk1 = 0.84 + 0.16 * sin(ang * 92.0 + sin(r * 12.0 - uTime * 7.5) * 0.65);
          float silk2 = 0.86 + 0.14 * cos(ang * 44.0 - uTime * 1.2 + r * 6.0);
          float veil = 0.88 + 0.12 * sin(r * 24.0 - uTime * 11.0);

          float rimSoft = smoothstep(1.0, 0.56, r);
          float baseCore = smoothstep(0.28, 0.0, r);
          float radialCut = smoothstep(min(1.0, uIntensity * 1.06), max(0.0, uIntensity * 0.62), r);
          float horizEdge = smoothstep(0.0, 0.045, ang) * smoothstep(3.14159, 3.09659, ang);

          vec3 mistWhite = vec3(0.86, 0.93, 0.98);
          vec3 tint = mix(uColorA, uColorB, 0.5 + 0.5 * sin(ang * 1.8 + uTime * 0.35));
          vec3 col = mix(mistWhite, tint, mix(0.42, 0.12, uDayFactor));
          col = mix(col, vec3(0.95, 0.98, 1.0), baseCore * 0.6);

          if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
            vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
            vec2 disp = vec2(cos(ang), sin(ang)) * (silk1 - 0.88) * 0.09;
            vec3 bg = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).rgb;
            col = mix(bg * 0.95 + tint * 0.25, col, 0.56 + baseCore * 0.28);
          }

          float alpha = silk1 * silk2 * veil * rimSoft * radialCut * horizEdge * uIntensity * mix(0.36, 0.44, uDayFactor);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
        }
      `,
    });
    this.waterFanMesh = new THREE.Mesh(fanGeo, this.waterFanMat);
    this.waterFanMesh.position.set(0, 0.05, -3.7);
    this.waterFanMesh.visible = false;
    this.waterFanMesh.renderOrder = 3;
    this.group.add(this.waterFanMesh);
  }

  private buildCalyxCones(): void {
    // 3 Saturated Two-Tone Rotating Calyx Vortex Cones (4dCy1saJkaY t=350):
    // Left: electric-blue / emerald-green split; Center: fiery coral-orange; Right: electric violet-magenta
    const configs: ReadonlyArray<{
      x: number;
      z: number;
      colorA: string;
      colorB: string;
      phase: number;
    }> = [
      { x: -6.8, z: -0.35, colorA: '#1e78ff', colorB: '#00f078', phase: 0.0 },
      { x: 0.0, z: -0.35, colorA: '#ff5a1f', colorB: '#ffb428', phase: 2.1 },
      { x: 6.8, z: -0.35, colorA: '#d828ff', colorB: '#ff2e98', phase: 4.2 },
    ];

    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.34, 0.48),
      new THREE.Vector2(0.78, 1.15),
      new THREE.Vector2(1.45, 2.02),
      new THREE.Vector2(2.22, 2.85),
      new THREE.Vector2(2.85, 3.45),
    ];
    const coneGeo = new THREE.LatheGeometry(pts, 36);

    for (const cfg of configs) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uColorA: { value: new THREE.Color(cfg.colorA) },
          uColorB: { value: new THREE.Color(cfg.colorB) },
          uPhase: { value: cfg.phase },
          uDayFactor: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uIntensity;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uPhase;
          uniform float uDayFactor;
          varying vec2 vUv;

          void main() {
            if (uIntensity <= 0.01) discard;
            // Spiraling twisted vortex water fingers with misty feathered outer edge
            float twist = vUv.x * 26.0 - vUv.y * 5.6 - uTime * 3.6 + uPhase;
            float strand = pow(0.5 + 0.5 * sin(twist), 1.4);
            float fine = 0.72 + 0.28 * sin(vUv.x * 64.0 + vUv.y * 12.0 - uTime * 8.5);
            float rimFade = smoothstep(1.0, 0.58, vUv.y) * smoothstep(0.0, 0.06, vUv.y);
            float growMask = smoothstep(min(1.0, uIntensity * 1.12), max(0.0, uIntensity * 0.55), vUv.y);

            // Two-tone neon split around the cone circumference (e.g. blue <-> emerald left calyx)
            float splitMix = smoothstep(0.32, 0.68, 0.5 + 0.5 * sin(vUv.x * 6.28318));
            vec3 neonCol = mix(uColorA, uColorB, splitMix);

            vec3 white = vec3(0.92, 0.96, 1.0);
            float ledZone = smoothstep(0.96, 0.12, vUv.y) * (1.0 - uDayFactor * 0.52);
            vec3 col = mix(white, neonCol, ledZone) * (0.76 + 0.24 * strand);
            col = min(col, vec3(0.88)); // prevent bloom blowout to white

            float alpha = (0.34 + 0.66 * strand) * fine * rimFade * growMask * uIntensity * 0.78;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
          }
        `,
      });

      const mesh = new THREE.Mesh(coneGeo, mat);
      mesh.position.set(cfg.x, 0.03, cfg.z);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);

      this.calyxCones.push({
        x: cfg.x,
        z: cfg.z,
        colorA: new THREE.Color(cfg.colorA),
        colorB: new THREE.Color(cfg.colorB),
        mesh,
        mat,
        phase: cfg.phase,
      });
    }
  }

  private buildAirSpires(): void {
    // 5 Thick Frothy Aerated Air-Burst Spires (4dCy1saJkaY t=745, RzxyaZ2vcBA t=320)
    const spireXs = [-10.8, -5.4, 0, 5.4, 10.8];
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.34, 0.0),
      new THREE.Vector2(0.27, 0.28),
      new THREE.Vector2(0.24, 0.68),
      new THREE.Vector2(0.28, 0.86),
      new THREE.Vector2(0.16, 0.96),
      new THREE.Vector2(0.0, 1.0),
    ];
    const geo = new THREE.LatheGeometry(pts, 18);

    for (let i = 0; i < spireXs.length; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uAlpha: { value: 0 },
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#8a3dff') },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 1.43 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uAlpha;
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uDayFactor;
          uniform float uPhase;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            if (uAlpha <= 0.01) discard;
            float core = pow(max(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0001), 0.78);
            float streak = 0.72 + 0.28 * sin(vUv.x * 34.0 + uPhase + sin(vUv.y * 16.0 - uTime * 20.0));
            float led = smoothstep(0.84, 0.08, vUv.y) * (1.0 - uDayFactor * 0.62);
            vec3 froth = vec3(0.9, 0.94, 1.0);
            vec3 col = mix(froth, mix(uColor, froth, 0.16), led) * streak;
            col = min(col, vec3(0.88));
            float bottomFade = smoothstep(0.0, 0.04, vUv.y);
            float topFade = smoothstep(1.0, 0.8, vUv.y);
            gl_FragColor = vec4(col, clamp(core * streak * bottomFade * topFade * uAlpha, 0.0, 0.9));
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spireXs[i], 0.02, -2.3);
      mesh.visible = false;
      this.group.add(mesh);

      this.airSpires.push({
        x: spireXs[i],
        z: -2.3,
        active: false,
        delay: 0,
        age: 0,
        height: 0,
        velY: 0,
        maxHeight: 11.8,
        color: new THREE.Color('#8a3dff'),
        mesh,
        mat,
      });
    }
  }

  private buildHighShooters(): void {
    // 7 Feathery Aerated Tall High Shooters (9.8–11.2m so crests stay gracefully inside camera frame, 4dCy1saJkaY t=460)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.14, 0.25),
      new THREE.Vector2(0.16, 0.65),
      new THREE.Vector2(0.26, 0.88),
      new THREE.Vector2(0.12, 0.98),
      new THREE.Vector2(0.0, 1.0),
    ];
    const geo = new THREE.LatheGeometry(pts, 14);

    for (let i = 0; i < this.shooterXs.length; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uColor: { value: new THREE.Color('#8a3dff') },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 0.92 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uIntensity;
          uniform vec3 uColor;
          uniform float uDayFactor;
          uniform float uPhase;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            if (uIntensity <= 0.01) discard;
            float rim = pow(max(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0001), 0.72);
            // Lacy turbulent mist breakup so shooters read as aerated water, not white laser rods
            float lacy = 0.62 + 0.38 * sin(vUv.y * 34.0 - uTime * 22.0 + uPhase + sin(vUv.x * 18.0));
            float topFade = smoothstep(1.0, 0.74, vUv.y);
            float baseFade = smoothstep(0.0, 0.04, vUv.y);
            float led = smoothstep(0.92, 0.1, vUv.y) * (1.0 - uDayFactor * 0.58);
            vec3 col = mix(vec3(0.9, 0.95, 1.0), uColor, led) * (0.78 + 0.24 * lacy);
            col = min(col, vec3(0.88)); // saturated neon, zero blowout
            float alpha = rim * lacy * topFade * baseFade * uIntensity * 0.86;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(this.shooterXs[i], 0.02, this.shooterZ);
      mesh.visible = false;
      this.group.add(mesh);
      this.shooterMeshes.push(mesh);
      this.shooterMats.push(mat);
    }
  }

  private buildFogAndCenterPlume(): void {
    // Low-lying glowing plaza fog blanket (4dCy1saJkaY t=350, Y2dOh1hac-A t=75/165)
    const fogGeo = new THREE.PlaneGeometry(31.0, 12.0, 1, 1);
    fogGeo.rotateX(-Math.PI / 2);
    this.fogMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColorA: { value: new THREE.Color('#ff2ec4') },
        uColorB: { value: new THREE.Color('#00d4ff') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;

        void main() {
          if (uIntensity <= 0.01) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float edge = smoothstep(1.0, 0.32, max(abs(p.x), abs(p.y)));
          float swirl = 0.5 + 0.5 * sin(vUv.x * 11.0 + uTime * 0.7) * cos(vUv.y * 8.0 - uTime * 0.55);
          float billow = 0.55 + 0.45 * sin(vUv.x * 23.0 - uTime * 0.9 + sin(vUv.y * 12.0));
          vec3 col = mix(uColorA, uColorB, swirl);
          float alpha = edge * billow * uIntensity * 0.28;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.38));
        }
      `,
    });
    this.fogMesh = new THREE.Mesh(fogGeo, this.fogMat);
    this.fogMesh.position.set(0, 0.36, -0.5);
    this.fogMesh.visible = false;
    this.fogMesh.renderOrder = 4;
    this.group.add(this.fogMesh);

    // Central sapphire bubbling foaming cascade plume beside the silver dome (t=240)
    const plumePts: THREE.Vector2[] = [
      new THREE.Vector2(0.45, 0.0),
      new THREE.Vector2(0.38, 0.25),
      new THREE.Vector2(0.44, 0.65),
      new THREE.Vector2(0.55, 0.88),
      new THREE.Vector2(0.32, 0.97),
      new THREE.Vector2(0.0, 1.0),
    ];
    const plumeGeo = new THREE.LatheGeometry(plumePts, 18);
    this.centerPlumeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color('#2d9cff') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
          if (uIntensity <= 0.01) discard;
          float froth = 0.68 + 0.32 * sin(vUv.x * 26.0 + vUv.y * 22.0 - uTime * 18.0);
          vec3 col = mix(uColor, vec3(0.9, 0.97, 1.0), smoothstep(0.42, 0.95, vUv.y));
          float alpha = froth * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.82, vUv.y) * uIntensity * 0.82;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.centerPlumeMesh = new THREE.Mesh(plumeGeo, this.centerPlumeMat);
    this.centerPlumeMesh.position.set(-1.35, 0.02, -2.9);
    this.centerPlumeMesh.visible = false;
    this.group.add(this.centerPlumeMesh);
  }

  private buildParticleSystem(): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(this.pAngle, 1));

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pLife[i] = 1;
      this.pPos[i * 3 + 1] = -50;
    }

    const tex = createWaterDropletTexture();
    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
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
          gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / max(1.0, -mv.z)), 1.0, 42.0);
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
    opacity = 0.72,
    drag = 0.4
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

  // --- Shared Control API ---
  setDayFactor(df: number): void {
    this.dayFactor = df;
    const blend = df > 0.55 ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.particleMat.blending !== blend) {
      this.particleMat.blending = blend;
      this.particleMat.needsUpdate = true;
    }
  }

  setRefractTexture(tex: THREE.Texture): void {
    this.jetMat.uniforms.uRefractMap.value = tex;
    this.jetMat.uniforms.uHasRefract.value = 1.0;
    this.waterFanMat.uniforms.uRefractMap.value = tex;
    this.waterFanMat.uniforms.uHasRefract.value = 1.0;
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

  setWiggleMode(mode: WiggleMode): void {
    this.wiggleMode = mode;
  }

  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.6);
  }

  setStrobe(enabled: boolean): void {
    this.strobeEnabled = enabled;
  }

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    const prev = this.targetPressure[idx];
    const clamped = THREE.MathUtils.clamp(pressure, 0, 1);
    this.targetPressure[idx] = clamped;
    if (bank === 'punch' && clamped > 0.25 && prev <= 0.25) {
      this.firePunch(this.punchPattern, clamped);
    }
  }

  pulseBank(bank: BankId, strength = 1.0): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.bankPulseBoost[idx] = Math.max(this.bankPulseBoost[idx], Math.min(1.0, strength));
    if (bank === 'punch') {
      this.firePunch(this.punchPattern, strength);
    }
  }

  firePunch(pattern: PunchPattern = this.punchPattern, strength = 1.0): void {
    const pal = COLOR_PALETTES[this.paletteId];
    let indices: number[] = [0, 1, 2, 3, 4];
    let delays: number[] = [0, 0, 0, 0, 0];

    if (pattern === 'center-pair') {
      indices = [1, 2, 3];
      delays = [0.04, 0, 0.04];
    } else if (pattern === 'sweep-lr') {
      delays = [0, 0.09, 0.18, 0.27, 0.36];
    } else if (pattern === 'alternate') {
      indices = this.punchStepCursor % 2 === 0 ? [0, 2, 4] : [1, 3];
      this.punchStepCursor++;
      delays = indices.map(() => 0);
    } else if (pattern === 'step') {
      indices = [this.punchStepCursor % 5];
      this.punchStepCursor++;
      delays = [0];
    }

    for (let k = 0; k < indices.length; k++) {
      const idx = indices[k];
      const sp = this.airSpires[idx];
      if (!sp) continue;
      sp.active = true;
      sp.delay = delays[k];
      sp.age = 0;
      sp.height = 0.2;
      sp.velY = (18.5 + strength * 4.8) * Math.min(1.18, this.masterPressure);
      sp.maxHeight = (9.4 + strength * 2.8) * Math.min(1.16, this.masterPressure);
      sp.color.set(pal.colors[idx % 3]);
    }
    this.onPunchShock?.(strength * 0.72);
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 2.6;
    this.firePunch('volley', 1.2);
    this.bankPulseBoost[2] = 1.0; // matrix
    this.bankPulseBoost[5] = 1.0; // high shooters
    this.bankPulseBoost[6] = 1.0; // 180 fan
    this.bankPulseBoost[4] = 1.0; // calyx cones
    this.bankPulseBoost[9] = 1.0; // rear curtain
    this.bankPulseBoost[1] = 1.0; // twin wings
    this.bankPulseBoost[8] = 0.88; // fog
  }

  triggerWaterPoint(wx: number, wz: number): BankId {
    this.waterSurface.addRipple(wx, wz, 1.25);
    let hitAny = false;
    for (const e of this.gridEmitters) {
      if (Math.hypot(e.x - wx, e.z - wz) < 3.4) {
        e.burstTimer = 1.1;
        hitAny = true;
      }
    }
    if (Math.hypot(wx, wz + 3.7) < 3.2) {
      this.bankPulseBoost[6] = 0.95; // 180° water fan
      return 'screen';
    }
    return hitAny ? 'matrix' : 'fan';
  }

  applyFormation(formation: FormationId): void {
    if (formation === 'stop') {
      this.targetPressure.fill(0);
      return;
    }
    if (formation === 'finale') {
      this.targetPressure = [0.95, 0.95, 1.0, 0.0, 0.9, 1.0, 0.92, 0.0, 0.82, 0.95];
      this.fanStyle = 'peacock';
      this.chaseMode = 'alternate';
      this.circleMode = 'crown';
      this.wiggleMode = 'wave';
      this.triggerClimaxSurge();
    } else if (formation === 'side-arch') {
      this.targetPressure = [0.0, 0.95, 0.25, 0.0, 0.0, 0.0, 1.0, 0.0, 0.68, 0.35];
      this.fanStyle = 'peacock';
      this.wiggleMode = 'mirror';
    } else if (formation === 'fan-punch') {
      this.targetPressure = [0.0, 0.55, 0.35, 0.0, 1.0, 0.0, 0.0, 0.0, 0.65, 0.85];
      this.circleMode = 'spin';
      this.wiggleMode = 'wave';
    } else if (formation === 'whip-cross') {
      this.targetPressure = [0.0, 0.0, 0.88, 0.0, 0.0, 1.0, 0.0, 0.0, 0.35, 0.92];
      this.chaseMode = 'all';
      this.circleMode = 'crown';
    } else if (formation === 'aquatree') {
      this.targetPressure = [0.0, 0.38, 0.48, 0.0, 0.0, 0.0, 0.0, 0.0, 0.38, 0.4];
      this.chaseMode = 'wave';
      this.circleMode = 'spin';
      this.fanStyle = 'dual';
    }
  }

  getAllCurrentPressures(): number[] {
    return [...this.currentPressure];
  }

  getTotalFlow(): number {
    let sum = 0;
    for (let i = 0; i < BANK_COUNT; i++) sum += this.currentPressure[i];
    return Math.min(1, sum / 5.0);
  }

  resetAll(): void {
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.shooterLevels.fill(0);
    for (const sp of this.airSpires) {
      sp.active = false;
      sp.mesh.visible = false;
    }
    for (const e of this.gridEmitters) {
      e.level = 0;
      e.burstTimer = 0;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pPos[i * 3 + 1] = -50;
    }
  }

  private getColorBlock(frac: number, time: number, out: THREE.Color): THREE.Color {
    // Vivid color-blocked rainbow bands matching 4dCy1saJkaY t=125 & t=240
    const zone = Math.floor(((frac * 4.99 + time * 0.08) % 1 + 1) % 1 * 5);
    const blocks = ['#00d4ff', '#ff2ec4', '#ff2e4c', '#8a3dff', '#00e890'];
    out.set(blocks[zone % blocks.length]);
    return out;
  }

  private getMatrixChaseMult(e: GridEmitter, time: number): number {
    const s = this.chaseSpeed;
    const f = e.col / Math.max(1, e.totalCols - 1);
    if (this.chaseMode === 'all') return 0.92 + 0.08 * Math.sin(time * 2.5 * s);
    if (this.chaseMode === 'ltr') {
      const w = (time * 0.72 * s) % 1;
      const d = Math.min(Math.abs(f - w), 1 - Math.abs(f - w));
      return Math.max(0.18, Math.exp(-d * d * 28));
    }
    if (this.chaseMode === 'rtl') {
      const w = 1 - ((time * 0.72 * s) % 1);
      const d = Math.min(Math.abs(f - w), 1 - Math.abs(f - w));
      return Math.max(0.18, Math.exp(-d * d * 28));
    }
    if (this.chaseMode === 'center-out') {
      const c = Math.abs(f - 0.5) * 2;
      return 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.8 * s - c * 4.5), 1.4);
    }
    if (this.chaseMode === 'alternate') {
      const step = Math.floor(time * 1.4 * s);
      const checker = (Math.floor(e.col / 2) + e.row + step) % 2 === 0;
      return checker ? 0.98 : 0.44;
    }
    return 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(f * Math.PI * 3.0 - time * 3.4 * s + e.row * 0.75));
  }

  private getCurtainMult(e: GridEmitter, time: number): number {
    const s = this.chaseSpeed;
    const f = e.col / Math.max(1, e.totalCols - 1);
    if (this.circleMode === 'crown') return 0.72 + 0.28 * Math.sin(f * Math.PI);
    if (this.circleMode === 'spin') return 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(f * 10 - time * 4.2 * s));
    if (this.circleMode === 'spiral') return 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(f * 16 + time * 6.5 * s));
    const c = Math.abs(f - 0.5) * 2;
    return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(c * 4.2 - time * 3.6 * s));
  }

  private getWingMult(e: GridEmitter, time: number): number {
    const s = this.chaseSpeed;
    const alt = Math.floor(time * 1.1 * s) % 2 === 0 ? -1 : 1;
    if (this.fanStyle === 'sheet') return e.side === alt ? 1.0 : 0.22;
    if (this.fanStyle === 'peacock') {
      const f = e.col / Math.max(1, e.totalCols - 1);
      return 0.52 + 0.48 * (0.5 + 0.5 * Math.sin(f * Math.PI * 4 - time * 4.2 * s));
    }
    return 0.88 + 0.12 * Math.sin(time * 2.8 * s + e.col * 0.4);
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const pal = COLOR_PALETTES[this.paletteId];
    const strobeGain = this.strobeEnabled ? (Math.sin(time * 28) > 0 ? 1.12 : 0.42) : 1.0;
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    for (let i = 0; i < BANK_COUNT; i++) {
      const desired = Math.max(
        this.targetPressure[i],
        this.bankPulseBoost[i],
        this.climaxTimer > 0 && i !== 3 && i !== 7 ? 0.92 : 0
      );
      const rate = desired > this.currentPressure[i] ? 7.5 : 3.2;
      this.currentPressure[i] = THREE.MathUtils.lerp(
        this.currentPressure[i],
        desired,
        1 - Math.exp(-safeDt * rate)
      );
      this.bankPulseBoost[i] = Math.max(0, this.bankPulseBoost[i] - safeDt * 1.85);
    }

    if (this.targetPressure[0] > 0.35) {
      this.punchHoldCooldown -= safeDt;
      if (this.punchHoldCooldown <= 0) {
        this.firePunch(this.punchPattern, this.targetPressure[0]);
        this.punchHoldCooldown = 1.25;
      }
    } else {
      this.punchHoldCooldown = 0;
    }

    this.jetMat.uniforms.uTime.value = time;
    this.jetMat.uniforms.uDayFactor.value = this.dayFactor;

    const useColorBlocks =
      this.fanStyle === 'peacock' ||
      this.chaseMode === 'alternate' ||
      this.paletteId === 'prism' ||
      this.paletteId === 'waterlight';
    const useCrimsonDiamond = this.paletteId === 'christmas' && this.chaseMode === 'center-out';

    // --- 1. Update 256 Dense Liquid-Curtain Jets + Flush RGB Pixel Dots ---
    for (let i = 0; i < this.gridEmitters.length; i++) {
      const e = this.gridEmitters[i];
      if (e.burstTimer > 0) e.burstTimer = Math.max(0, e.burstTimer - safeDt);

      const bankP = this.currentPressure[e.bankIdx] * this.masterPressure;
      let mult = 0;
      let maxH = 4.2;
      let radius = 1.0;

      if (e.bankIdx === 2) {
        mult = this.getMatrixChaseMult(e, time);
        maxH = 2.8 + e.row * 0.45;
        radius = 1.15;
      } else if (e.bankIdx === 9) {
        mult = this.getCurtainMult(e, time);
        maxH = 4.8;
        radius = 1.2;
      } else {
        mult = this.getWingMult(e, time);
        maxH = 3.2 + (e.row === 0 ? 0.55 : 0);
        radius = 1.18;
      }

      const target = Math.max(bankP * mult, e.burstTimer > 0 ? 0.9 : 0);
      e.level = THREE.MathUtils.lerp(e.level, target, 1 - Math.exp(-safeDt * 5.2));

      const f = e.col / Math.max(1, e.totalCols - 1);
      if (useCrimsonDiamond) {
        // Signature 4dCy1saJkaY t=660: crimson perimeter + diamond-white center
        const distCenter = Math.abs(f - 0.5) * 2;
        if (distCenter < 0.28) e.color.set('#d8efff');
        else e.color.set('#ff1f40');
      } else if (useColorBlocks || e.bankIdx === 1) {
        this.getColorBlock(f, time, e.color);
      } else {
        e.color.set(pal.colors[(Math.floor(e.col / 4) + e.row) % 3]);
      }

      const active = e.level > 0.03;
      if (active) {
        const h = Math.max(0.22, e.level * maxH);
        this.dummy.position.set(e.x, 0.02, e.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(radius * (0.85 + e.level * 0.35), h, radius * (0.85 + e.level * 0.35));
        this.dummy.updateMatrix();
        this.jetInstMesh.setMatrixAt(i, this.dummy.matrix);

        this.tempColor.copy(e.color).multiplyScalar(Math.min(1.05, (0.72 + e.level * 0.32) * strobeGain));
        this.jetInstMesh.setColorAt(i, this.tempColor);

        if (Math.random() < e.level * 0.07) {
          this.spawnParticle(
            e.x,
            h * 0.92,
            e.z,
            (Math.random() - 0.5) * 0.55,
            0.4 + Math.random() * 0.7,
            (Math.random() - 0.5) * 0.55,
            0.2,
            0.55 + Math.random() * 0.28,
            this.tempColor,
            0.58
          );
        }

        this.tempColor2.copy(e.color).multiplyScalar(Math.min(1.35, 0.85 + e.level * 0.55));
        this.ledTileMesh.setColorAt(i, this.tempColor2);
      } else {
        this.dummy.position.set(e.x, -5, e.z);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.jetInstMesh.setMatrixAt(i, this.dummy.matrix);
        this.ledTileMesh.setColorAt(i, this.tempColor.set(this.dayFactor > 0.5 ? '#556878' : '#142434'));
      }
    }
    this.jetInstMesh.instanceMatrix.needsUpdate = true;
    if (this.jetInstMesh.instanceColor) this.jetInstMesh.instanceColor.needsUpdate = true;

    // --- 2. Update Continuous Linear Floor LED Trough Strips ---
    const matrixP = this.currentPressure[2] * this.masterPressure;
    const curtainP = this.currentPressure[9] * this.masterPressure;
    const wingP = this.currentPressure[1] * this.masterPressure;
    const perimGlow = Math.max(matrixP, curtainP, wingP, this.currentPressure[5] * 0.85);

    for (let i = 0; i < this.troughSegments.length; i++) {
      const s = this.troughSegments[i];
      let g = 0;
      if (s.rowRef === 'curtain') g = curtainP;
      else if (s.rowRef === 'matrix') g = matrixP;
      else if (s.rowRef === 'wing') g = wingP;
      else g = perimGlow;

      if (g > 0.04) {
        if (useCrimsonDiamond) {
          const distCenter = Math.abs(s.colFrac - 0.5) * 2;
          this.tempColor.set(distCenter < 0.28 ? '#d8efff' : '#ff1f40');
        } else if (useColorBlocks || s.rowRef === 'wing') {
          this.getColorBlock(s.colFrac, time, this.tempColor);
        } else {
          this.tempColor.set(pal.colors[Math.floor(s.colFrac * 3) % 3]);
        }
        this.tempColor.multiplyScalar(Math.min(1.15, (0.52 + g * 0.65) * (1 - this.dayFactor * 0.72)));
      } else {
        this.tempColor.set(this.dayFactor > 0.5 ? '#3e4e5c' : '#0b1826');
      }
      this.troughMesh.setColorAt(i, this.tempColor);
    }
    if (this.troughMesh.instanceColor) this.troughMesh.instanceColor.needsUpdate = true;

    // --- 3. Update 7 Feathery Aerated High Shooters (bank 5 = geyser) ---
    const shooterP = this.currentPressure[5] * this.masterPressure;
    let hwCursor = this.gridEmitters.length;
    for (let i = 0; i < this.shooterXs.length; i++) {
      const f = i / 6;
      const mult =
        this.chaseMode === 'ltr'
          ? Math.max(0.2, Math.exp(-Math.pow((f - ((time * 0.7 * this.chaseSpeed) % 1)) * 4.5, 2)))
          : this.chaseMode === 'rtl'
          ? Math.max(0.2, Math.exp(-Math.pow((f - (1 - ((time * 0.7 * this.chaseSpeed) % 1))) * 4.5, 2)))
          : 0.88 + 0.12 * Math.sin(time * 2.6 + i * 0.9);
      const target = shooterP * mult;
      this.shooterLevels[i] = THREE.MathUtils.lerp(this.shooterLevels[i], target, 1 - Math.exp(-safeDt * 5.0));
      const p = this.shooterLevels[i];
      const mesh = this.shooterMeshes[i];
      const mat = this.shooterMats[i];
      const col = this.tempColor.set(pal.colors[i % 3]);
      if (this.paletteId === 'christmas' && i % 2 === 0) col.set('#ff4588');

      if (p > 0.03) {
        const h = Math.max(0.4, p * (9.8 + (i % 2 === 1 ? 1.3 : 0.4)));
        mesh.visible = true;
        mesh.scale.set(0.95 + p * 0.25, h, 0.95 + p * 0.25);
        mat.uniforms.uTime.value = time;
        mat.uniforms.uIntensity.value = Math.min(1, p * strobeGain);
        mat.uniforms.uDayFactor.value = this.dayFactor;
        (mat.uniforms.uColor.value as THREE.Color).copy(col);
        this.ledTileMesh.setColorAt(hwCursor++, col.clone().multiplyScalar(1.2));

        // Heavy lacy mist fallout plume matching 4dCy1saJkaY t=460 & t=745
        if (Math.random() < 0.75) {
          this.spawnParticle(
            this.shooterXs[i] + (Math.random() - 0.5) * 0.25,
            h * (0.72 + Math.random() * 0.28),
            this.shooterZ + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 1.1,
            0.8 + Math.random() * 1.2,
            (Math.random() - 0.5) * 1.1,
            0.34,
            0.9,
            this.tempColor2.set('#edf4ff').lerp(col, 0.5),
            0.62
          );
        }
      } else {
        mesh.visible = false;
        this.ledTileMesh.setColorAt(hwCursor++, this.tempColor.set(this.dayFactor > 0.5 ? '#556878' : '#142434'));
      }
    }

    // --- 4. Update 5 Frothy Air Spires (bank 0 = punch) ---
    for (let i = 0; i < this.airSpires.length; i++) {
      const sp = this.airSpires[i];
      if (sp.active) {
        if (sp.delay > 0) {
          sp.delay -= safeDt;
        } else {
          sp.age += safeDt;
          sp.velY += GRAVITY * 1.1 * safeDt;
          sp.height += sp.velY * safeDt;
          if (sp.height <= 0.15 && sp.age > 0.25) {
            sp.active = false;
            sp.mesh.visible = false;
            this.waterSurface.addRipple(sp.x, sp.z, 1.3);
          } else {
            sp.mesh.visible = true;
            const hClamped = Math.max(0.25, Math.min(sp.maxHeight, sp.height));
            const wp = 0.92 + Math.max(0, sp.velY / 28) * 0.35;
            sp.mesh.scale.set(wp, hClamped, wp);
            sp.mat.uniforms.uTime.value = time;
            sp.mat.uniforms.uDayFactor.value = this.dayFactor;
            (sp.mat.uniforms.uColor.value as THREE.Color).copy(sp.color);
            sp.mat.uniforms.uAlpha.value = sp.velY > 0 ? 0.9 : Math.max(0, 0.9 - (-sp.velY / 16) * 0.68);
            if (Math.random() < 0.78) {
              this.spawnParticle(
                sp.x + (Math.random() - 0.5) * 0.35,
                hClamped * (0.68 + Math.random() * 0.3),
                sp.z + (Math.random() - 0.5) * 0.35,
                (Math.random() - 0.5) * 1.25,
                sp.velY * 0.25 + 0.6,
                (Math.random() - 0.5) * 1.25,
                0.4,
                0.9,
                this.tempColor2.set('#eff4ff').lerp(sp.color, 0.48),
                0.65
              );
            }
          }
        }
        this.ledTileMesh.setColorAt(hwCursor++, sp.color.clone().multiplyScalar(1.25));
      } else {
        this.ledTileMesh.setColorAt(hwCursor++, this.tempColor.set(this.dayFactor > 0.5 ? '#556878' : '#142434'));
      }
    }

    // --- 5. Update 3 Saturated Two-Tone Calyx Vortex Cones (bank 4 = ring) ---
    const calyxP = this.currentPressure[4] * this.masterPressure;
    for (let i = 0; i < this.calyxCones.length; i++) {
      const c = this.calyxCones[i];
      if (calyxP > 0.03) {
        c.mesh.visible = true;
        c.mesh.rotation.y += safeDt * (1.7 + calyxP * 1.3) * (i === 1 ? -1 : 1);
        const sScale = 0.68 + calyxP * 0.36;
        c.mesh.scale.set(sScale, 0.48 + calyxP * 0.58, sScale);
        c.mat.uniforms.uTime.value = time;
        c.mat.uniforms.uIntensity.value = Math.min(1, calyxP * strobeGain);
        c.mat.uniforms.uDayFactor.value = this.dayFactor;
        (c.mat.uniforms.uColorA.value as THREE.Color).copy(c.colorA);
        (c.mat.uniforms.uColorB.value as THREE.Color).copy(c.colorB);
        this.ledTileMesh.setColorAt(hwCursor++, c.colorA.clone().multiplyScalar(1.2));

        if (Math.random() < 0.48) {
          const ang = Math.random() * Math.PI * 2;
          const r = 2.4 * sScale;
          const dropCol = Math.sin(ang) > 0 ? c.colorA : c.colorB;
          this.spawnParticle(
            c.x + Math.cos(ang) * r,
            3.1 * (0.48 + calyxP * 0.58),
            c.z + Math.sin(ang) * r,
            Math.cos(ang) * 1.15,
            0.7 + Math.random() * 0.65,
            Math.sin(ang) * 1.15,
            0.22,
            0.65,
            dropCol,
            0.62
          );
        }
      } else {
        c.mesh.visible = false;
        this.ledTileMesh.setColorAt(hwCursor++, this.tempColor.set(this.dayFactor > 0.5 ? '#556878' : '#142434'));
      }
    }
    if (this.ledTileMesh.instanceColor) this.ledTileMesh.instanceColor.needsUpdate = true;

    // --- 6. Update Silky 180° Silver Dome Water Fan (bank 6 = screen) ---
    const fanP = this.currentPressure[6] * this.masterPressure;
    if (fanP > 0.03) {
      this.waterFanMesh.visible = true;
      const sc = 0.58 + fanP * 0.42;
      this.waterFanMesh.scale.set(sc, sc, 1);
      this.waterFanMat.uniforms.uTime.value = time;
      this.waterFanMat.uniforms.uIntensity.value = Math.min(1, fanP * strobeGain);
      this.waterFanMat.uniforms.uDayFactor.value = this.dayFactor;
      (this.waterFanMat.uniforms.uColorA.value as THREE.Color).set(pal.colors[0]);
      (this.waterFanMat.uniforms.uColorB.value as THREE.Color).set(pal.colors[2]);

      if (Math.random() < 0.55) {
        const ang = Math.random() * Math.PI;
        const r = (9.4 + Math.random() * 1.6) * sc;
        this.spawnParticle(
          Math.cos(ang) * r,
          0.1 + Math.sin(ang) * r,
          -3.7 + (Math.random() - 0.5) * 0.4,
          Math.cos(ang) * 0.8,
          Math.sin(ang) * 0.55,
          (Math.random() - 0.5) * 0.5,
          0.3,
          0.85,
          this.tempColor.set('#e8f4ff'),
          0.38
        );
      }
    } else {
      this.waterFanMesh.visible = false;
    }

    // --- 7. Update Plaza Fog Blanket & Central Sapphire Foaming Plume (bank 8 = wiggle) ---
    const fogBankP = this.currentPressure[8] * this.masterPressure;
    const showFog = fogBankP > 0.03 && this.wiggleMode !== 'twist';
    const showPlume = fogBankP > 0.03 && this.wiggleMode !== 'mirror';

    if (showFog) {
      this.fogMesh.visible = true;
      this.fogMat.uniforms.uTime.value = time;
      this.fogMat.uniforms.uIntensity.value = Math.min(1, fogBankP * (1 - this.dayFactor * 0.55));
      (this.fogMat.uniforms.uColorA.value as THREE.Color).set(pal.colors[0]);
      (this.fogMat.uniforms.uColorB.value as THREE.Color).set(pal.colors[1]);
    } else {
      this.fogMesh.visible = false;
    }

    if (showPlume) {
      this.centerPlumeMesh.visible = true;
      this.centerPlumeMesh.scale.set(0.95 + fogBankP * 0.35, Math.max(0.5, fogBankP * 4.9), 0.95 + fogBankP * 0.35);
      this.centerPlumeMat.uniforms.uTime.value = time;
      this.centerPlumeMat.uniforms.uIntensity.value = Math.min(1, fogBankP * strobeGain);
    } else {
      this.centerPlumeMesh.visible = false;
    }

    // --- 8. Update Water Surface Pool LED Glows ---
    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankSurfaceColors[i].set(pal.colors[i % 3]);
      this.bankSurfaceIntensity[i] = Math.min(1, this.currentPressure[i] * 0.9);
    }
    this.waterSurface.setBankLights(this.bankSurfaceColors, this.bankSurfaceIntensity);

    // --- 9. Integrate Pooled Particles ---
    const posAttr = this.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
    const alphaAttr = this.particlePoints.geometry.attributes.aAlpha as THREE.BufferAttribute;
    const colAttr = this.particlePoints.geometry.attributes.aColor as THREE.BufferAttribute;
    const sizeAttr = this.particlePoints.geometry.attributes.aSize as THREE.BufferAttribute;
    const angleAttr = this.particlePoints.geometry.attributes.aAngle as THREE.BufferAttribute;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pAge[i] >= this.pLife[i]) continue;
      this.pAge[i] += safeDt;
      const i3 = i * 3;
      if (this.pAge[i] >= this.pLife[i] || this.pPos[i3 + 1] < 0) {
        this.pAlpha[i] = 0;
        this.pPos[i3 + 1] = -50;
        continue;
      }
      const drag = Math.exp(-this.pDrag[i] * safeDt);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 1] += GRAVITY * 0.68 * safeDt;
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
    this.jetInstMesh.geometry.dispose();
    this.jetMat.dispose();
    this.troughMesh.geometry.dispose();
    this.ledTileMesh.geometry.dispose();
    this.collarMesh.geometry.dispose();
    this.waterFanMesh.geometry.dispose();
    this.waterFanMat.dispose();
    this.fogMesh.geometry.dispose();
    this.fogMat.dispose();
    this.centerPlumeMesh.geometry.dispose();
    this.centerPlumeMat.dispose();
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
  }
}
