import * as THREE from 'three';
import {
  ArchMode,
  BANK_ORDER,
  BankId,
  ChaseMode,
  CircleMode,
  COLOR_PALETTES,
  FanStyle,
  FormationId,
  PaletteId,
  PaletteSpec,
  PunchPattern,
  SwingMode,
  VenueId,
  WiggleMode,
} from '../types/fountain';
import { WaterSurface } from '../scene/WaterSurface';
import { createWaterDropletTexture } from '../scene/textures';
import { NeyagawaFountainEngine } from './NeyagawaFountainEngine';
import { OgimachiFountainEngine } from './OgimachiFountainEngine';
import { ShaTinFountainEngine } from './ShaTinFountainEngine';
import { TatTungFountainEngine } from './TatTungFountainEngine';
import { TungChungFountainEngine } from './TungChungFountainEngine';

interface NozzleNode {
  id: number;
  bank: BankId;
  bankIndex: number; // 0..9
  localIndex: number;
  bankCount: number;
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  targetYaw: number;
  targetPitch: number;
  burstTimer: number;
}

interface PunchSlugState {
  active: boolean;
  delay: number;
  age: number;
  height: number;
  velY: number;
  maxHeight: number;
  boilAge: number;
  color: THREE.Color;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  boilMesh: THREE.Mesh;
  boilMat: THREE.ShaderMaterial;
}

interface TrailNode {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

const BANK_COUNT = BANK_ORDER.length; // 10
const MAX_PARTICLES = 22000;
const GRAVITY = -15.2;
const SWING_TRAIL_LEN = 44;
const ARCH_SEGS = 44;
const ARCH_SIDES = 8;
const WIGGLE_SEGS = 54;
const WIGGLE_SIDES = 8;
const WIGGLE_PRIMARY_COUNT = 6;
const WIGGLE_SECONDARY_COUNT = 5;
const WIGGLE_TOTAL = WIGGLE_PRIMARY_COUNT + WIGGLE_SECONDARY_COUNT; // 11 (6 primary + 5 staggered secondary)
const CIRCLE_OUTER_PER_SIDE = 12;
const CIRCLE_INNER_PER_SIDE = 4;
const CIRCLE_PER_SIDE = CIRCLE_OUTER_PER_SIDE + CIRCLE_INNER_PER_SIDE; // 16
const CIRCLE_TOTAL = CIRCLE_PER_SIDE * 2; // 32 (Left + Right flanking rings)
const CIRCLE_CENTERS_X = [-13.2, 13.2] as const;
const CIRCLE_CENTER_Z = -0.35;
const CIRCLE_OUTER_R = 2.55;
const CIRCLE_INNER_R = 1.05;

export class FountainEngine {
  readonly group = new THREE.Group();
  readonly nozzles: NozzleNode[] = [];

  private readonly waterSurface: WaterSurface;
  private readonly onShooterImpact?: (normX: number, colorHex: string, strength: number) => void;
  private readonly onPunchShock?: (strength: number) => void;

  private venue: VenueId = 'canal-city';
  private canalNozzleRest: { pos: THREE.Vector3; yaw: number; pitch: number }[] = [];
  private manifoldPipesGroup = new THREE.Group();
  private shatinEngine!: ShaTinFountainEngine;
  private tungChungEngine!: TungChungFountainEngine;
  private tatTungEngine!: TatTungFountainEngine;
  private neyagawaEngine!: NeyagawaFountainEngine;
  private ogimachiEngine!: OgimachiFountainEngine;

  // Per-bank control & smooth valve physics (10 banks)
  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  // Authentic choreography controls
  private paletteId: PaletteId = 'hakata';
  private fanStyle: FanStyle = 'dual';
  private punchPattern: PunchPattern = 'volley';
  private swingMode: SwingMode = 'whip';
  private archMode: ArchMode = 'bridge';
  private wiggleMode: WiggleMode = 'wave';
  private circleMode: CircleMode = 'crown';
  private manualAim = 0; // -1..+1
  private chaseMode: ChaseMode = 'wave';
  private chaseSpeed = 1.0;
  private strobeEnabled = false;
  private climaxTimer = 0;
  private dayFactor = 0;
  private punchStepCursor = 0;
  private punchHoldCooldown = 0;

  // Hardware InstancedMeshes
  private nozzleBodyMesh!: THREE.InstancedMesh;
  private whiteRingMesh!: THREE.InstancedMesh;
  private ledRingMesh!: THREE.InstancedMesh;
  private swingBarrelMesh!: THREE.InstancedMesh;
  private fanTipMesh!: THREE.InstancedMesh;
  private archBarrelMesh!: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly dirVec = new THREE.Vector3();
  private readonly tempColor = new THREE.Color();
  private readonly tempColor2 = new THREE.Color();

  // 1. Punch Shooters (8 volumetric dome-capped frothy columns + boil rings)
  private punchSlugs: PunchSlugState[] = [];
  private punchNozzles: NozzleNode[] = [];

  // 2. Fan Nozzles (12 flat V-fan water sheet meshes + peacock finger timers)
  private fanSheetMeshes: THREE.Mesh[] = [];
  private fanSheetMats: THREE.ShaderMaterial[] = [];
  private fanNozzles: NozzleNode[] = [];

  // 3. Straight Matrix (36 dynamic vertical liquid columns) & 6. Super Geysers (3 tall liquid columns)
  private columnMeshes: THREE.Mesh[] = [];
  private columnMats: THREE.ShaderMaterial[] = [];
  private columnNozzles: NozzleNode[] = []; // 36 matrix + 3 geyser + 32 twin side circle = 71
  private readonly matrixColsPerRow = 18;
  private matrixNozzleLevels: number[] = new Array(36).fill(0);
  // 18 foreground frothy foaming plumes (1.8m - 4.2m undulating crest line)
  private readonly matrixFrontMaxH = [
    1.8, 2.4, 2.1, 2.9, 3.3, 2.8, 3.7, 3.2, 4.2,
    3.9, 3.1, 3.6, 2.7, 3.3, 2.4, 2.8, 2.1, 1.8,
  ];
  // 18 rear sweeping symmetrical columns (14.8m - 21.8m rising to 4F–5F across center bays)
  private readonly matrixRearMaxH = [
    14.8, 16.2, 17.6, 18.8, 19.8, 20.6, 21.2, 21.6, 21.8,
    21.8, 21.6, 21.2, 20.6, 19.8, 18.8, 17.6, 16.2, 14.8,
  ];

  // 4. Swing Whips (12 dynamic ballistic S-curve trails)
  private swingTrails: TrailNode[][] = [];
  private swingRibbonMeshes: THREE.Mesh[] = [];
  private swingRibbonMats: THREE.ShaderMaterial[] = [];
  private swingNozzles: NozzleNode[] = [];
  private swingSampleAccum = 0;

  // 5. Bouquet Rings (12 outward blooming ribbons)
  private ringMeshes: THREE.Mesh[] = [];
  private ringMats: THREE.ShaderMaterial[] = [];
  private ringNozzles: NozzleNode[] = [];

  // 7. Water Screen Mist Curtain (rear projection water veil)
  private mistCurtainMesh!: THREE.Mesh;
  private mistCurtainMat!: THREE.ShaderMaterial;

  // 8. Side Long Arches (4 outer left/right cannons shooting 35m arches across the canal)
  private archNozzles: NozzleNode[] = [];
  private archMeshes: THREE.Mesh[] = [];
  private archMats: THREE.ShaderMaterial[] = [];
  private archProgress: number[] = [0, 0, 0, 0];

  // 9. Wiggle Fans (11 motorized rapid-oscillating whip nozzles in staggered double concave arc)
  private wiggleHeadMesh!: THREE.InstancedMesh;
  private wiggleNozzles: NozzleNode[] = [];
  private wiggleMeshes: THREE.Mesh[] = [];
  private wiggleMats: THREE.ShaderMaterial[] = [];
  private readonly wiggleCenterline = new Float32Array((WIGGLE_SEGS + 1) * 3);

  // 10. Twin Side Circle Crowns (32 vertical jets across Left & Right flanking rings + twin pool halos)
  private circleNozzleLevels: number[] = new Array(CIRCLE_TOTAL).fill(0);
  private circleHaloMeshes: THREE.Mesh[] = [];
  private circleHaloMat!: THREE.ShaderMaterial;

  // Pooled Spray / Breakup / Peacock Particle System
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
  private pCanRipple = new Uint8Array(MAX_PARTICLES);
  private writeCursor = 0;
  private rippleCooldown = 0;

  // WaterSurface underwater LED pool buffers
  private readonly bankSurfaceColors: THREE.Color[] = Array.from(
    { length: BANK_COUNT },
    () => new THREE.Color('#38d4e8')
  );
  private readonly bankSurfaceIntensity: number[] = new Array(BANK_COUNT).fill(0);

  constructor(
    scene: THREE.Scene,
    waterSurface: WaterSurface,
    onShooterImpact?: (normX: number, colorHex: string, strength: number) => void,
    onPunchShock?: (strength: number) => void
  ) {
    this.waterSurface = waterSurface;
    this.onShooterImpact = onShooterImpact;
    this.onPunchShock = onPunchShock;
    scene.add(this.group);

    this.layoutNozzles();
    this.buildNozzleHardware();
    this.buildPunchShooterMeshes();
    this.buildFanSheetMeshes();
    this.buildColumnMeshes();
    this.buildSwingWhipRibbons();
    this.buildBouquetRingRibbons();
    this.buildWaterScreenCurtain();
    this.buildSideArchMeshes();
    this.buildWiggleFanMeshes();
    this.buildCircleHaloMeshes();
    this.buildParticleSystem();

    this.shatinEngine = new ShaTinFountainEngine(this.waterSurface, this.onPunchShock);
    scene.add(this.shatinEngine.group);
    this.tungChungEngine = new TungChungFountainEngine(this.waterSurface, this.onPunchShock);
    scene.add(this.tungChungEngine.group);
    this.tatTungEngine = new TatTungFountainEngine();
    scene.add(this.tatTungEngine.group);
    this.neyagawaEngine = new NeyagawaFountainEngine(this.onPunchShock);
    scene.add(this.neyagawaEngine.group);
    this.ogimachiEngine = new OgimachiFountainEngine(this.onPunchShock);
    scene.add(this.ogimachiEngine.group);
  }

  private layoutNozzles(): void {
    let id = 0;

    // 1. Strong Punch Shooters (8) — 4 symmetric pairs along the central canal curve
    const punchPairs = [
      { x: -9.2, z: -0.95 },
      { x: -7.6, z: -0.85 },
      { x: -5.4, z: -0.6 },
      { x: -3.6, z: -0.55 },
      { x: 3.6, z: -0.55 },
      { x: 5.4, z: -0.6 },
      { x: 7.6, z: -0.85 },
      { x: 9.2, z: -0.95 },
    ];
    for (let i = 0; i < punchPairs.length; i++) {
      const node: NozzleNode = {
        id: id++,
        bank: 'punch',
        bankIndex: 0,
        localIndex: i,
        bankCount: 8,
        pos: new THREE.Vector3(punchPairs[i].x, -0.18, punchPairs[i].z),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.punchNozzles.push(node);
    }

    // 2. Fan Nozzles (12) — Front Sun Plaza concave curving row cleanly clear of twin side circles
    for (let i = 0; i < 12; i++) {
      const frac = i / 11;
      const x = THREE.MathUtils.lerp(-11.4, 11.4, frac);
      const curveZ = 2.65 + Math.pow((frac - 0.5) * 2, 2) * 0.95;
      const node: NozzleNode = {
        id: id++,
        bank: 'fan',
        bankIndex: 1,
        localIndex: i,
        bankCount: 12,
        pos: new THREE.Vector3(x, -0.02, curveZ),
        yaw: (frac - 0.5) * 0.22,
        pitch: 0.12,
        targetYaw: 0,
        targetPitch: 0.12,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.fanNozzles.push(node);
    }

    // 3. Straight Matrix (36) — Two parallel concave curving rows cleanly between the twin side circles
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < this.matrixColsPerRow; i++) {
        const frac = i / (this.matrixColsPerRow - 1);
        const x =
          row === 0
            ? THREE.MathUtils.lerp(-9.6, 9.6, frac)
            : THREE.MathUtils.lerp(-10.2, 10.2, frac);
        const baseZ = row === 0 ? -0.85 : -3.15;
        const curveAmp = row === 0 ? 0.85 : 1.15;
        const curveZ = baseZ + Math.pow((frac - 0.5) * 2, 2) * curveAmp;
        const node: NozzleNode = {
          id: id++,
          bank: 'matrix',
          bankIndex: 2,
          localIndex: row * this.matrixColsPerRow + i,
          bankCount: this.matrixColsPerRow * 2,
          pos: new THREE.Vector3(x, -0.16, curveZ),
          yaw: 0,
          pitch: 0,
          targetYaw: 0,
          targetPitch: 0,
          burstTimer: 0,
        };
        this.nozzles.push(node);
        this.columnNozzles.push(node);
      }
    }

    // 4. Swing Whips (12) — Concave curving row behind Fan nozzles cleanly between twin side circles
    for (let i = 0; i < 12; i++) {
      const frac = i / 11;
      const x = THREE.MathUtils.lerp(-9.8, 9.8, frac);
      const curveZ = 1.75 + Math.pow((frac - 0.5) * 2, 2) * 0.85;
      const node: NozzleNode = {
        id: id++,
        bank: 'swing',
        bankIndex: 3,
        localIndex: i,
        bankCount: 12,
        pos: new THREE.Vector3(x, -0.02, curveZ),
        yaw: 0,
        pitch: 0.35,
        targetYaw: 0,
        targetPitch: 0.35,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.swingNozzles.push(node);
    }

    // 5. Bouquet Rings (12) — Twin symmetric 6-nozzle circles flanking center
    for (const side of [-1, 1]) {
      const cx = side * 7.4;
      const cz = -3.45;
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const r = 1.9;
        const node: NozzleNode = {
          id: id++,
          bank: 'ring',
          bankIndex: 4,
          localIndex: (side === -1 ? 0 : 6) + k,
          bankCount: 12,
          pos: new THREE.Vector3(cx + Math.cos(ang) * r, -0.17, cz + Math.sin(ang) * r * 0.78),
          yaw: ang,
          pitch: 0.34,
          targetYaw: ang,
          targetPitch: 0.34,
          burstTimer: 0,
        };
        this.nozzles.push(node);
        this.ringNozzles.push(node);
      }
    }

    // 6. Super Geysers (3) — Towering center spire + twin inner flanking spires
    const geyserXs = [-2.6, 0, 2.6];
    for (let i = 0; i < 3; i++) {
      const node: NozzleNode = {
        id: id++,
        bank: 'geyser',
        bankIndex: 5,
        localIndex: i,
        bankCount: 3,
        pos: new THREE.Vector3(geyserXs[i], -0.18, i === 1 ? -3.2 : -3.5),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.columnNozzles.push(node);
    }

    // 7. Water Screen (14) — Rear semicircular manifold beneath Grand Hyatt wall
    for (let i = 0; i < 14; i++) {
      const frac = i / 13;
      const ang = THREE.MathUtils.lerp(-0.4, 0.4, frac);
      const x = Math.sin(ang) * 32;
      const z = -6.8 + (1 - Math.cos(ang)) * 10.5;
      this.nozzles.push({
        id: id++,
        bank: 'screen',
        bankIndex: 6,
        localIndex: i,
        bankCount: 14,
        pos: new THREE.Vector3(x, -0.17, z),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
      });
    }

    // 8. Side Long Arches (4) — Outer left & right heavy monitor cannons shooting 31m across canal
    const archConfigs = [
      { x: -17.6, z: -0.35, dirX: 1, elev: 1.14 },
      { x: -16.4, z: -1.75, dirX: 1, elev: 1.16 },
      { x: 17.6, z: -0.35, dirX: -1, elev: 1.14 },
      { x: 16.4, z: -1.75, dirX: -1, elev: 1.16 },
    ];
    for (let i = 0; i < archConfigs.length; i++) {
      const cfg = archConfigs[i];
      const node: NozzleNode = {
        id: id++,
        bank: 'arch',
        bankIndex: 7,
        localIndex: i,
        bankCount: 4,
        pos: new THREE.Vector3(cfg.x, -0.04, cfg.z),
        yaw: cfg.dirX,
        pitch: cfg.elev,
        targetYaw: cfg.dirX,
        targetPitch: cfg.elev,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.archNozzles.push(node);
    }

    // 9. Wiggle Fans (11) — Staggered double concave arc (6 primary tall + 5 secondary) strictly between twin side circles
    for (let i = 0; i < WIGGLE_PRIMARY_COUNT; i++) {
      const frac = i / (WIGGLE_PRIMARY_COUNT - 1);
      const x = THREE.MathUtils.lerp(-8.75, 8.75, frac);
      const curveZ = 0.85 + Math.pow((frac - 0.5) * 2, 2) * 0.75;
      const node: NozzleNode = {
        id: id++,
        bank: 'wiggle',
        bankIndex: 8,
        localIndex: i,
        bankCount: WIGGLE_TOTAL,
        pos: new THREE.Vector3(x, -0.02, curveZ),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.wiggleNozzles.push(node);
    }
    for (let k = 0; k < WIGGLE_SECONDARY_COUNT; k++) {
      const frac = (k + 0.5) / WIGGLE_SECONDARY_COUNT;
      const x = THREE.MathUtils.lerp(-7.0, 7.0, k / (WIGGLE_SECONDARY_COUNT - 1));
      const curveZ = -0.15 + Math.pow((frac - 0.5) * 2, 2) * 0.65;
      const node: NozzleNode = {
        id: id++,
        bank: 'wiggle',
        bankIndex: 8,
        localIndex: WIGGLE_PRIMARY_COUNT + k,
        bankCount: WIGGLE_TOTAL,
        pos: new THREE.Vector3(x, -0.02, curveZ),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
      };
      this.nozzles.push(node);
      this.wiggleNozzles.push(node);
    }

    // 10. Twin Side Circle Crown Nozzles (32) — Left & Right flanking circles (12 outer + 4 inner per side)
    for (let sideIdx = 0; sideIdx < CIRCLE_CENTERS_X.length; sideIdx++) {
      const cx = CIRCLE_CENTERS_X[sideIdx];
      const baseIdx = sideIdx * CIRCLE_PER_SIDE;

      for (let k = 0; k < CIRCLE_OUTER_PER_SIDE; k++) {
        const ang = (k / CIRCLE_OUTER_PER_SIDE) * Math.PI * 2;
        const node: NozzleNode = {
          id: id++,
          bank: 'circle',
          bankIndex: 9,
          localIndex: baseIdx + k,
          bankCount: CIRCLE_TOTAL,
          pos: new THREE.Vector3(
            cx + Math.cos(ang) * CIRCLE_OUTER_R,
            -0.16,
            CIRCLE_CENTER_Z + Math.sin(ang) * CIRCLE_OUTER_R
          ),
          yaw: ang,
          pitch: 0,
          targetYaw: ang,
          targetPitch: 0,
          burstTimer: 0,
        };
        this.nozzles.push(node);
        this.columnNozzles.push(node);
      }

      for (let k = 0; k < CIRCLE_INNER_PER_SIDE; k++) {
        const ang = (k / CIRCLE_INNER_PER_SIDE) * Math.PI * 2 + Math.PI / 4;
        const node: NozzleNode = {
          id: id++,
          bank: 'circle',
          bankIndex: 9,
          localIndex: baseIdx + CIRCLE_OUTER_PER_SIDE + k,
          bankCount: CIRCLE_TOTAL,
          pos: new THREE.Vector3(
            cx + Math.cos(ang) * CIRCLE_INNER_R,
            -0.16,
            CIRCLE_CENTER_Z + Math.sin(ang) * CIRCLE_INNER_R
          ),
          yaw: ang,
          pitch: 0,
          targetYaw: ang,
          targetPitch: 0,
          burstTimer: 0,
        };
        this.nozzles.push(node);
        this.columnNozzles.push(node);
      }
    }

    // Save Canal City rest transforms so we can toggle cleanly between venues
    this.canalNozzleRest = this.nozzles.map((n) => ({
      pos: n.pos.clone(),
      yaw: n.yaw,
      pitch: n.pitch,
    }));
  }

  private buildNozzleHardware(): void {
    const pipeMat = new THREE.MeshStandardMaterial({
      color: '#2e3846',
      roughness: 0.42,
      metalness: 0.85,
    });

    // Submerged concave curved stainless manifold pipes visible through shallow turquoise canal
    const manifoldArcs: ReadonlyArray<[number, number]> = [
      [2.65, 3.6],
      [0.85, 1.6],
      [-0.85, 0.0],
      [-3.15, -2.0],
    ];
    for (const [zMid, zEdge] of manifoldArcs) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-12.5, -0.38, zEdge),
        new THREE.Vector3(0, -0.38, zMid),
        new THREE.Vector3(12.5, -0.38, zEdge)
      );
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.1, 8, false), pipeMat);
      this.manifoldPipesGroup.add(pipe);
    }
    this.group.add(this.manifoldPipesGroup);

    // Submerged cylindrical housing bodies for all nozzles (recessed beneath the pool floor)
    const bodyGeo = new THREE.CylinderGeometry(0.14, 0.21, 0.42, 12);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#232b36',
      roughness: 0.42,
      metalness: 0.85,
    });
    this.nozzleBodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, this.nozzles.length);
    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.pos.x, n.pos.y - 0.16, n.pos.z);
      this.dummy.rotation.set(0, 0, 0);
      const scale =
        n.bank === 'punch'
          ? 1.85
          : n.bank === 'arch'
          ? 1.75
          : n.bank === 'geyser'
          ? 1.6
          : n.bank === 'matrix' || n.bank === 'circle'
          ? 0.72
          : n.bank === 'fan' || n.bank === 'wiggle'
          ? 0.9
          : 1.0;
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.nozzleBodyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.nozzleBodyMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.nozzleBodyMesh);

    // Sleek submerged circular nozzle collars
    const whiteGeo = new THREE.TorusGeometry(0.22, 0.028, 8, 18);
    whiteGeo.rotateX(Math.PI / 2);
    const whiteMat = new THREE.MeshStandardMaterial({
      color: '#b8cadb',
      emissive: '#5d8ca8',
      emissiveIntensity: 0.14,
      roughness: 0.3,
    });
    this.whiteRingMesh = new THREE.InstancedMesh(whiteGeo, whiteMat, this.nozzles.length);
    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.pos.x, -0.22, n.pos.z);
      this.dummy.rotation.set(0, 0, 0);
      const scale =
        n.bank === 'circle'
          ? 0.95
          : n.bank === 'matrix'
          ? 0.8
          : n.bank === 'punch' || n.bank === 'arch'
          ? 1.25
          : n.bank === 'geyser'
          ? 1.15
          : 0.85;
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.whiteRingMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.whiteRingMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.whiteRingMesh);

    // 144 Submerged glowing circular underwater spotlight discs
    const ledGeo = new THREE.RingGeometry(0.05, 0.21, 18);
    ledGeo.rotateX(-Math.PI / 2);
    const ledMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.86,
    });
    this.ledRingMesh = new THREE.InstancedMesh(ledGeo, ledMat, this.nozzles.length);
    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.pos.x, -0.21, n.pos.z);
      this.dummy.rotation.set(0, 0, 0);
      const scale =
        n.bank === 'circle'
          ? 1.08
          : n.bank === 'matrix'
          ? 0.85
          : n.bank === 'punch' || n.bank === 'arch'
          ? 1.3
          : n.bank === 'geyser'
          ? 1.2
          : 0.9;
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.ledRingMesh.setMatrixAt(i, this.dummy.matrix);
      this.ledRingMesh.setColorAt(i, new THREE.Color('#1f505e'));
    }
    this.ledRingMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.ledRingMesh);

    // 12 Protruding Black Articulating Tubular Barrels for Swing Whips
    const barrelGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.56, 10);
    barrelGeo.translate(0, 0.28, 0);
    const barrelMat = new THREE.MeshStandardMaterial({
      color: '#181e27',
      roughness: 0.35,
      metalness: 0.85,
    });
    this.swingBarrelMesh = new THREE.InstancedMesh(barrelGeo, barrelMat, 12);
    this.swingBarrelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.swingBarrelMesh);

    // 12 Protruding Black Flat-Slit Fan Nozzle Heads along Front Row
    const fanHeadGeo = new THREE.BoxGeometry(0.26, 0.24, 0.09);
    const fanHeadMat = new THREE.MeshStandardMaterial({
      color: '#171c24',
      roughness: 0.4,
      metalness: 0.8,
    });
    this.fanTipMesh = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, 12);
    for (let i = 0; i < this.fanNozzles.length; i++) {
      const n = this.fanNozzles[i];
      this.dummy.position.set(n.pos.x, 0.08, n.pos.z);
      this.dummy.rotation.set(n.pitch, n.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.fanTipMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.fanTipMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.fanTipMesh);

    // 4 Oversized Angled Long-Range Side Monitor Cannons on Outer Flanks
    const archBarrelGeo = new THREE.CylinderGeometry(0.105, 0.165, 1.28, 12);
    archBarrelGeo.translate(0, 0.55, 0);
    const archBarrelMat = new THREE.MeshStandardMaterial({
      color: '#1d2430',
      roughness: 0.32,
      metalness: 0.88,
    });
    this.archBarrelMesh = new THREE.InstancedMesh(archBarrelGeo, archBarrelMat, 4);
    this.archBarrelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.archNozzles.length; i++) {
      const n = this.archNozzles[i];
      this.dummy.position.set(n.pos.x, -0.05, n.pos.z);
      this.dummy.rotation.set(0, 0, -n.yaw * (Math.PI / 2 - n.pitch));
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.archBarrelMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.archBarrelMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.archBarrelMesh);

    // 11 Articulated Dark Metallic Cylindrical Whip Barrels for Wiggle Fans
    const wiggleHeadGeo = new THREE.CylinderGeometry(0.046, 0.068, 0.34, 10);
    wiggleHeadGeo.translate(0, 0.17, 0);
    const wiggleHeadMat = new THREE.MeshStandardMaterial({
      color: '#151b24',
      roughness: 0.36,
      metalness: 0.86,
    });
    this.wiggleHeadMesh = new THREE.InstancedMesh(wiggleHeadGeo, wiggleHeadMat, this.wiggleNozzles.length);
    this.wiggleHeadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.wiggleNozzles.length; i++) {
      const n = this.wiggleNozzles[i];
      this.dummy.position.set(n.pos.x, n.pos.y, n.pos.z);
      this.dummy.quaternion.identity();
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.wiggleHeadMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.wiggleHeadMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.wiggleHeadMesh);
  }

  private buildPunchShooterMeshes(): void {
    // Dome-capped frothy column Lathe profile (unit height = 1, base at y = 0)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.36, 0.22),
      new THREE.Vector2(0.30, 0.65),
      new THREE.Vector2(0.26, 0.86),
      new THREE.Vector2(0.19, 0.95),
      new THREE.Vector2(0.09, 0.99),
      new THREE.Vector2(0.0, 1.0),
    ];
    const slugGeo = new THREE.LatheGeometry(pts, 18);
    const boilGeo = new THREE.PlaneGeometry(3.1, 3.1);
    boilGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.punchNozzles.length; i++) {
      const n = this.punchNozzles[i];

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#ff705c') },
          uAlpha: { value: 0 },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 1.13 },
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
          uniform vec3 uColor;
          uniform float uAlpha;
          uniform float uDayFactor;
          uniform float uPhase;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            if (uAlpha <= 0.01) discard;
            float rim = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float core = pow(max(rim, 0.0001), 0.72);
            // Rapid upward high-pressure foam turbulence streaks
            float streak1 = sin(vUv.x * 38.0 + uPhase + sin(vUv.y * 14.0 - uTime * 22.0));
            float streak2 = cos(vUv.x * 22.0 - uTime * 9.0 + vUv.y * 26.0);
            float foamTex = 0.78 + 0.22 * (streak1 * 0.6 + streak2 * 0.4);

            // Lower half takes vivid LED illumination, upper dome bursts thick bright frothy white
            float ledZone = smoothstep(0.62, 0.05, vUv.y) * (1.0 - uDayFactor * 0.68);
            vec3 frothWhite = vec3(0.95, 0.98, 1.0);
            vec3 baseGlow = mix(uColor, frothWhite, 0.35);
            vec3 col = mix(frothWhite, baseGlow, ledZone) * foamTex;

            float bottomFade = smoothstep(0.0, 0.04, vUv.y);
            float alpha = clamp(core * foamTex * bottomFade * uAlpha, 0.0, 0.96);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(slugGeo, mat);
      mesh.position.set(n.pos.x, -0.05, n.pos.z);
      mesh.visible = false;
      this.group.add(mesh);

      const boilMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uAlpha: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: i * 1.37 },
          uColor: { value: new THREE.Color('#8ceaff') },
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
          uniform float uAlpha;
          uniform float uTime;
          uniform float uPhase;
          uniform vec3 uColor;
          uniform float uDayFactor;
          varying vec2 vUv;

          void main() {
            if (uAlpha <= 0.01) discard;
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            if (r > 1.0) discard;

            float ang = atan(p.y, p.x);
            float turb = 0.65 + 0.35 * sin(ang * 14.0 + uTime * 8.0 + uPhase) * cos(ang * 9.0 - uTime * 5.0);
            // Soft outer aerated wave + inner boil froth, zero hard coaster ring edge
            float d1 = (r - 0.62) * 5.5;
            float d2 = (r - 0.32) * 6.5;
            float outerRing = exp(-(d1 * d1)) * turb;
            float innerFroth = exp(-(d2 * d2)) * (0.7 + 0.3 * sin(ang * 18.0 - uTime * 11.0));
            float radialFade = smoothstep(1.0, 0.45, r) * smoothstep(0.14, 0.28, r);
            float foam = clamp((outerRing * 0.72 + innerFroth * 0.55) * radialFade, 0.0, 1.0);

            vec3 whiteFoam = vec3(0.92, 0.97, 1.0);
            vec3 tinted = mix(whiteFoam, uColor, (1.0 - uDayFactor * 0.75) * 0.32);
            gl_FragColor = vec4(tinted, foam * uAlpha);
          }
        `,
      });
      const boilMesh = new THREE.Mesh(boilGeo, boilMat);
      boilMesh.position.set(n.pos.x, 0.05, n.pos.z);
      boilMesh.visible = false;
      this.group.add(boilMesh);

      this.punchSlugs.push({
        active: false,
        delay: 0,
        age: 0,
        height: 0.1,
        velY: 0,
        maxHeight: 23,
        boilAge: 99,
        color: new THREE.Color('#ff705c'),
        mesh,
        mat,
        boilMesh,
        boilMat,
      });
    }
  }

  private buildFanSheetMeshes(): void {
    // Custom flared V-fan triangle geometry (apex at bottom y=0, 60-deg spread to top y=1)
    const segsX = 16;
    const segsY = 10;
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY;
      // Arched top edge matching real V-fan sheet silhouette
      const yBase = v * 4.5;
      for (let ix = 0; ix <= segsX; ix++) {
        const u = ix / segsX;
        const centered = (u - 0.5) * 2; // -1..+1
        const halfSpread = 0.08 + v * 2.55;
        const x = centered * halfSpread;
        const archDrop = Math.pow(Math.abs(centered), 2) * v * 0.65;
        const y = Math.max(0, yBase - archDrop);
        const z = -v * 0.35 + Math.pow(centered, 2) * v * 0.12;
        pos.push(x, y, z);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < segsY; iy++) {
      for (let ix = 0; ix < segsX; ix++) {
        const a = iy * (segsX + 1) + ix;
        const b = a + 1;
        const c = a + (segsX + 1);
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    for (let i = 0; i < this.fanNozzles.length; i++) {
      const n = this.fanNozzles[i];
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#38d4e8') },
          uIntensity: { value: 0 },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 0.57 },
          uRefractMap: { value: null as THREE.Texture | null },
          uHasRefract: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec4 vClipPos;
          void main() {
            vUv = uv;
            vClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = vClipPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uIntensity;
          uniform float uDayFactor;
          uniform float uPhase;
          uniform sampler2D uRefractMap;
          uniform float uHasRefract;
          varying vec2 vUv;
          varying vec4 vClipPos;

          void main() {
            if (uIntensity <= 0.02) discard;
            float dist = vUv.y;
            if (dist > uIntensity * 1.08) discard;

            // Radial fan water fibers fanning out from apex (u=0.5, v=0)
            float angleCoord = (vUv.x - 0.5) * 2.0;
            float fibers = 0.72 + 0.28 * sin(angleCoord * 46.0 + sin(dist * 10.0 - uTime * 18.0 + uPhase));
            float radialFlow = 0.8 + 0.2 * sin(dist * 28.0 - uTime * 24.0 + abs(angleCoord) * 8.0);

            // Soft feathered breakup along the top arched edge & outer edges
            float edgeFade = smoothstep(1.0, 0.82, abs(angleCoord));
            float topFade = smoothstep(min(1.0, uIntensity * 1.05), max(0.0, uIntensity * 0.68), dist);
            float baseFade = smoothstep(0.0, 0.05, dist);

            // Bright spotlight color at base transitioning to crisp frothy aqua-white edge
            float ledStrength = smoothstep(0.75, 0.08, dist) * (1.0 - uDayFactor * 0.6);
            vec3 mistCol = vec3(0.90, 0.97, 1.0);
            vec3 col = mix(mistCol, uColor, ledStrength) * (0.85 + 0.25 * fibers);

            if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
              vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
              vec2 disp = vec2(angleCoord * 0.018, (fibers - 0.85) * 0.032);
              vec3 bg = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).rgb;
              col = mix(bg * 0.95 + uColor * ledStrength * 0.35, col, 0.58 + (1.0 - edgeFade) * 0.2);
            }

            float alpha = fibers * radialFlow * edgeFade * topFade * baseFade * (0.8 * uIntensity);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(n.pos.x, 0.04, n.pos.z);
      mesh.rotation.y = n.yaw;
      mesh.visible = false;
      this.group.add(mesh);

      this.fanSheetMeshes.push(mesh);
      this.fanSheetMats.push(mat);
    }
  }

  private buildColumnMeshes(): void {
    // 36 Straight Matrix columns + 3 Super Geysers + 32 twin side Circle Crown jets = 71 vertical 3-shell aerated water jets
    const RAD = 14;
    const H_SEGS = 22;
    const V_SEGS = 14;
    const positions: number[] = [];
    const uvs: number[] = [];
    const shells: number[] = [];
    const indices: number[] = [];

    // Shell 0: Rising aerated stem + billowing frothy crown (unit y in [0..1])
    let baseVert = 0;
    for (let j = 0; j <= H_SEGS; j++) {
      const v = j / H_SEGS;
      for (let k = 0; k <= RAD; k++) {
        const u = k / RAD;
        const theta = u * Math.PI * 2;
        positions.push(Math.cos(theta), v, Math.sin(theta));
        uvs.push(u, v);
        shells.push(0.0);
      }
    }
    for (let j = 0; j < H_SEGS; j++) {
      for (let k = 0; k < RAD; k++) {
        const a = baseVert + j * (RAD + 1) + k;
        const b = a + 1;
        const c = a + (RAD + 1);
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    // Shell 1: Concentric downward-cascading translucent falling-water mist veil
    baseVert = positions.length / 3;
    for (let j = 0; j <= V_SEGS; j++) {
      const v = j / V_SEGS;
      for (let k = 0; k <= RAD; k++) {
        const u = k / RAD;
        const theta = u * Math.PI * 2;
        positions.push(Math.cos(theta), v, Math.sin(theta));
        uvs.push(u, v);
        shells.push(1.0);
      }
    }
    for (let j = 0; j < V_SEGS; j++) {
      for (let k = 0; k < RAD; k++) {
        const a = baseVert + j * (RAD + 1) + k;
        const b = a + 1;
        const c = a + (RAD + 1);
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    // Shell 2: Pool-surface aerated splash boil collar
    baseVert = positions.length / 3;
    const ringFracs = [0.04, 0.52, 1.0];
    for (let r = 0; r < ringFracs.length; r++) {
      const frac = ringFracs[r];
      for (let k = 0; k <= RAD; k++) {
        const u = k / RAD;
        const theta = u * Math.PI * 2;
        positions.push(Math.cos(theta) * frac, 0.0, Math.sin(theta) * frac);
        uvs.push(u, frac);
        shells.push(2.0);
      }
    }
    for (let r = 0; r < ringFracs.length - 1; r++) {
      for (let k = 0; k < RAD; k++) {
        const a = baseVert + r * (RAD + 1) + k;
        const b = a + 1;
        const c = a + (RAD + 1);
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const colGeo = new THREE.BufferGeometry();
    colGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    colGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    colGeo.setAttribute('aShell', new THREE.Float32BufferAttribute(shells, 1));
    colGeo.setIndex(indices);

    for (let i = 0; i < this.columnNozzles.length; i++) {
      const n = this.columnNozzles[i];
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#5cf2d6') },
          uIntensity: { value: 0 },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 0.41 },
          uHeight: { value: 1.0 },
          uRadius: { value: 1.0 },
          uCrownScale: { value: 1.0 },
          uRefractMap: { value: null as THREE.Texture | null },
          uHasRefract: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          attribute float aShell;
          uniform float uTime;
          uniform float uPhase;
          uniform float uHeight;
          uniform float uRadius;
          uniform float uCrownScale;
          varying vec2 vUv;
          varying vec2 vLocalXZ;
          varying float vShell;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          varying vec4 vClipPos;

          void main() {
            vUv = uv;
            vShell = aShell;
            float theta = atan(position.z, position.x);
            vec3 pos = position;
            vec3 localNorm = vec3(0.0, 1.0, 0.0);

            if (aShell < 0.5) {
              float v = clamp(position.y, 0.0, 1.0);
              float worldY = v * uHeight;
              float shaftR = mix(0.024, 0.056, pow(max(v, 0.0001), 0.78)) * uRadius;
              float topDisp = smoothstep(0.70, 0.96, v) * 0.016 * uRadius * uCrownScale;
              float tipTaper = smoothstep(1.0, 0.91, v);
              float baseR = (shaftR + topDisp) * (0.25 + 0.75 * tipTaper);

              float turbAmp = (0.005 + 0.018 * v) * uRadius;
              float wave1 = sin(v * 24.0 - uTime * 26.0 + theta * 3.0 + uPhase);
              float wave2 = cos(v * 37.0 - uTime * 19.0 - theta * 4.0 + uPhase * 1.7);
              float r = max(0.002, baseR + (wave1 * 0.6 + wave2 * 0.4) * turbAmp);

              float swayX = sin(uTime * 3.0 + uPhase + v * 4.2) * 0.028 * v * v * min(uHeight * 0.12, 1.2);
              float swayZ = cos(uTime * 2.5 + uPhase * 1.3 + v * 3.6) * 0.028 * v * v * min(uHeight * 0.12, 1.2);
              pos = vec3(position.x * r + swayX, worldY, position.z * r + swayZ);
              localNorm = normalize(vec3(position.x, smoothstep(0.90, 1.0, v) * 1.2, position.z));
            } else if (aShell < 1.5) {
              float v = clamp(position.y, 0.0, 1.0);
              float worldY = v * uHeight * 0.97;
              float fallT = 1.0 - v;
              float topR = 0.055 * uRadius * (0.85 + 0.2 * uCrownScale);
              float bottomR = (0.17 + min(uHeight, 14.0) * 0.015) * uRadius * (0.85 + 0.25 * uCrownScale);
              float baseR = mix(topR, bottomR, pow(max(fallT, 0.0001), 0.58));
              float wisp = sin(theta * 5.0 + v * 14.0 + uTime * 10.0 + uPhase) * 0.018 * uRadius;
              float r = max(0.015, baseR + wisp);
              pos = vec3(position.x * r, worldY, position.z * r);
              localNorm = normalize(vec3(position.x, 0.22, position.z));
            } else {
              float splashR = (0.28 + min(uHeight, 12.0) * 0.022) * uRadius * (0.85 + 0.2 * uCrownScale);
              pos = vec3(position.x * splashR, 0.04, position.z * splashR);
              localNorm = vec3(0.0, 1.0, 0.0);
            }

            vLocalXZ = pos.xz;
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            vNormalView = normalize(normalMatrix * localNorm);
            vViewDir = -mv.xyz / max(length(mv.xyz), 0.0001);
            vClipPos = projectionMatrix * mv;
            gl_Position = vClipPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uIntensity;
          uniform float uDayFactor;
          uniform float uPhase;
          uniform sampler2D uRefractMap;
          uniform float uHasRefract;
          varying vec2 vUv;
          varying vec2 vLocalXZ;
          varying float vShell;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          varying vec4 vClipPos;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
          }

          void main() {
            if (uIntensity <= 0.02) discard;
            float rim = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float angleCoord = vUv.x * 6.2831853;
            float ringX = cos(angleCoord);
            float ringZ = sin(angleCoord);

            if (vShell < 0.5) {
              float edgeSoft = smoothstep(0.05, 0.62, rim);
              float n1 = vnoise(vec2(ringX * 3.8 + uPhase, vUv.y * 22.0 - uTime * 20.0 + ringZ * 1.9));
              float n2 = vnoise(vec2(ringZ * 7.5 - uPhase, vUv.y * 46.0 - uTime * 28.0 - ringX * 3.5));
              float aeration = n1 * 0.6 + n2 * 0.4;
              float threads = 0.55 + 0.45 * vnoise(vec2(ringX * 6.5 + uPhase * 2.0, vUv.y * 10.0 - uTime * 24.0 + ringZ * 3.0));

              float upperSpray = smoothstep(0.62, 0.90, vUv.y);
              float coreDensity = mix(0.32 + 0.22 * threads, smoothstep(0.24, 0.85, aeration) * 0.68, upperSpray);
              float baseFade = smoothstep(0.0, 0.03, vUv.y);
              float topFade = smoothstep(1.0, 0.80, vUv.y);
              float alpha = clamp(edgeSoft * baseFade * topFade * coreDensity * min(1.05, uIntensity), 0.0, 0.72);

              float ledReach = smoothstep(0.55, 0.03, vUv.y) * (1.0 - uDayFactor * 0.88);
              vec3 waterWhite = mix(vec3(0.86, 0.94, 0.98), vec3(0.97, 0.99, 1.0), clamp(aeration * 1.2, 0.0, 1.0));
              vec3 ledTint = mix(waterWhite, uColor, 0.48);
              vec3 col = mix(waterWhite, ledTint, ledReach);
              if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
                vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
                vec2 disp = normalize(vNormalView).xy * 0.022;
                vec3 bg = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).rgb;
                col = mix(bg * 0.85 + col * 0.35, col, 0.62 + upperSpray * 0.25);
              }
              gl_FragColor = vec4(col, alpha);
            } else if (vShell < 1.5) {
              float veilFresnel = pow(max(rim, 0.0001), 1.35);
              float rain = smoothstep(0.38, 0.88, vnoise(vec2(ringX * 8.5 + uPhase, vUv.y * 12.0 + uTime * 11.5 + ringZ * 4.5)));
              float mistBand = 0.5 + 0.5 * vnoise(vec2(ringZ * 4.2, vUv.y * 8.0 + uTime * 7.5 + ringX * 2.2));
              float vEnv = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
              float alpha = clamp(veilFresnel * rain * mistBand * vEnv * 0.18 * min(1.0, uIntensity), 0.0, 0.18);

              float baseBounce = smoothstep(0.28, 0.02, vUv.y) * (1.0 - uDayFactor * 0.86) * 0.22;
              vec3 col = mix(vec3(0.92, 0.97, 1.0), uColor, baseBounce);
              gl_FragColor = vec4(col, alpha);
            } else {
              float r = vUv.y;
              float nFoam1 = vnoise(vLocalXZ * 5.2 + vec2(uTime * 1.4, -uTime * 1.1) + uPhase);
              float nFoam2 = vnoise(vLocalXZ * 11.5 - vec2(uTime * 2.1, uTime * 1.7) + uPhase * 1.7);
              float blotch = smoothstep(0.26, 0.82, nFoam1 * 0.62 + nFoam2 * 0.38);
              float radial = smoothstep(1.0, 0.25, r) * smoothstep(0.04, 0.18, r);
              float alpha = clamp(radial * blotch * 0.42 * min(1.0, uIntensity), 0.0, 0.44);
              float nightGlow = (1.0 - uDayFactor * 0.85) * 0.18;
              vec3 col = mix(vec3(0.92, 0.97, 1.0), uColor, nightGlow);
              gl_FragColor = vec4(col, alpha);
            }
          }
        `,
      });

      const mesh = new THREE.Mesh(colGeo, mat);
      mesh.position.set(n.pos.x, 0.0, n.pos.z);
      mesh.scale.set(1, 1, 1);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);
      this.columnMeshes.push(mesh);
      this.columnMats.push(mat);
    }
  }

  private buildSwingWhipRibbons(): void {
    for (let i = 0; i < this.swingNozzles.length; i++) {
      const trail: TrailNode[] = [];
      for (let s = 0; s < SWING_TRAIL_LEN; s++) {
        trail.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
      }
      this.swingTrails.push(trail);

      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(SWING_TRAIL_LEN * 2 * 3);
      const uvs = new Float32Array(SWING_TRAIL_LEN * 2 * 2);
      const indices: number[] = [];

      for (let s = 0; s < SWING_TRAIL_LEN; s++) {
        const u = s / (SWING_TRAIL_LEN - 1);
        uvs[s * 4 + 0] = u;
        uvs[s * 4 + 1] = 0;
        uvs[s * 4 + 2] = u;
        uvs[s * 4 + 3] = 1;
        if (s < SWING_TRAIL_LEN - 1) {
          const base = s * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#f3be57') },
          uOpacity: { value: 0 },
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
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uDayFactor;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.02) discard;
            float crossCore = 1.0 - abs(vUv.y - 0.5) * 2.0;
            crossCore = pow(max(clamp(crossCore, 0.0, 1.0), 0.0001), 1.1);
            float tailFade = smoothstep(1.0, 0.65, vUv.x) * smoothstep(0.0, 0.04, vUv.x);
            float streak = 0.82 + 0.18 * sin(vUv.x * 46.0 + abs(vUv.y - 0.5) * 14.0);
            float ledZone = smoothstep(0.55, 0.05, vUv.x) * (1.0 - uDayFactor * 0.84);
            vec3 col = mix(vec3(0.93, 0.98, 1.0), uColor, ledZone * 0.72) * streak;
            gl_FragColor = vec4(col, crossCore * tailFade * uOpacity * 0.88);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);

      this.swingRibbonMeshes.push(mesh);
      this.swingRibbonMats.push(mat);
    }
  }

  private buildBouquetRingRibbons(): void {
    const segs = 16;
    for (let i = 0; i < this.ringNozzles.length; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices: number[] = [];

      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        uvs[s * 4 + 0] = u;
        uvs[s * 4 + 1] = 0;
        uvs[s * 4 + 2] = u;
        uvs[s * 4 + 3] = 1;
        if (s < segs) {
          const base = s * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#7be3ff') },
          uOpacity: { value: 0 },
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
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uDayFactor;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.02) discard;
            float crossCore = 1.0 - abs(vUv.y - 0.5) * 2.0;
            crossCore = pow(max(clamp(crossCore, 0.0, 1.0), 0.0001), 1.15);
            float ends = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float streak = 0.82 + 0.18 * sin(vUv.x * 42.0 + abs(vUv.y - 0.5) * 14.0);
            float ledZone = smoothstep(0.65, 0.05, vUv.x) * (1.0 - uDayFactor * 0.84);
            vec3 col = mix(vec3(0.93, 0.98, 1.0), uColor, ledZone * 0.72) * streak;
            gl_FragColor = vec4(col, crossCore * ends * uOpacity * 0.88);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.ringMeshes.push(mesh);
      this.ringMats.push(mat);
    }
  }

  private buildWaterScreenCurtain(): void {
    const arcRadius = 32;
    const arcSpan = 0.82;
    const geo = new THREE.CylinderGeometry(
      arcRadius,
      arcRadius,
      12.5,
      36,
      1,
      true,
      Math.PI - arcSpan / 2,
      arcSpan
    );
    geo.scale(-1, 1, 1);

    this.mistCurtainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColorA: { value: new THREE.Color('#38d4e8') },
        uColorB: { value: new THREE.Color('#f0ba59') },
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
          float archMask = 1.0 - pow(max(abs(vUv.x - 0.5) * 2.0, 0.0001), 2.2);
          float topFade = smoothstep(1.0, 0.25 + (1.0 - uIntensity) * 0.55, vUv.y);
          float bottomFade = smoothstep(0.0, 0.12, vUv.y);
          float streaks = 0.72 + 0.28 * sin(vUv.x * 84.0 + sin(vUv.y * 8.0 - uTime * 6.0));
          float rising = 0.78 + 0.22 * sin(vUv.y * 22.0 - uTime * 9.0 + vUv.x * 12.0);
          float alpha = archMask * topFade * bottomFade * streaks * rising * uIntensity * 0.36;
          vec3 col = mix(uColorA, uColorB, vUv.y * 0.75 + 0.15 * sin(vUv.x * 6.28 + uTime));
          col = mix(col, vec3(0.92, 0.98, 1.0), 0.32);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.mistCurtainMesh = new THREE.Mesh(geo, this.mistCurtainMat);
    this.mistCurtainMesh.position.set(0, 6.0, 25.1);
    this.group.add(this.mistCurtainMesh);
  }

  private buildSideArchMeshes(): void {
    const vertCount = (ARCH_SEGS + 1) * ARCH_SIDES;
    const indices: number[] = [];
    for (let s = 0; s < ARCH_SEGS; s++) {
      const r0 = s * ARCH_SIDES;
      const r1 = (s + 1) * ARCH_SIDES;
      for (let k = 0; k < ARCH_SIDES; k++) {
        const kNext = (k + 1) % ARCH_SIDES;
        const a = r0 + k;
        const b = r0 + kNext;
        const c = r1 + k;
        const d = r1 + kNext;
        indices.push(a, c, b, b, c, d);
      }
    }

    for (let i = 0; i < this.archNozzles.length; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(vertCount * 3);
      const normals = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);

      for (let s = 0; s <= ARCH_SEGS; s++) {
        const u = s / ARCH_SEGS;
        for (let k = 0; k < ARCH_SIDES; k++) {
          const idx = s * ARCH_SIDES + k;
          uvs[idx * 2] = u;
          uvs[idx * 2 + 1] = k / ARCH_SIDES;
        }
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#69f0ff') },
          uAlpha: { value: 0 },
          uProgress: { value: 0 },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 1.41 },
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
          uniform vec3 uColor;
          uniform float uAlpha;
          uniform float uProgress;
          uniform float uDayFactor;
          uniform float uPhase;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          void main() {
            if (uAlpha <= 0.01 || vUv.x > uProgress) discard;

            float rim = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float core = pow(max(rim, 0.0001), 0.72);

            // High-velocity longitudinal pressurized water streaks & mist granulation
            float flow1 = 0.76 + 0.24 * sin(vUv.x * 36.0 - uTime * 26.0 + uPhase + sin(vUv.y * 12.566));
            float flow2 = 0.84 + 0.16 * cos(vUv.y * 25.132 + vUv.x * 22.0 - uTime * 17.0);
            float froth = flow1 * flow2;

            // Launch base takes deep underwater spotlight tint; high crest turns frothy luminous white
            float ledZone = smoothstep(0.48, 0.04, vUv.x) * (1.0 - uDayFactor * 0.65);
            vec3 mistWhite = vec3(0.95, 0.99, 1.0);
            vec3 col = mix(mistWhite, mix(uColor, mistWhite, 0.28), ledZone) * froth;

            float baseFade = smoothstep(0.0, 0.025, vUv.x);
            float tipFade = smoothstep(uProgress, max(0.0, uProgress - 0.1), vUv.x);
            float plumeBreakup = mix(1.0, 0.76, smoothstep(0.45, 0.98, vUv.x));
            float alpha = clamp(core * froth * baseFade * tipFade * plumeBreakup * uAlpha, 0.0, 0.94);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);

      this.archMeshes.push(mesh);
      this.archMats.push(mat);
    }
  }

  private buildWiggleFanMeshes(): void {
    const vertCount = (WIGGLE_SEGS + 1) * WIGGLE_SIDES;
    const indices: number[] = [];
    for (let s = 0; s < WIGGLE_SEGS; s++) {
      const r0 = s * WIGGLE_SIDES;
      const r1 = (s + 1) * WIGGLE_SIDES;
      for (let k = 0; k < WIGGLE_SIDES; k++) {
        const kNext = (k + 1) % WIGGLE_SIDES;
        const a = r0 + k;
        const b = r0 + kNext;
        const c = r1 + k;
        const d = r1 + kNext;
        indices.push(a, c, b, b, c, d);
      }
    }

    for (let i = 0; i < this.wiggleNozzles.length; i++) {
      const geo = new THREE.BufferGeometry();
      const posArr = new Float32Array(vertCount * 3);
      const normArr = new Float32Array(vertCount * 3);
      const uvArr = new Float32Array(vertCount * 2);
      const alphaArr = new Float32Array(vertCount);

      for (let s = 0; s <= WIGGLE_SEGS; s++) {
        const u = s / WIGGLE_SEGS;
        for (let k = 0; k < WIGGLE_SIDES; k++) {
          const idx = s * WIGGLE_SIDES + k;
          uvArr[idx * 2] = u;
          uvArr[idx * 2 + 1] = k / WIGGLE_SIDES;
        }
      }

      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#6ef2ff') },
          uIntensity: { value: 0 },
          uDayFactor: { value: 0 },
          uPhase: { value: i * 1.37 },
        },
        vertexShader: /* glsl */ `
          attribute float aAlpha;
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          varying float vAlpha;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vAlpha = aAlpha;
            float turb = sin(uv.x * 46.0 - uTime * 34.0 + uPhase + uv.y * 18.85) * 0.55
                       + cos(uv.x * 74.0 - uTime * 42.0 - uv.y * 25.13 + uPhase * 1.7) * 0.45;
            float dispAmp = (0.004 + 0.022 * smoothstep(0.25, 0.95, uv.x));
            vec3 displaced = position + normal * (turb * dispAmp);
            vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uIntensity;
          uniform float uDayFactor;
          uniform float uPhase;
          varying vec2 vUv;
          varying float vAlpha;
          varying vec3 vNormalView;
          varying vec3 vViewDir;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            if (uIntensity <= 0.02 || vAlpha <= 0.01) discard;

            // Softer aerated water Fresnel for crisp turbulent S-wave whip streams
            float rim = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float edgeSoft = smoothstep(0.06, 0.72, rim);

            // High-velocity upward aerated fibers transitioning to cellular upper-crest spray breakup
            float streak = 0.84 + 0.16 * sin(vUv.x * 42.0 - uTime * 30.0 + uPhase + sin(vUv.y * 12.566));
            float n1 = vnoise(vec2(vUv.y * 10.0 + uPhase, vUv.x * 18.0 - uTime * 19.0));
            float n2 = vnoise(vec2(vUv.y * 20.0 - uPhase * 0.7, vUv.x * 32.0 - uTime * 27.0));
            float foamTex = clamp(n1 * 0.56 + n2 * 0.44, 0.0, 1.0);

            float upperMask = smoothstep(0.56, 0.94, vUv.x);
            float coreDensity = mix(0.68 + 0.26 * streak, smoothstep(0.22, 0.78, foamTex + 0.14) * 0.75, upperMask);

            // Concentrated underwater spotlight tint near nozzle base, bright aerated white along S-wave
            float ledZone = smoothstep(0.38, 0.02, vUv.x) * (1.0 - uDayFactor * 0.78);
            vec3 mistWhite = vec3(0.96, 0.99, 1.0);
            vec3 col = mix(mistWhite, mix(uColor, mistWhite, 0.34), ledZone) * (0.9 + 0.16 * foamTex);

            float rootFade = smoothstep(0.0, 0.025, vUv.x);
            float tipFade = smoothstep(1.0, 0.74, vUv.x);
            float alpha = clamp(edgeSoft * coreDensity * rootFade * tipFade * vAlpha * uIntensity * 0.88, 0.0, 0.84);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);

      this.wiggleMeshes.push(mesh);
      this.wiggleMats.push(mat);
    }
  }

  private buildCircleHaloMeshes(): void {
    const geo = new THREE.RingGeometry(0.55, 3.65, 64, 6);
    geo.rotateX(-Math.PI / 2);

    this.circleHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#9ff5ff') },
        uIntensity: { value: 0 },
        uDayFactor: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uDayFactor;
        varying vec3 vLocalPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          if (uIntensity <= 0.02) discard;
          float r = length(vLocalPos.xz);

          // Twin bright concentric spotlight halos directly under r=1.05m and r=2.55m nozzle rings
          float innerRing = exp(-pow((r - 1.05) / 0.45, 2.0));
          float outerRing = exp(-pow((r - 2.55) / 0.62, 2.0));
          float ringGlow = max(innerRing * 0.85, outerRing);

          // Cartesian domain-warped foam noise prevents radial seam artifacts
          vec2 np = vLocalPos.xz * 1.65;
          float n1 = vnoise(np + vec2(uTime * 0.55, -uTime * 0.42));
          float n2 = vnoise(np * 2.1 - vec2(uTime * 0.7, uTime * 0.6));
          float foam = 0.58 + 0.42 * (n1 * 0.6 + n2 * 0.4);

          vec3 white = vec3(0.95, 0.99, 1.0);
          vec3 col = mix(uColor, white, clamp(ringGlow * 0.62, 0.0, 0.85)) * foam;
          float dayAtten = mix(1.0, 0.58, uDayFactor);
          float alpha = clamp(ringGlow * foam * uIntensity * 0.72 * dayAtten, 0.0, 0.82);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    for (const cx of CIRCLE_CENTERS_X) {
      const mesh = new THREE.Mesh(geo, this.circleHaloMat);
      mesh.position.set(cx, 0.055, CIRCLE_CENTER_Z);
      mesh.renderOrder = 1;
      mesh.visible = false;
      this.group.add(mesh);
      this.circleHaloMeshes.push(mesh);
    }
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

    const dropletTex = createWaterDropletTexture();

    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uMap: { value: dropletTex },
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
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / dist), 3.0, 64.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vAngle;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 p = gl_PointCoord - 0.5;
          if (length(p) > 0.5) discard;
          float c = cos(vAngle);
          float s = sin(vAngle);
          vec2 rotUv = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + 0.5;
          vec4 tex = texture2D(uMap, rotUv);
          float alpha = tex.a * vAlpha;
          if (alpha <= 0.005) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
    });

    this.particlePoints = new THREE.Points(geo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.group.add(this.particlePoints);
  }

  /**
   * Fires the authentic Canal City Strong Punch Shooters (強力エアシューター)
   * with explosive upward slug velocity, dome froth cap, surface boil, and panorama shock.
   */
  firePunch(pattern: PunchPattern = this.punchPattern, strength = 1.0): void {
    if (this.venue === 'shatin-ntp') {
      this.shatinEngine.firePunch(pattern, strength);
      return;
    }
    if (this.venue === 'tung-chung') {
      this.tungChungEngine.firePunch(pattern, strength);
      return;
    }
    if (this.venue === 'tat-tung') {
      this.tatTungEngine.firePunch(pattern, strength);
      return;
    }
    if (this.venue === 'neyagawa') {
      this.neyagawaEngine.firePunch(pattern, strength);
      return;
    }
    if (this.venue === 'ogimachi') {
      this.ogimachiEngine.firePunch(pattern, strength);
      return;
    }
    const pal = this.getPalette();
    this.bankPulseBoost[0] = 1.0;

    let indices: number[] = [];
    let delays: number[] = [];

    if (pattern === 'center-pair') {
      indices = [3, 4];
      delays = [0, 0];
    } else if (pattern === 'sweep-lr') {
      indices = [0, 1, 2, 3, 4, 5, 6, 7];
      delays = indices.map((i) => i * 0.055);
    } else if (pattern === 'alternate') {
      const parity = this.punchStepCursor % 2;
      this.punchStepCursor++;
      indices = parity === 0 ? [0, 2, 4, 6] : [1, 3, 5, 7];
      delays = [0, 0, 0, 0];
    } else if (pattern === 'step') {
      const pair = this.punchStepCursor % 4;
      this.punchStepCursor++;
      if (pair === 0) indices = [3, 4];
      else if (pair === 1) indices = [2, 5];
      else if (pair === 2) indices = [1, 6];
      else indices = [0, 7];
      delays = [0, 0];
    } else {
      // volley: all 8 in punchy center-out stagger
      indices = [0, 1, 2, 3, 4, 5, 6, 7];
      delays = [0.09, 0.06, 0.03, 0, 0, 0.03, 0.06, 0.09];
    }

    for (let k = 0; k < indices.length; k++) {
      const idx = indices[k];
      const slug = this.punchSlugs[idx];
      if (!slug) continue;
      slug.active = true;
      slug.delay = delays[k];
      slug.age = 0;
      slug.height = 0.2;
      slug.velY = (27 + strength * 7.5) * Math.min(1.25, this.masterPressure);
      slug.maxHeight = (20 + strength * 5.0) * Math.min(1.25, this.masterPressure);
      slug.boilAge = 0;
      slug.color.set(pal.colors[idx % 3]);
    }

    if (this.onPunchShock) this.onPunchShock(strength);
    if (this.onShooterImpact) {
      this.onShooterImpact(0.5, pal.colors[0], 0.9 * strength);
    }
  }

  setBankTarget(bank: BankId, pressure: number): void {
    if (this.venue === 'shatin-ntp') {
      this.shatinEngine.setBankTarget(bank, pressure);
      return;
    }
    if (this.venue === 'tung-chung') {
      this.tungChungEngine.setBankTarget(bank, pressure);
      return;
    }
    if (this.venue === 'tat-tung') {
      this.tatTungEngine.setBankTarget(bank, pressure);
      return;
    }
    if (this.venue === 'neyagawa') {
      this.neyagawaEngine.setBankTarget(bank, pressure);
      return;
    }
    if (this.venue === 'ogimachi') {
      this.ogimachiEngine.setBankTarget(bank, pressure);
      return;
    }
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    const prev = this.targetPressure[idx];
    const clamped = THREE.MathUtils.clamp(pressure, 0, 1);
    this.targetPressure[idx] = clamped;

    if (clamped > 0.45 && prev < 0.35 && bank === 'punch') {
      this.bankPulseBoost[idx] = 1.0;
      this.firePunch(this.punchPattern, clamped);
      this.punchHoldCooldown = 0.54;
    }
  }

  getBankTarget(bank: BankId): number {
    const idx = BANK_ORDER.indexOf(bank);
    return idx >= 0 ? this.targetPressure[idx] : 0;
  }

  getBankCurrent(bank: BankId): number {
    const idx = BANK_ORDER.indexOf(bank);
    return idx >= 0 ? this.currentPressure[idx] : 0;
  }

  getAllCurrentPressures(): number[] {
    if (this.venue === 'shatin-ntp') {
      return this.shatinEngine.getAllCurrentPressures();
    }
    if (this.venue === 'tung-chung') {
      return this.tungChungEngine.getAllCurrentPressures();
    }
    if (this.venue === 'tat-tung') {
      return this.tatTungEngine.getAllCurrentPressures();
    }
    if (this.venue === 'neyagawa') {
      return this.neyagawaEngine.getAllCurrentPressures();
    }
    if (this.venue === 'ogimachi') {
      return this.ogimachiEngine.getAllCurrentPressures();
    }
    return [...this.currentPressure];
  }

  getActiveNozzleCount(): number {
    if (this.venue === 'shatin-ntp') return this.shatinEngine.nozzleCount;
    if (this.venue === 'tung-chung') return this.tungChungEngine.nozzleCount;
    if (this.venue === 'tat-tung') return this.tatTungEngine.nozzleCount;
    if (this.venue === 'neyagawa') return this.neyagawaEngine.nozzleCount;
    if (this.venue === 'ogimachi') return this.ogimachiEngine.nozzleCount;
    return this.nozzles.length;
  }

  setMasterPressure(val: number): void {
    this.masterPressure = THREE.MathUtils.clamp(val, 0.2, 1.4);
    this.shatinEngine.setMasterPressure(this.masterPressure);
    this.tungChungEngine.setMasterPressure(this.masterPressure);
    this.tatTungEngine.setMasterPressure(this.masterPressure);
    this.neyagawaEngine.setMasterPressure(this.masterPressure);
    this.ogimachiEngine.setMasterPressure(this.masterPressure);
  }

  getMasterPressure(): number {
    return this.masterPressure;
  }

  getVenue(): VenueId {
    return this.venue;
  }

  setVenue(venue: VenueId): void {
    if (this.venue === venue) return;
    this.venue = venue;
    const isCanal = venue === 'canal-city';
    const isShatin = venue === 'shatin-ntp';
    const isTungChung = venue === 'tung-chung';
    const isTatTung = venue === 'tat-tung';
    const isNeyagawa = venue === 'neyagawa';
    const isOgimachi = venue === 'ogimachi';
    this.group.visible = isCanal;
    this.shatinEngine.group.visible = isShatin;
    this.tungChungEngine.group.visible = isTungChung;
    this.tatTungEngine.group.visible = isTatTung;
    this.neyagawaEngine.group.visible = isNeyagawa;
    this.ogimachiEngine.group.visible = isOgimachi;

    // Reset active pressures on all engines when swapping locations
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.shatinEngine.resetAll();
    this.tungChungEngine.resetAll();
    this.tatTungEngine.resetAll();
    this.neyagawaEngine.resetAll();
    this.ogimachiEngine.resetAll();

    // Sync shared console settings to secondary engines
    this.shatinEngine.setMasterPressure(this.masterPressure);
    this.shatinEngine.setPalette(this.paletteId);
    this.shatinEngine.setChaseSpeed(this.chaseSpeed);
    this.shatinEngine.setStrobe(this.strobeEnabled);
    this.shatinEngine.setDayFactor(this.dayFactor);

    this.tungChungEngine.setMasterPressure(this.masterPressure);
    this.tungChungEngine.setPalette(this.paletteId);
    this.tungChungEngine.setChaseSpeed(this.chaseSpeed);
    this.tungChungEngine.setStrobe(this.strobeEnabled);
    this.tungChungEngine.setDayFactor(this.dayFactor);

    this.tatTungEngine.setMasterPressure(this.masterPressure);
    this.tatTungEngine.setPalette(this.paletteId);
    this.tatTungEngine.setChaseSpeed(this.chaseSpeed);
    this.tatTungEngine.setStrobe(this.strobeEnabled);
    this.tatTungEngine.setDayFactor(this.dayFactor);

    this.neyagawaEngine.setMasterPressure(this.masterPressure);
    this.neyagawaEngine.setPalette(this.paletteId);
    this.neyagawaEngine.setChaseSpeed(this.chaseSpeed);
    this.neyagawaEngine.setStrobe(this.strobeEnabled);
    this.neyagawaEngine.setDayFactor(this.dayFactor);

    this.ogimachiEngine.setMasterPressure(this.masterPressure);
    this.ogimachiEngine.setPalette(this.paletteId);
    this.ogimachiEngine.setChaseSpeed(this.chaseSpeed);
    this.ogimachiEngine.setStrobe(this.strobeEnabled);
    this.ogimachiEngine.setDayFactor(this.dayFactor);
    void this.canalNozzleRest;
    void this.manifoldPipesGroup;
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
    this.shatinEngine.setPalette(paletteId);
    this.tungChungEngine.setPalette(paletteId);
    this.tatTungEngine.setPalette(paletteId);
    this.neyagawaEngine.setPalette(paletteId);
    this.ogimachiEngine.setPalette(paletteId);
  }

  getPalette(): PaletteSpec {
    return COLOR_PALETTES[this.paletteId];
  }

  setFanStyle(style: FanStyle): void {
    this.fanStyle = style;
    this.shatinEngine.setFanStyle(style);
    this.tungChungEngine.setFanStyle(style);
    this.tatTungEngine.setFanStyle(style);
  }

  getFanStyle(): FanStyle {
    return this.fanStyle;
  }

  setPunchPattern(pattern: PunchPattern): void {
    this.punchPattern = pattern;
    this.shatinEngine.setPunchPattern(pattern);
    this.tungChungEngine.setPunchPattern(pattern);
    this.tatTungEngine.setPunchPattern(pattern);
  }

  getPunchPattern(): PunchPattern {
    return this.punchPattern;
  }

  setSwingMode(mode: SwingMode): void {
    this.swingMode = mode;
  }

  getSwingMode(): SwingMode {
    return this.swingMode;
  }

  setArchMode(mode: ArchMode): void {
    this.archMode = mode;
    this.neyagawaEngine.setArchMode(mode);
    this.ogimachiEngine.setArchMode(mode);
  }

  getArchMode(): ArchMode {
    return this.archMode;
  }

  setWiggleMode(mode: WiggleMode): void {
    this.wiggleMode = mode;
    this.shatinEngine.setWiggleMode(mode);
    this.tungChungEngine.setWiggleMode(mode);
    this.tatTungEngine.setWiggleMode(mode);
    this.neyagawaEngine.setWiggleMode(mode);
    this.ogimachiEngine.setWiggleMode(mode);
  }

  getWiggleMode(): WiggleMode {
    return this.wiggleMode;
  }

  setCircleMode(mode: CircleMode): void {
    this.circleMode = mode;
    this.shatinEngine.setCircleMode(mode);
    this.tungChungEngine.setCircleMode(mode);
    this.tatTungEngine.setCircleMode(mode);
    this.neyagawaEngine.setCircleMode(mode);
    this.ogimachiEngine.setCircleMode(mode);
  }

  getCircleMode(): CircleMode {
    return this.circleMode;
  }

  setManualAim(aim: number): void {
    this.manualAim = THREE.MathUtils.clamp(aim, -1, 1);
  }

  getManualAim(): number {
    return this.manualAim;
  }

  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
    this.shatinEngine.setChaseMode(mode);
    this.tungChungEngine.setChaseMode(mode);
    this.tatTungEngine.setChaseMode(mode);
    this.neyagawaEngine.setChaseMode(mode);
    this.ogimachiEngine.setChaseMode(mode);
  }

  getChaseMode(): ChaseMode {
    return this.chaseMode;
  }

  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.8);
    this.shatinEngine.setChaseSpeed(this.chaseSpeed);
    this.tungChungEngine.setChaseSpeed(this.chaseSpeed);
    this.tatTungEngine.setChaseSpeed(this.chaseSpeed);
    this.neyagawaEngine.setChaseSpeed(this.chaseSpeed);
    this.ogimachiEngine.setChaseSpeed(this.chaseSpeed);
  }

  setStrobe(enabled: boolean): void {
    this.strobeEnabled = enabled;
    this.shatinEngine.setStrobe(enabled);
    this.tungChungEngine.setStrobe(enabled);
    this.tatTungEngine.setStrobe(enabled);
    this.neyagawaEngine.setStrobe(enabled);
    this.ogimachiEngine.setStrobe(enabled);
  }

  getStrobe(): boolean {
    return this.strobeEnabled;
  }

  setDayFactor(dayFactor: number): void {
    this.dayFactor = dayFactor;
    this.shatinEngine.setDayFactor(dayFactor);
    this.tungChungEngine.setDayFactor(dayFactor);
    this.tatTungEngine.setDayFactor(dayFactor);
    this.neyagawaEngine.setDayFactor(dayFactor);
    this.ogimachiEngine.setDayFactor(dayFactor);
    const isDay = dayFactor >= 0.55;
    const targetBlend = isDay ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.mistCurtainMat.blending !== targetBlend) {
      this.mistCurtainMat.blending = targetBlend;
      this.mistCurtainMat.needsUpdate = true;
    }
  }

  setRefractTexture(tex: THREE.Texture): void {
    for (const m of this.fanSheetMats) {
      m.uniforms.uRefractMap.value = tex;
      m.uniforms.uHasRefract.value = 1.0;
    }
    for (const m of this.columnMats) {
      m.uniforms.uRefractMap.value = tex;
      m.uniforms.uHasRefract.value = 1.0;
    }
    this.shatinEngine.setRefractTexture(tex);
    this.tungChungEngine.setRefractTexture(tex);
    this.tatTungEngine.setRefractTexture(tex);
    this.neyagawaEngine.setRefractTexture(tex);
    this.ogimachiEngine.setRefractTexture(tex);
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.tatTungEngine.setOptics(reflectTex, reflectMatrix);
  }

  getReflectHiddenObjects(): THREE.Object3D[] {
    return this.tatTungEngine.getReflectHiddenObjects();
  }

  getActiveEngineGroups(): THREE.Object3D[] {
    return [
      this.group,
      this.shatinEngine.group,
      this.tungChungEngine.group,
      this.tatTungEngine.group,
      this.neyagawaEngine.group,
      this.ogimachiEngine.group,
    ];
  }

  triggerClimaxSurge(): void {
    if (this.venue === 'shatin-ntp') {
      this.shatinEngine.triggerClimaxSurge();
      return;
    }
    if (this.venue === 'tung-chung') {
      this.tungChungEngine.triggerClimaxSurge();
      return;
    }
    if (this.venue === 'tat-tung') {
      this.tatTungEngine.triggerClimaxSurge();
      return;
    }
    if (this.venue === 'neyagawa') {
      this.neyagawaEngine.triggerClimaxSurge();
      return;
    }
    if (this.venue === 'ogimachi') {
      this.ogimachiEngine.triggerClimaxSurge();
      return;
    }
    this.climaxTimer = 1.65;
    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankPulseBoost[i] = 1.0;
    }
    this.firePunch('volley', 1.35);

    const pal = this.getPalette();
    this.waterSurface.addRipple(0, -1.5, 1.5);
    this.waterSurface.addRipple(-8, -1.0, 1.2);
    this.waterSurface.addRipple(8, -1.0, 1.2);

    if (this.onShooterImpact) {
      this.onShooterImpact(0.25, pal.colors[0], 1.25);
      this.onShooterImpact(0.5, pal.colors[2], 1.45);
      this.onShooterImpact(0.75, pal.colors[1], 1.25);
    }
  }

  pulseNearestNozzles(worldX: number, worldZ: number): BankId | null {
    if (this.venue === 'shatin-ntp') {
      return this.shatinEngine.triggerWaterPoint(worldX, worldZ);
    }
    if (this.venue === 'tung-chung') {
      return this.tungChungEngine.triggerWaterPoint(worldX, worldZ);
    }
    if (this.venue === 'tat-tung') {
      return this.tatTungEngine.triggerWaterPoint(worldX, worldZ);
    }
    if (this.venue === 'neyagawa') {
      return this.neyagawaEngine.triggerWaterPoint(worldX, worldZ);
    }
    if (this.venue === 'ogimachi') {
      const hit = this.ogimachiEngine.triggerWaterPoint(worldX, worldZ);
      return (hit[0] as BankId) ?? null;
    }
    let punchHit = false;
    let closestBank: BankId | null = null;
    let minDist = 5.5;
    const pal = this.getPalette();

    for (const n of this.nozzles) {
      const d = Math.hypot(n.pos.x - worldX, n.pos.z - worldZ);
      if (d < minDist) {
        minDist = d;
        closestBank = n.bank;
      }
      if (d < 5.5) {
        n.burstTimer = Math.max(n.burstTimer, 0.9);
        this.bankPulseBoost[n.bankIndex] = Math.max(this.bankPulseBoost[n.bankIndex], 0.62);
        if (n.bank === 'punch') punchHit = true;
      }
    }

    if (punchHit && closestBank !== 'punch') {
      this.firePunch('center-pair', 1.0);
    }
    this.waterSurface.addRipple(worldX, worldZ, 1.15);
    if (punchHit && closestBank !== 'punch' && this.onShooterImpact) {
      const normX = THREE.MathUtils.clamp((worldX + 15) / 30, 0.1, 0.9);
      this.onShooterImpact(normX, pal.colors[0], 0.9);
    }
    return closestBank;
  }

  applyFormation(formation: FormationId): void {
    if (this.venue === 'shatin-ntp') {
      this.shatinEngine.applyFormation(formation);
      if (formation === 'finale') {
        this.fanStyle = 'peacock';
        this.chaseMode = 'alternate';
        this.circleMode = 'crown';
        this.wiggleMode = 'wave';
      } else if (formation === 'side-arch') {
        this.fanStyle = 'peacock';
        this.wiggleMode = 'mirror';
      } else if (formation === 'fan-punch') {
        this.circleMode = 'spin';
        this.wiggleMode = 'wave';
      } else if (formation === 'whip-cross') {
        this.chaseMode = 'all';
        this.circleMode = 'crown';
      } else if (formation === 'aquatree') {
        this.chaseMode = 'wave';
        this.circleMode = 'spin';
        this.fanStyle = 'dual';
      }
      return;
    }
    if (this.venue === 'tung-chung') {
      this.tungChungEngine.applyFormation(formation);
      if (formation === 'finale') {
        this.chaseMode = 'alternate';
        this.circleMode = 'crown';
        this.fanStyle = 'dual';
        this.wiggleMode = 'wave';
      } else if (formation === 'side-arch') {
        this.circleMode = 'spin';
        this.chaseMode = 'center-out';
      } else if (formation === 'fan-punch') {
        this.fanStyle = 'peacock';
        this.punchPattern = 'sweep-lr';
      } else if (formation === 'whip-cross') {
        this.chaseMode = 'ltr';
        this.wiggleMode = 'wave';
      } else if (formation === 'aquatree') {
        this.chaseMode = 'wave';
        this.circleMode = 'spin';
        this.wiggleMode = 'wave';
      }
      return;
    }
    if (this.venue === 'tat-tung') {
      this.tatTungEngine.applyFormation(formation);
      if (formation === 'fan-punch') this.chaseMode = 'wave';
      else if (formation === 'whip-cross') this.chaseMode = 'ltr';
      else if (formation === 'aquatree') this.chaseMode = 'all';
      return;
    }
    if (this.venue === 'neyagawa') {
      this.neyagawaEngine.applyFormation(formation);
      if (formation === 'side-arch') this.archMode = 'bridge';
      else if (formation === 'whip-cross') this.archMode = 'sweep';
      else if (formation === 'finale') this.chaseMode = 'all';
      return;
    }
    if (this.venue === 'ogimachi') {
      this.ogimachiEngine.applyFormation(formation);
      if (formation === 'finale') this.chaseMode = 'all';
      else if (formation === 'fan-punch') this.chaseMode = 'ltr';
      else if (formation === 'side-arch') this.wiggleMode = 'wave';
      return;
    }
    if (formation === 'stop') {
      for (let i = 0; i < BANK_COUNT; i++) this.targetPressure[i] = 0;
      return;
    }
    if (formation === 'finale') {
      this.targetPressure = [0.95, 1.0, 0.95, 0.95, 1.0, 1.0, 0.95, 1.0, 0.95, 1.0];
      this.fanStyle = 'dual';
      this.swingMode = 'cross';
      this.archMode = 'bridge';
      this.wiggleMode = 'twist';
      this.circleMode = 'crown';
      this.chaseMode = 'wave';
      this.triggerClimaxSurge();
    } else if (formation === 'fan-punch') {
      this.targetPressure = [0.9, 1.0, 0.7, 0.4, 0.55, 0.45, 0.6, 0.0, 0.9, 0.4];
      this.fanStyle = 'sheet';
      this.punchPattern = 'alternate';
      this.wiggleMode = 'wave';
      this.firePunch('volley', 1.1);
    } else if (formation === 'side-arch') {
      this.targetPressure = [0.0, 0.72, 0.45, 0.0, 0.4, 0.35, 0.5, 1.0, 0.55, 0.65];
      this.archMode = 'bridge';
      this.fanStyle = 'sheet';
      this.wiggleMode = 'mirror';
      this.circleMode = 'crown';
    } else if (formation === 'whip-cross') {
      this.targetPressure = [0.25, 0.65, 0.8, 1.0, 0.75, 0.55, 0.4, 0.6, 0.85, 0.5];
      this.swingMode = 'whip';
      this.wiggleMode = 'twist';
      this.circleMode = 'spin';
      this.chaseMode = 'center-out';
    } else if (formation === 'aquatree') {
      // Classic Canal City inter-show illuminated Aqua Tree
      this.targetPressure = [0.0, 0.55, 0.65, 0.0, 0.75, 0.75, 0.85, 0.0, 0.0, 0.85];
      this.fanStyle = 'peacock';
      this.circleMode = 'crown';
      this.chaseMode = 'all';
    }
  }

  getTotalFlow(): number {
    if (this.venue === 'shatin-ntp') {
      return this.shatinEngine.getTotalFlow();
    }
    if (this.venue === 'tung-chung') {
      return this.tungChungEngine.getTotalFlow();
    }
    if (this.venue === 'tat-tung') {
      return this.tatTungEngine.getTotalFlow();
    }
    if (this.venue === 'neyagawa') {
      return this.neyagawaEngine.getTotalFlow();
    }
    if (this.venue === 'ogimachi') {
      return this.ogimachiEngine.getTotalFlow();
    }
    let sum = 0;
    for (let i = 0; i < BANK_COUNT; i++) sum += this.currentPressure[i];
    return Math.min(1, sum / 5.4);
  }

  getTungChungActiveJets(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.venue === 'tung-chung' ? this.tungChungEngine.getActiveJetPoints() : [];
  }

  getNeyagawaActiveJets(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.venue === 'neyagawa' ? this.neyagawaEngine.getActiveJetPoints() : [];
  }

  getOgimachiActiveJets(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.venue === 'ogimachi' ? this.ogimachiEngine.getActiveJetPoints() : [];
  }

  private evalWiggleTilt(index: number, t: number): number {
    const s = this.chaseSpeed;
    const isPrimary = index < WIGGLE_PRIMARY_COUNT;
    const secIdx = index - WIGGLE_PRIMARY_COUNT;
    if (this.wiggleMode === 'mirror') {
      if (!isPrimary && secIdx === 2) {
        return Math.sin(t * 13.8 * s) * 0.12;
      }
      const side = isPrimary
        ? index < 3 ? -1 : 1
        : secIdx < 2 ? -1 : 1;
      const pairIdx = isPrimary
        ? Math.min(index, WIGGLE_PRIMARY_COUNT - 1 - index)
        : Math.min(secIdx, WIGGLE_SECONDARY_COUNT - 1 - secIdx);
      return side * Math.sin(t * 13.8 * s + pairIdx * 0.36) * 0.18;
    }
    if (this.wiggleMode === 'twist') {
      const sign = index % 2 === 0 ? 1 : -1;
      return sign * Math.sin(t * 14.2 * s + index * 0.35) * 0.185;
    }
    // 'wave' (default — authentic Canal City __xQgvgZaLs @ 2:01–2:07):
    // Rapid planar L↔R S-wave whips with subtle organic variation; staggered secondary weave counter-phase
    if (isPrimary) {
      const phase = index * 0.42 + Math.sin(index * 2.1) * 0.18;
      const amp = 0.165 * (0.93 + 0.14 * (((index * 37) % 5) / 4));
      return Math.sin(t * 13.4 * s + phase) * amp;
    }
    return Math.sin(t * 13.4 * s + (secIdx + 0.5) * 0.42 + Math.PI * 0.88) * 0.155;
  }

  private evalWiggleLean(index: number, t: number): number {
    const s = this.chaseSpeed;
    if (this.wiggleMode === 'twist') {
      return 0.03 + Math.cos(t * 6.8 * s + index * 0.9) * 0.055;
    }
    // Nearly planar L↔R oscillation with gentle slow organic Z-drift (no top quadrature loop)
    return 0.03 + Math.sin(t * 2.1 * s + index * 1.1) * 0.018;
  }

  private getCircleMultiplier(localIdx: number, time: number): number {
    const sideIdx = Math.floor(localIdx / CIRCLE_PER_SIDE);
    const inSide = localIdx % CIRCLE_PER_SIDE;
    const isInner = inSide >= CIRCLE_OUTER_PER_SIDE;
    const count = isInner ? CIRCLE_INNER_PER_SIDE : CIRCLE_OUTER_PER_SIDE;
    const ringIdx = isInner ? inSide - CIRCLE_OUTER_PER_SIDE : inSide;
    const ang = (ringIdx / count) * Math.PI * 2 + (isInner ? Math.PI / 4 : 0);
    const dir = sideIdx === 0 ? 1 : -1;
    const s = this.chaseSpeed;

    if (this.circleMode === 'spin') {
      if (isInner) {
        return 0.52 + 0.48 * Math.pow(0.5 + 0.5 * Math.cos(ang + dir * time * 2.6 * s), 1.6);
      }
      return 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.cos(ang - dir * time * 3.8 * s), 2.1);
    }
    if (this.circleMode === 'spiral') {
      return (
        0.24 +
        0.76 *
          Math.pow(0.5 + 0.5 * Math.sin(ang * 2 - dir * time * 4.2 * s + (isInner ? 1.5 : 0)), 1.5)
      );
    }
    if (this.circleMode === 'bloom') {
      const wave = Math.sin(time * 2.9 * s - (isInner ? 0 : 1.35));
      return 0.32 + 0.68 * Math.pow(0.5 + 0.5 * wave, 1.35);
    }
    // 'crown': tall luminous concentric rings on both sides with subtle undulating shimmer
    if (isInner) {
      return 0.88 + 0.12 * Math.cos(time * 2.0 * s + ang * 2);
    }
    return 0.86 + 0.14 * Math.sin(time * 2.3 * s + ang * 3);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: THREE.Color,
    size: number,
    life: number,
    drag: number,
    canRipple: boolean,
    opacity = 0.88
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
    this.pAlpha[i] = opacity;
    this.pAge[i] = 0;
    this.pLife[i] = life;
    this.pDrag[i] = drag;
    this.pOpacity[i] = opacity;
    this.pAngle[i] = Math.random() * Math.PI * 2;
    this.pCanRipple[i] = canRipple ? 1 : 0;
  }

  private spawnPeacockFan(nozzle: NozzleNode, pressure: number, colorHex: string): void {
    this.tempColor.set(colorHex);
    if (this.dayFactor > 0.35) {
      this.tempColor2.set('#eef9ff');
      this.tempColor.lerp(this.tempColor2, 0.55);
    }

    // 13 discrete parabolic finger jets splayed across flat front fan plane (1F canopy height)
    const fingers = 13;
    const speed = (4.2 + pressure * 8.0) * Math.min(1.2, this.masterPressure);
    for (let f = 0; f < fingers; f++) {
      const ang = ((f / (fingers - 1)) - 0.5) * 1.55;
      const vx = Math.sin(ang) * speed * 0.72;
      const vy = Math.cos(ang * 0.75) * speed;
      const vz = -0.7 + (Math.random() - 0.5) * 0.2;
      this.spawnParticle(
        nozzle.pos.x + Math.sin(ang) * 0.08,
        0.1,
        nozzle.pos.z,
        vx,
        vy,
        vz,
        this.tempColor,
        0.52,
        0.95,
        0.18,
        f === 4
      );
    }
  }

  private getChaseMultiplier(colIdx: number, rowIdx: number, count: number, time: number): number {
    if (this.chaseMode === 'all') return 1.0;
    const norm = colIdx / Math.max(1, count - 1);
    const phase = (time * this.chaseSpeed * 0.82) % 1;
    const rowLag = rowIdx * 0.14;

    if (this.chaseMode === 'wave') {
      const primary = 0.5 + 0.5 * Math.sin(norm * Math.PI * 2.35 - time * 2.85 * this.chaseSpeed + rowIdx * 1.15);
      const secondary = 0.5 + 0.5 * Math.cos(norm * Math.PI * 5.4 + time * 1.75 * this.chaseSpeed - rowIdx * 0.72);
      return THREE.MathUtils.clamp(0.24 + 0.52 * primary + 0.24 * secondary, 0.22, 1.0);
    }
    if (this.chaseMode === 'ltr') {
      const p = (phase - rowLag + 1) % 1;
      const d = Math.min(Math.abs(norm - p), 1 - Math.abs(norm - p));
      return 0.18 + 0.82 * Math.exp(-(d * d) / (2 * 0.14 * 0.14));
    }
    if (this.chaseMode === 'rtl') {
      const p = (phase - rowLag + 1) % 1;
      const d = Math.min(Math.abs(1 - norm - p), 1 - Math.abs(1 - norm - p));
      return 0.18 + 0.82 * Math.exp(-(d * d) / (2 * 0.14 * 0.14));
    }
    if (this.chaseMode === 'center-out') {
      const dc = Math.abs(norm - 0.5) * 2;
      const p = (phase - rowLag + 1) % 1;
      const d = Math.min(Math.abs(dc - p), 1 - Math.abs(dc - p));
      return 0.18 + 0.82 * Math.exp(-(d * d) / (2 * 0.18 * 0.18));
    }
    const flip = Math.floor(time * this.chaseSpeed * 1.55) % 2;
    return (colIdx + rowIdx) % 2 === flip ? 1.0 : 0.22;
  }

  update(dt: number, time: number, _beatPhase: number): void {
    if (this.venue === 'shatin-ntp') {
      this.shatinEngine.update(dt, time, _beatPhase);
      return;
    }
    if (this.venue === 'tung-chung') {
      this.tungChungEngine.update(dt, time, _beatPhase);
      return;
    }
    if (this.venue === 'tat-tung') {
      this.tatTungEngine.update(dt, time, _beatPhase);
      return;
    }
    if (this.venue === 'neyagawa') {
      this.neyagawaEngine.update(dt, time, _beatPhase);
      return;
    }
    if (this.venue === 'ogimachi') {
      this.ogimachiEngine.update(dt, time, _beatPhase);
      return;
    }
    const safeDt = Math.min(0.05, dt);
    this.rippleCooldown = Math.max(0, this.rippleCooldown - safeDt);
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    // Repeating rhythmic punch while Bank 1 (Punch) is held
    if (this.targetPressure[0] > 0.5) {
      this.punchHoldCooldown -= safeDt;
      if (this.punchHoldCooldown <= 0) {
        this.firePunch(this.punchPattern, this.targetPressure[0]);
        this.punchHoldCooldown = 0.52;
      }
    }

    // Smooth rate-limited hydraulic valve slew per bank (punch stays responsive; hydraulic banks rise gracefully)
    const expAttackRates = [14.0, 3.4, 3.2, 3.2, 3.2, 2.8, 2.8, 3.0, 3.4, 3.0];
    const expDecayRates = [7.0, 3.8, 3.6, 3.4, 3.4, 3.0, 3.0, 3.2, 3.6, 3.4];
    const maxAttackSlew = [3.8, 0.78, 0.65, 0.72, 0.68, 0.55, 0.58, 0.62, 0.76, 0.68];
    const maxDecaySlew = [2.4, 0.95, 0.85, 0.9, 0.85, 0.72, 0.72, 0.78, 0.92, 0.85];

    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankPulseBoost[i] = Math.max(0, this.bankPulseBoost[i] - safeDt * 0.95);
      const climaxAdd =
        this.climaxTimer > 0 ? (i === 0 || i === 5 || i === 7 || i === 9 ? 0.95 : 0.82) : 0;
      const target = Math.min(1.15, Math.max(this.targetPressure[i], this.bankPulseBoost[i], climaxAdd));
      const cur = this.currentPressure[i];
      const isRising = target > cur;
      const expRate = isRising ? expAttackRates[i] : expDecayRates[i];
      const alpha = 1 - Math.exp(-safeDt * expRate);
      const desiredDelta = (target - cur) * alpha;
      const clampedDelta = THREE.MathUtils.clamp(
        desiredDelta,
        -maxDecaySlew[i] * safeDt,
        maxAttackSlew[i] * safeDt
      );
      this.currentPressure[i] = THREE.MathUtils.clamp(cur + clampedDelta, 0, 1.15);
    }

    const pal = this.getPalette();
    const strobeGain = this.strobeEnabled ? (Math.sin(time * 28) > 0 ? 1.2 : 0.25) : 1.0;

    // Update all 144 submerged spotlight rings
    for (let idx = 0; idx < this.nozzles.length; idx++) {
      const n = this.nozzles[idx];
      if (n.burstTimer > 0) n.burstTimer = Math.max(0, n.burstTimer - safeDt);
      const bankP = Math.max(this.currentPressure[n.bankIndex], n.burstTimer > 0 ? 0.95 : 0);
      const effectiveP = bankP * this.masterPressure;

      let colorHex = pal.colors[n.bankIndex % 3];
      if (this.paletteId === 'prism') {
        const hue = ((n.pos.x + 15) / 30 + time * 0.14) % 1;
        this.tempColor.setHSL(hue, 0.88, 0.6);
        colorHex = `#${this.tempColor.getHexString()}`;
      } else if (n.localIndex % 2 === 1 && n.bankIndex !== 6) {
        colorHex = pal.colors[(n.bankIndex + 1) % 3];
      }

      if (effectiveP > 0.04) {
        this.tempColor2.set('#d8f6ff');
        this.tempColor
          .set(colorHex)
          .lerp(this.tempColor2, 0.25)
          .multiplyScalar(Math.min(1.4, (0.55 + effectiveP * 0.9) * strobeGain));
      } else {
        this.tempColor.set(this.dayFactor > 0.5 ? '#3e8e9c' : '#1f505e');
      }
      this.ledRingMesh.setColorAt(idx, this.tempColor);
    }
    if (this.ledRingMesh.instanceColor) {
      this.ledRingMesh.instanceColor.needsUpdate = true;
    }

    // --- 1. Update Strong Punch Shooter Explosive Slugs ---
    for (let i = 0; i < this.punchSlugs.length; i++) {
      const slug = this.punchSlugs[i];
      const n = this.punchNozzles[i];
      if (slug.active) {
        if (slug.delay > 0) {
          slug.delay -= safeDt;
        } else {
          slug.age += safeDt;
          slug.velY += GRAVITY * 1.15 * safeDt;
          slug.height += slug.velY * safeDt;
          slug.boilAge += safeDt;

          if (slug.height <= 0.15 && slug.age > 0.25) {
            slug.active = false;
            slug.mesh.visible = false;
            this.waterSurface.addRipple(n.pos.x, n.pos.z, 1.35);
          } else {
            slug.mesh.visible = true;
            const hClamped = Math.max(0.2, Math.min(slug.maxHeight, slug.height));
            const widthPulse = 0.95 + Math.max(0, slug.velY / 32) * 0.35;
            slug.mesh.scale.set(widthPulse, hClamped, widthPulse);
            slug.mat.uniforms.uTime.value = time;
            slug.mat.uniforms.uDayFactor.value = this.dayFactor;
            (slug.mat.uniforms.uColor.value as THREE.Color).copy(slug.color);
            const lifeAlpha = slug.velY > 0 ? 0.94 : Math.max(0, 0.94 - (-slug.velY / 18) * 0.72);
            slug.mat.uniforms.uAlpha.value = lifeAlpha;

            // Spawn dense aerated fallout mist from the falling upper slug
            if (Math.random() < 0.75) {
              this.tempColor.set('#f2f9ff');
              if (this.dayFactor < 0.5) this.tempColor.lerp(slug.color, 0.35);
              this.spawnParticle(
                n.pos.x + (Math.random() - 0.5) * 0.55,
                hClamped * (0.65 + Math.random() * 0.35),
                n.pos.z + (Math.random() - 0.5) * 0.55,
                (Math.random() - 0.5) * 1.8,
                slug.velY * 0.35 + (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 1.8,
                this.tempColor,
                0.82,
                0.65,
                0.35,
                true
              );
            }
          }

          // Expanding frothy turbulent boil ring at surface eruption point
          if (slug.boilAge < 0.85) {
            slug.boilMesh.visible = true;
            const bt = slug.boilAge / 0.85;
            slug.boilMesh.scale.setScalar(0.85 + bt * 1.45);
            slug.boilMat.uniforms.uAlpha.value = (1 - bt) * 0.82;
            slug.boilMat.uniforms.uTime.value = time;
            slug.boilMat.uniforms.uDayFactor.value = this.dayFactor;
            (slug.boilMat.uniforms.uColor.value as THREE.Color).copy(slug.color);
          } else {
            slug.boilMesh.visible = false;
          }
        }
      } else {
        slug.mesh.visible = false;
        slug.boilMesh.visible = false;
      }
    }

    // --- 2. Update 12 Front Fan Nozzles (V-Fan Sheets & Peacock Fingers) ---
    const fanBaseP = this.currentPressure[1] * this.masterPressure;
    for (let i = 0; i < this.fanNozzles.length; i++) {
      const n = this.fanNozzles[i];
      const p = Math.max(fanBaseP, n.burstTimer > 0 ? 0.95 : 0);
      const mesh = this.fanSheetMeshes[i];
      const mat = this.fanSheetMats[i];

      const isPeacock = this.fanStyle === 'peacock' || (this.fanStyle === 'dual' && i % 2 === 1);
      const colorHex = pal.colors[(i + 1) % 3];

      if (p < 0.04) {
        mesh.visible = false;
        continue;
      }

      if (isPeacock) {
        mesh.visible = false;
        this.spawnPeacockFan(n, p, colorHex);
      } else {
        mesh.visible = true;
        mat.uniforms.uTime.value = time;
        mat.uniforms.uIntensity.value = Math.min(1.05, p * strobeGain);
        mat.uniforms.uDayFactor.value = this.dayFactor;
        (mat.uniforms.uColor.value as THREE.Color).set(colorHex);
      }
    }

    // --- 3, 6 & 10. Update 36 Straight Matrix Columns + 3 Super Geysers + 32 Twin Side Circle Crown Jets ---
    const matrixP = this.currentPressure[2] * this.masterPressure;
    const geyserP = this.currentPressure[5] * this.masterPressure;
    const circleP = this.currentPressure[9] * this.masterPressure;
    const colsPerRow = this.matrixColsPerRow;
    for (let i = 0; i < this.columnNozzles.length; i++) {
      const n = this.columnNozzles[i];
      const mesh = this.columnMeshes[i];
      const mat = this.columnMats[i];
      const isGeyser = n.bank === 'geyser';
      const isCircle = n.bank === 'circle';
      const isInnerCircle = isCircle && (n.localIndex % CIRCLE_PER_SIDE) >= CIRCLE_OUTER_PER_SIDE;

      let p: number;
      let maxH: number;
      let rowIdx = 1;
      if (isGeyser) {
        p = Math.max(geyserP, n.burstTimer > 0 ? 0.95 : 0);
        if (p < 0.04) {
          mesh.visible = false;
          continue;
        }
        maxH = n.localIndex === 1 ? 25.5 : 18.0;
      } else if (isCircle) {
        const targetP = Math.max(
          circleP * this.getCircleMultiplier(n.localIndex, time),
          n.burstTimer > 0 ? 0.9 : 0
        );
        const curLevel = this.circleNozzleLevels[n.localIndex];
        const slewRate = targetP > curLevel ? 3.6 : 4.0;
        const nextLevel = THREE.MathUtils.lerp(curLevel, targetP, 1 - Math.exp(-safeDt * slewRate));
        this.circleNozzleLevels[n.localIndex] = nextLevel < 0.004 && targetP === 0 ? 0 : nextLevel;
        p = this.circleNozzleLevels[n.localIndex];
        if (p < 0.025) {
          mesh.visible = false;
          continue;
        }
        maxH = isInnerCircle ? 16.4 : 19.2;
      } else {
        rowIdx = n.localIndex >= colsPerRow ? 1 : 0;
        const colIdx = n.localIndex % colsPerRow;
        const targetP = Math.max(
          matrixP * this.getChaseMultiplier(colIdx, rowIdx, colsPerRow, time),
          n.burstTimer > 0 ? 0.82 : 0
        );
        const curLevel = this.matrixNozzleLevels[n.localIndex];
        const slewRate = targetP > curLevel ? 3.8 : 4.2;
        const nextLevel = THREE.MathUtils.lerp(curLevel, targetP, 1 - Math.exp(-safeDt * slewRate));
        this.matrixNozzleLevels[n.localIndex] = nextLevel < 0.004 && targetP === 0 ? 0 : nextLevel;
        p = this.matrixNozzleLevels[n.localIndex];
        if (p < 0.025) {
          mesh.visible = false;
          continue;
        }
        maxH = rowIdx === 0 ? this.matrixFrontMaxH[colIdx] : this.matrixRearMaxH[colIdx];
      }

      const h = Math.max(0.25, p * maxH);
      mesh.visible = true;
      mesh.scale.set(1, 1, 1);

      mat.uniforms.uTime.value = time;
      mat.uniforms.uIntensity.value = Math.min(1.0, p * strobeGain);
      mat.uniforms.uDayFactor.value = this.dayFactor;
      mat.uniforms.uHeight.value = h;
      if (isGeyser) {
        mat.uniforms.uRadius.value = n.localIndex === 1 ? 1.75 : 1.35;
        mat.uniforms.uCrownScale.value = 1.4;
      } else if (isCircle) {
        mat.uniforms.uRadius.value = isInnerCircle ? 1.04 + p * 0.28 : 1.0 + p * 0.28;
        mat.uniforms.uCrownScale.value = 1.25;
      } else if (rowIdx === 0) {
        mat.uniforms.uRadius.value = 0.78 + p * 0.2;
        mat.uniforms.uCrownScale.value = 1.15;
      } else {
        mat.uniforms.uRadius.value = 0.72 + p * 0.22;
        mat.uniforms.uCrownScale.value = 1.0;
      }
      if (isCircle) {
        (mat.uniforms.uColor.value as THREE.Color)
          .set(pal.colors[isInnerCircle ? 2 : 0])
          .lerp(this.tempColor2.set('#e2f9ff'), 0.35);
      } else {
        (mat.uniforms.uColor.value as THREE.Color).set(pal.colors[i % 3]);
      }

      // Lacy multi-droplet spray plumes + cascading rain shimmer + surface splash droplets
      if (p > 0.08) {
        this.tempColor.set('#f4fbff');
        if (this.dayFactor < 0.5) {
          this.tempColor.lerp(mat.uniforms.uColor.value as THREE.Color, 0.18);
        }

        if (isCircle) {
          // Twin side Circle Crown frothy crest plumes matching towering 19m reference columns
          const crownDrops = p > 0.55 ? 2 : 1;
          for (let k = 0; k < crownDrops; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * 0.16;
            const outSpeed = 0.45 + Math.random() * 0.78;
            this.spawnParticle(
              n.pos.x + Math.cos(ang) * spread,
              h * (0.86 + Math.random() * 0.15),
              n.pos.z + Math.sin(ang) * spread,
              Math.cos(ang) * outSpeed,
              0.7 + Math.random() * 1.4,
              Math.sin(ang) * outSpeed,
              this.tempColor,
              0.46 + Math.random() * 0.34,
              0.85 + Math.min(1.0, h * 0.06),
              0.18,
              Math.random() < 0.25,
              0.8
            );
          }
          if (Math.random() < 0.28 * p) {
            const bAng = Math.random() * Math.PI * 2;
            this.spawnParticle(
              n.pos.x + Math.cos(bAng) * 0.24,
              0.14 + Math.random() * 0.3,
              n.pos.z + Math.sin(bAng) * 0.24,
              Math.cos(bAng) * 0.65,
              1.1 + Math.random() * 1.3,
              Math.sin(bAng) * 0.65,
              this.tempColor,
              0.48 + Math.random() * 0.32,
              0.45 + Math.random() * 0.25,
              0.4,
              false,
              0.52
            );
          }
        } else if (!isGeyser && rowIdx === 0) {
          const plumeDrops = p > 0.65 ? 3 : p > 0.3 ? 2 : 1;
          for (let k = 0; k < plumeDrops; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * 0.16;
            const outSpeed = 0.75 + Math.random() * 1.1;
            this.spawnParticle(
              n.pos.x + Math.cos(ang) * spread,
              h * (0.82 + Math.random() * 0.2),
              n.pos.z + Math.sin(ang) * spread,
              Math.cos(ang) * outSpeed,
              1.3 + Math.random() * 1.7,
              Math.sin(ang) * outSpeed,
              this.tempColor,
              0.52 + Math.random() * 0.42,
              0.52 + Math.random() * 0.3,
              0.28,
              true,
              0.8
            );
          }

          if (Math.random() < 0.55 * p) {
            this.spawnParticle(
              n.pos.x + (Math.random() - 0.5) * 0.42,
              0.18 + Math.random() * 0.45,
              n.pos.z + (Math.random() - 0.5) * 0.42,
              (Math.random() - 0.5) * 1.2,
              0.4 + Math.random() * 0.8,
              (Math.random() - 0.5) * 1.2,
              this.tempColor,
              1.05 + Math.random() * 0.5,
              0.65 + Math.random() * 0.3,
              1.1,
              false,
              0.26
            );
          }
        } else {
          const crestCount = isGeyser ? 3 : p > 0.55 ? 2 : Math.random() < p * 1.5 ? 2 : 1;
          for (let k = 0; k < crestCount; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * (isGeyser ? 0.24 : 0.14);
            const outSpeed = 0.45 + Math.random() * 0.8;
            this.spawnParticle(
              n.pos.x + Math.cos(ang) * spread,
              h * (0.86 + Math.random() * 0.16),
              n.pos.z + Math.sin(ang) * spread,
              Math.cos(ang) * outSpeed,
              0.6 + Math.random() * 1.5,
              Math.sin(ang) * outSpeed,
              this.tempColor,
              isGeyser ? 0.95 : 0.48 + Math.random() * 0.38,
              0.95 + Math.min(1.25, h * 0.072),
              0.14,
              true,
              0.86
            );
          }

          if (Math.random() < (isGeyser ? 0.95 : 0.65 * p)) {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * (isGeyser ? 0.28 : 0.14);
            const outSpeed = 0.25 + Math.random() * 0.43;
            this.spawnParticle(
              n.pos.x + Math.cos(ang) * spread,
              h * (0.32 + Math.random() * 0.54),
              n.pos.z + Math.sin(ang) * spread,
              Math.cos(ang) * outSpeed,
              -0.8 + Math.random() * 1.4,
              Math.sin(ang) * outSpeed,
              this.tempColor,
              isGeyser ? 0.85 : 0.4 + Math.random() * 0.32,
              0.65 + Math.random() * 0.42,
              0.22,
              false,
              0.56
            );
          }

          if (Math.random() < (isGeyser ? 0.9 : 0.4 * p)) {
            const ang = Math.random() * Math.PI * 2;
            const rOff = Math.random() * 0.32;
            const outSpeed = 0.65 + Math.random() * 1.0;
            this.spawnParticle(
              n.pos.x + Math.cos(ang) * rOff,
              0.1,
              n.pos.z + Math.sin(ang) * rOff,
              Math.cos(ang) * outSpeed,
              1.4 + Math.random() * 1.9,
              Math.sin(ang) * outSpeed,
              this.tempColor,
              0.38 + Math.random() * 0.26,
              0.42 + Math.random() * 0.24,
              0.3,
              false,
              0.72
            );
          }
        }
      }
    }

    // --- 4. Update 12 Swing Whip S-Curve Trails & Black Articulating Barrels ---
    const swingP = this.currentPressure[3] * this.masterPressure;
    const SWING_STEP = 1 / 60;
    this.swingSampleAccum += safeDt;
    let subSteps = 0;
    while (this.swingSampleAccum >= SWING_STEP && subSteps < 4) {
      this.swingSampleAccum -= SWING_STEP;
      subSteps++;
    }
    if (subSteps === 4 && this.swingSampleAccum > SWING_STEP) {
      this.swingSampleAccum = 0;
    }

    for (let i = 0; i < this.swingNozzles.length; i++) {
      const n = this.swingNozzles[i];
      const frac = i / 11;
      const side = i < 6 ? -1 : 1;
      const p = Math.max(swingP, n.burstTimer > 0 ? 0.95 : 0);
      const trail = this.swingTrails[i];
      const ribbonMesh = this.swingRibbonMeshes[i];
      const ribbonMat = this.swingRibbonMats[i];

      const stepsToRun = Math.max(0, subSteps);
      for (let st = 0; st < stepsToRun; st++) {
        const subT = time - (stepsToRun - 1 - st) * SWING_STEP;
        if (this.swingMode === 'manual') {
          n.targetYaw = this.manualAim * 0.9;
          n.targetPitch = 0.42;
        } else if (this.swingMode === 'whip') {
          // Graceful continuous sinusoidal S-curves weaving across the canal
          n.targetYaw = Math.sin(subT * 2.65 * this.chaseSpeed + i * 0.48) * 0.58;
          n.targetPitch = 0.42 + Math.cos(subT * 1.45 * this.chaseSpeed + i * 0.3) * 0.12;
        } else if (this.swingMode === 'cross') {
          n.targetYaw = -side * (0.68 + Math.sin(subT * 1.35 * this.chaseSpeed + (frac - 0.5) * 2) * 0.16);
          n.targetPitch = 0.52;
        } else if (this.swingMode === 'fan') {
          n.targetYaw = (frac - 0.5) * 1.05 + Math.sin(subT * 1.5 * this.chaseSpeed) * 0.24;
          n.targetPitch = 0.44;
        } else {
          n.targetYaw = Math.sin(subT * 2.1 * this.chaseSpeed + i * 0.55) * 0.65;
          n.targetPitch = 0.45;
        }

        n.yaw = THREE.MathUtils.lerp(n.yaw, n.targetYaw, Math.min(1, SWING_STEP * 14));
        n.pitch = THREE.MathUtils.lerp(n.pitch, n.targetPitch, Math.min(1, SWING_STEP * 14));

        // Advance existing trail nodes smoothly under gravity
        for (let s = SWING_TRAIL_LEN - 1; s >= 1; s--) {
          const prev = trail[s - 1];
          const cur = trail[s];
          cur.x = prev.x + prev.vx * SWING_STEP;
          cur.y = prev.y + prev.vy * SWING_STEP;
          cur.z = prev.z + prev.vz * SWING_STEP;
          cur.vx = prev.vx * 0.994;
          cur.vy = prev.vy + GRAVITY * SWING_STEP;
          cur.vz = prev.vz * 0.994;
          cur.life = prev.life;
        }

        // Emit fresh node at nozzle barrel tip
        if (p > 0.05) {
          const speed = 13.5 + p * 6.5;
          const sinP = Math.sin(n.pitch);
          const cosP = Math.cos(n.pitch);
          const dirX = Math.sin(n.yaw) * sinP * 1.15;
          const dirY = cosP;
          const dirZ = -Math.cos(n.yaw) * sinP * 0.45;
          trail[0] = {
            x: n.pos.x + dirX * 0.4,
            y: 0.42,
            z: n.pos.z + dirZ * 0.4,
            vx: dirX * speed,
            vy: dirY * speed,
            vz: dirZ * speed,
            life: 1,
          };
        } else {
          trail[0] = { x: n.pos.x, y: -12, z: n.pos.z, vx: 0, vy: 0, vz: 0, life: 0 };
        }
      }

      // Update protruding black articulated barrel transform
      this.dummy.position.set(n.pos.x, -0.05, n.pos.z);
      this.dummy.rotation.set(n.pitch * 0.85, n.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.swingBarrelMesh.setMatrixAt(i, this.dummy.matrix);

      if (p > 0.04 || trail[SWING_TRAIL_LEN - 1].life > 0) {
        let anyAlive = false;
        const posAttr = ribbonMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let s = 0; s < SWING_TRAIL_LEN; s++) {
          const nd = trail[s];
          if (nd.life > 0 && nd.y > -0.2) anyAlive = true;
          const hw = nd.life > 0 ? 0.075 + (s / SWING_TRAIL_LEN) * 0.055 : 0;
          posAttr.setXYZ(s * 2, nd.x - hw, nd.y, nd.z - hw * 0.5);
          posAttr.setXYZ(s * 2 + 1, nd.x + hw, nd.y, nd.z + hw * 0.5);
        }
        posAttr.needsUpdate = true;
        ribbonMesh.visible = anyAlive;
        ribbonMat.uniforms.uOpacity.value = Math.min(0.88, p * 0.86 * strobeGain);
        ribbonMat.uniforms.uDayFactor.value = this.dayFactor;
        (ribbonMat.uniforms.uColor.value as THREE.Color).set(pal.colors[(i + 2) % 3]);
      } else {
        ribbonMesh.visible = false;
      }
    }
    this.swingBarrelMesh.instanceMatrix.needsUpdate = true;

    // --- 5. Update 12 Bouquet Ring Parabolic Streams ---
    const ringP = this.currentPressure[4] * this.masterPressure;
    for (let i = 0; i < this.ringNozzles.length; i++) {
      const n = this.ringNozzles[i];
      const mesh = this.ringMeshes[i];
      const mat = this.ringMats[i];
      const p = Math.max(ringP, n.burstTimer > 0 ? 0.95 : 0);

      if (p < 0.04) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mat.uniforms.uOpacity.value = Math.min(0.85, p * 0.82 * strobeGain);
      mat.uniforms.uDayFactor.value = this.dayFactor;
      (mat.uniforms.uColor.value as THREE.Color).set(pal.colors[(i + 1) % 3]);

      const vVert = 4.5 + p * 11.0;
      const vOut = 1.0 + p * 2.6;
      const totalFlight = (2 * vVert) / -GRAVITY;
      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const dirX = Math.cos(n.yaw);
      const dirZ = Math.sin(n.yaw);
      const perpX = -dirZ * 0.075;
      const perpZ = dirX * 0.075;

      for (let s = 0; s <= 16; s++) {
        const t = (s / 16) * totalFlight;
        const px = n.pos.x + dirX * vOut * t;
        const py = Math.max(-0.05, 0.02 + vVert * t + 0.5 * GRAVITY * t * t);
        const pz = n.pos.z + dirZ * vOut * t;
        posAttr.setXYZ(s * 2, px - perpX, py, pz - perpZ);
        posAttr.setXYZ(s * 2 + 1, px + perpX, py, pz + perpZ);
      }
      posAttr.needsUpdate = true;
    }

    // --- 7. Update Rear Water Screen Curtain ---
    const screenP = this.currentPressure[6] * this.masterPressure;
    this.mistCurtainMat.uniforms.uTime.value = time;
    this.mistCurtainMat.uniforms.uIntensity.value = Math.min(1.0, screenP * strobeGain);
    (this.mistCurtainMat.uniforms.uColorA.value as THREE.Color).set(pal.colors[0]);
    (this.mistCurtainMat.uniforms.uColorB.value as THREE.Color).set(pal.colors[1]);

    // --- 8. Update 4 Outer Side Long Arch Cannons (35m Parabolic Bridges) ---
    const archBaseP = this.currentPressure[7] * this.masterPressure;
    const altSideIdx = Math.floor((time * Math.max(0.5, this.chaseSpeed)) / 3.2) % 2;

    for (let i = 0; i < this.archNozzles.length; i++) {
      const n = this.archNozzles[i];
      const isLeft = i < 2;
      let modeGate = 1.0;
      if (this.archMode === 'left') modeGate = isLeft ? 1.0 : 0.0;
      else if (this.archMode === 'right') modeGate = !isLeft ? 1.0 : 0.0;
      else if (this.archMode === 'alternate') {
        modeGate = (isLeft ? altSideIdx === 0 : altSideIdx === 1) ? 1.0 : 0.0;
      }

      const rawP = Math.max(archBaseP * modeGate, n.burstTimer > 0 ? 0.95 : 0);
      const isActive = rawP > 0.05;
      const targetProg = isActive ? Math.min(1.0, rawP * 1.15) : 0;
      if (this.archProgress[i] < targetProg) {
        this.archProgress[i] = Math.min(targetProg, this.archProgress[i] + safeDt * 0.72);
      } else {
        this.archProgress[i] = Math.max(targetProg, this.archProgress[i] - safeDt * 1.15);
      }

      const prog = this.archProgress[i];
      const mesh = this.archMeshes[i];
      const mat = this.archMats[i];

      const elev =
        this.archMode === 'sweep'
          ? n.pitch + Math.sin(time * 0.95 * this.chaseSpeed + (isLeft ? 0 : Math.PI * 0.35)) * 0.14
          : n.pitch;
      const speed =
        (this.archMode === 'sweep'
          ? 25.8 + Math.cos(time * 0.8 * this.chaseSpeed + i * 0.6) * 1.2
          : 26.4 + (Math.min(1.2, rawP) - 1.0) * 1.8) * Math.min(1.14, 0.8 + this.masterPressure * 0.2);

      // Rotate physical monitor cannon barrel inward toward canal center
      this.dummy.position.set(n.pos.x, -0.05, n.pos.z);
      this.dummy.rotation.set(0, 0, -n.yaw * (Math.PI / 2 - elev));
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.archBarrelMesh.setMatrixAt(i, this.dummy.matrix);

      if (prog <= 0.015) {
        mesh.visible = false;
        continue;
      }

      mesh.visible = true;
      const vx0 = n.yaw * speed * Math.cos(elev);
      const vy0 = speed * Math.sin(elev);
      const vz0 = i % 2 === 0 ? -0.15 : 0.35;
      const startX = n.pos.x + n.yaw * Math.cos(elev) * 1.05;
      const y0 = -0.05 + Math.sin(elev) * 1.05;
      const disc = Math.max(0.01, vy0 * vy0 - 2 * GRAVITY * y0);
      const totalFlight = (-vy0 - Math.sqrt(disc)) / GRAVITY;

      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const normAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;

      for (let s = 0; s <= ARCH_SEGS; s++) {
        const u = s / ARCH_SEGS;
        const t = u * totalFlight;
        const cx = startX + vx0 * t;
        const cy = Math.max(-0.08, y0 + vy0 * t + 0.5 * GRAVITY * t * t);
        const cz = n.pos.z + vz0 * t;

        const vyT = vy0 + GRAVITY * t;
        const tLen = Math.max(0.001, Math.hypot(vx0, vyT, vz0));
        const tx = vx0 / tLen;
        const ty = vyT / tLen;
        const tz = vz0 / tLen;

        let u1x = -ty;
        let u1y = tx;
        let u1z = 0;
        const u1Len = Math.hypot(u1x, u1y);
        if (u1Len < 0.001) {
          u1x = 1;
          u1y = 0;
        } else {
          u1x /= u1Len;
          u1y /= u1Len;
        }
        // u2 = T x u1
        const u2x = ty * u1z - tz * u1y;
        const u2y = tz * u1x - tx * u1z;
        const u2z = tx * u1y - ty * u1x;

        const rad = (0.14 + u * 0.28) * (0.78 + Math.min(1.15, rawP) * 0.24);

        for (let k = 0; k < ARCH_SIDES; k++) {
          const ang = (k / ARCH_SIDES) * Math.PI * 2;
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          const nx = c * u1x + sn * u2x;
          const ny = c * u1y + sn * u2y;
          const nz = c * u1z + sn * u2z;

          const base = (s * ARCH_SIDES + k) * 3;
          posArr[base] = cx + nx * rad;
          posArr[base + 1] = cy + ny * rad;
          posArr[base + 2] = cz + nz * rad;
          normArr[base] = nx;
          normArr[base + 1] = ny;
          normArr[base + 2] = nz;
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;

      const archColorHex = pal.colors[(i + 1) % 3];
      mat.uniforms.uTime.value = time;
      mat.uniforms.uProgress.value = prog;
      mat.uniforms.uAlpha.value = Math.min(0.92, Math.max(0.18, rawP) * 0.9 * strobeGain);
      mat.uniforms.uDayFactor.value = this.dayFactor;
      (mat.uniforms.uColor.value as THREE.Color).set(archColorHex);

      // Feathered gravity rain curtain & mist beneath the flying water bridge
      if (isActive && Math.random() < 0.72) {
        const uDrop = 0.26 + Math.random() * Math.max(0.05, prog - 0.28);
        const tDrop = uDrop * totalFlight;
        const dx = startX + vx0 * tDrop;
        const dy = y0 + vy0 * tDrop + 0.5 * GRAVITY * tDrop * tDrop;
        const dz = n.pos.z + vz0 * tDrop;

        this.tempColor.set('#eaf7ff');
        if (this.dayFactor < 0.45 && uDrop < 0.6) {
          this.tempColor.lerp(this.tempColor2.set(archColorHex), 0.35);
        }
        this.spawnParticle(
          dx + (Math.random() - 0.5) * 0.5,
          dy - 0.15,
          dz + (Math.random() - 0.5) * 0.5,
          vx0 * 0.18 + (Math.random() - 0.5) * 1.4,
          -1.8 - Math.random() * 2.5,
          (Math.random() - 0.5) * 1.4,
          this.tempColor,
          0.74,
          1.25,
          0.42,
          false
        );
      }

      // Splash plume + ripples where the 35m arch impacts the opposite side of the canal
      if (prog > 0.88 && isActive) {
        const landX = startX + vx0 * totalFlight;
        const landZ = n.pos.z + vz0 * totalFlight;
        if (Math.random() < 0.6) {
          this.tempColor.set('#f2faff');
          if (this.dayFactor < 0.4) this.tempColor.lerp(this.tempColor2.set(archColorHex), 0.28);
          this.spawnParticle(
            landX + (Math.random() - 0.5) * 1.2,
            0.25,
            landZ + (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 3.8,
            3.2 + Math.random() * 3.4,
            (Math.random() - 0.5) * 3.8,
            this.tempColor,
            0.88,
            0.78,
            0.48,
            true
          );
        }
        if (this.rippleCooldown <= 0) {
          this.waterSurface.addRipple(landX, landZ, 0.9);
          this.rippleCooldown = 0.08;
        }
      }
    }
    this.archBarrelMesh.instanceMatrix.needsUpdate = true;

    // --- 9. Update 11 Wiggle Fans (6 primary + 5 staggered secondary cylindrical ballistic S-wave whips) ---
    const wiggleP = this.currentPressure[8] * this.masterPressure;
    const mScale = Math.min(1.16, this.masterPressure);
    const absG = -GRAVITY;
    const kDrag = 2.85;
    const cl = this.wiggleCenterline;

    for (let i = 0; i < this.wiggleNozzles.length; i++) {
      const n = this.wiggleNozzles[i];
      const isPrimary = i < WIGGLE_PRIMARY_COUNT;
      const mesh = this.wiggleMeshes[i];
      const mat = this.wiggleMats[i];
      const p = Math.max(wiggleP, n.burstTimer > 0 ? 0.95 : 0);

      // Evaluate live nozzle pose & orient articulated metallic cylindrical whip barrel
      const tilt0 = this.evalWiggleTilt(i, time);
      const lean0 = this.evalWiggleLean(i, time);
      n.yaw = 0;
      n.pitch = tilt0;
      this.dirVec.set(Math.sin(tilt0), Math.cos(tilt0) * Math.cos(lean0), -Math.sin(lean0)).normalize();
      this.dummy.position.set(n.pos.x, n.pos.y, n.pos.z);
      this.dummy.quaternion.setFromUnitVectors(this.upVec, this.dirVec);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.wiggleHeadMesh.setMatrixAt(i, this.dummy.matrix);

      if (p < 0.03) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;

      const speed = (isPrimary ? 5.2 + p * 7.2 : 3.8 + p * 5.6) * mScale;
      const yLaunch = n.pos.y + 0.28;
      const tApex = speed / absG;
      const maxFlight = tApex * 1.06;

      // Pass 1: ballistic centerline with lateral aerodynamic drag
      for (let s = 0; s <= WIGGLE_SEGS; s++) {
        const u = s / WIGGLE_SEGS;
        const tau = u * maxFlight;
        const tLaunch = time - tau;

        const tilt = this.evalWiggleTilt(i, tLaunch);
        const lean = this.evalWiggleLean(i, tLaunch);
        const vx0 = Math.sin(tilt) * speed;
        const vy0 = Math.cos(tilt) * Math.cos(lean) * speed;
        const vz0 = -Math.sin(lean) * speed;
        const dragTime = (1 - Math.exp(-kDrag * tau)) / kDrag;

        const c3 = s * 3;
        cl[c3] = n.pos.x + vx0 * dragTime;
        cl[c3 + 1] = Math.max(-0.04, yLaunch + vy0 * tau - 0.5 * absG * tau * tau);
        cl[c3 + 2] = n.pos.z + vz0 * dragTime;
      }

      const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const normAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute;
      const alphaAttr = mesh.geometry.attributes.aAlpha as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;
      const alphaArr = alphaAttr.array as Float32Array;

      const baseR = isPrimary ? 0.036 : 0.028;
      const rGrow = isPrimary ? 0.022 : 0.016;
      const flareAmp = isPrimary ? 0.036 : 0.024;
      const pGain = 0.78 + Math.min(1.1, p) * 0.24;

      // Pass 2: build non-singular 3D cylindrical water tube around centerline
      for (let s = 0; s <= WIGGLE_SEGS; s++) {
        const u = s / WIGGLE_SEGS;
        const c3 = s * 3;
        const cx = cl[c3];
        const cy = cl[c3 + 1];
        const cz = cl[c3 + 2];

        const sPrev = Math.max(0, s - 1) * 3;
        const sNext = Math.min(WIGGLE_SEGS, s + 1) * 3;
        let tx = cl[sNext] - cl[sPrev];
        let ty = cl[sNext + 1] - cl[sPrev + 1];
        let tz = cl[sNext + 2] - cl[sPrev + 2];
        const tLen = Math.max(0.0001, Math.hypot(tx, ty, tz));
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;

        // Cross tangent with (0, 0, 1) (fallback (1, 0, 0) if near Z axis) — zero vertical singularity
        let u1x: number;
        let u1y: number;
        let u1z: number;
        if (Math.abs(tz) > 0.98) {
          u1x = 0;
          u1y = -tz;
          u1z = ty;
        } else {
          u1x = ty;
          u1y = -tx;
          u1z = 0;
        }
        const u1Len = Math.max(0.0001, Math.hypot(u1x, u1y, u1z));
        u1x /= u1Len;
        u1y /= u1Len;
        u1z /= u1Len;

        const u2x = ty * u1z - tz * u1y;
        const u2y = tz * u1x - tx * u1z;
        const u2z = tx * u1y - ty * u1x;

        const apexFlare = THREE.MathUtils.smoothstep(u, 0.62, 0.92) * flareAmp;
        const tipTaper = 1.0 - THREE.MathUtils.smoothstep(u, 0.78, 1.0) * 0.68;
        const rad = (baseR + u * rGrow + apexFlare) * tipTaper * pGain;
        const segAlpha =
          Math.min(1, p * 1.15) *
          (cy < 0.02 ? 0.2 : 1.0) *
          (1.0 - THREE.MathUtils.smoothstep(u, 0.68, 1.0) * 0.85);

        for (let k = 0; k < WIGGLE_SIDES; k++) {
          const ang = (k / WIGGLE_SIDES) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const nx = ca * u1x + sa * u2x;
          const ny = ca * u1y + sa * u2y;
          const nz = ca * u1z + sa * u2z;

          const idx = s * WIGGLE_SIDES + k;
          const b3 = idx * 3;
          posArr[b3] = cx + nx * rad;
          posArr[b3 + 1] = cy + ny * rad;
          posArr[b3 + 2] = cz + nz * rad;
          normArr[b3] = nx;
          normArr[b3 + 1] = ny;
          normArr[b3 + 2] = nz;
          alphaArr[idx] = segAlpha;
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;

      let wiggleColorHex = pal.colors[(i + 1) % 3];
      if (this.paletteId === 'prism') {
        const hue = ((n.pos.x + 15) / 30 + time * 0.15) % 1;
        this.tempColor.setHSL(hue, 0.88, 0.64);
        wiggleColorHex = `#${this.tempColor.getHexString()}`;
      }
      mat.uniforms.uTime.value = time;
      mat.uniforms.uIntensity.value = Math.min(1.05, p * strobeGain);
      mat.uniforms.uDayFactor.value = this.dayFactor;
      (mat.uniforms.uColor.value as THREE.Color).set(wiggleColorHex);

      // Frothy white whip-crest droplets near apex + occasional pool ripples
      if (p > 0.12) {
        this.tempColor.set('#f4fbff');
        if (this.dayFactor < 0.5) {
          this.tempColor.lerp(mat.uniforms.uColor.value as THREE.Color, 0.18);
        }
        const crestDrops = isPrimary ? 3 : 2;
        for (let k = 0; k < crestDrops; k++) {
          const uDrop = 0.74 + Math.random() * 0.26;
          const sIdx = Math.min(WIGGLE_SEGS, Math.floor(uDrop * WIGGLE_SEGS));
          const c3 = sIdx * 3;
          const sy = cl[c3 + 1];
          if (sy > 0.45) {
            this.spawnParticle(
              cl[c3] + (Math.random() - 0.5) * 0.22,
              sy + (Math.random() - 0.5) * 0.16,
              cl[c3 + 2] + (Math.random() - 0.5) * 0.22,
              (Math.random() - 0.5) * 3.2,
              0.4 + Math.random() * 1.4,
              (Math.random() - 0.5) * 3.2,
              this.tempColor,
              0.45 + Math.random() * 0.37,
              0.65 + Math.random() * 0.4,
              0.3,
              false,
              0.78
            );
          }
        }
        if (Math.random() < (isPrimary ? 0.8 : 0.45)) {
          const uMid = 0.35 + Math.random() * 0.37;
          const sIdx = Math.min(WIGGLE_SEGS, Math.floor(uMid * WIGGLE_SEGS));
          const c3 = sIdx * 3;
          const sy = cl[c3 + 1];
          if (sy > 0.35) {
            this.spawnParticle(
              cl[c3] + (Math.random() - 0.5) * 0.14,
              sy + (Math.random() - 0.5) * 0.1,
              cl[c3 + 2] + (Math.random() - 0.5) * 0.14,
              (Math.random() - 0.5) * 1.35,
              0.15 + Math.random() * 0.85,
              (Math.random() - 0.5) * 1.35,
              this.tempColor,
              0.34 + Math.random() * 0.22,
              0.45 + Math.random() * 0.27,
              0.26,
              false,
              0.55
            );
          }
        }
        if (this.rippleCooldown <= 0) {
          const endIdx = WIGGLE_SEGS * 3;
          this.waterSurface.addRipple(cl[endIdx], cl[endIdx + 2], 0.48);
          this.rippleCooldown = 0.12;
        }
      }
    }
    this.wiggleHeadMesh.instanceMatrix.needsUpdate = true;

    // --- 10. Update twin side Circle Crown misty circular pool halos ---
    let circleHaloP = this.currentPressure[9] * this.masterPressure;
    for (let i = 0; i < this.circleNozzleLevels.length; i++) {
      if (this.circleNozzleLevels[i] > circleHaloP) circleHaloP = this.circleNozzleLevels[i];
    }
    if (circleHaloP < 0.03) {
      for (const hMesh of this.circleHaloMeshes) hMesh.visible = false;
    } else {
      for (const hMesh of this.circleHaloMeshes) hMesh.visible = true;
      this.circleHaloMat.uniforms.uTime.value = time;
      this.circleHaloMat.uniforms.uIntensity.value = Math.min(1.15, circleHaloP * strobeGain);
      this.circleHaloMat.uniforms.uDayFactor.value = this.dayFactor;
      (this.circleHaloMat.uniforms.uColor.value as THREE.Color)
        .set(pal.colors[0])
        .lerp(this.tempColor2.set('#d9f8ff'), 0.48);
    }

    // Step all pooled spray/peacock particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const age = this.pAge[i];
      const life = this.pLife[i];
      if (age >= life) {
        this.pAlpha[i] = 0;
        continue;
      }
      const nextAge = age + safeDt;
      this.pAge[i] = nextAge;
      const i3 = i * 3;

      const dragFactor = Math.max(0.75, 1 - this.pDrag[i] * safeDt);
      this.pVel[i3] *= dragFactor;
      this.pVel[i3 + 1] += GRAVITY * safeDt;
      this.pVel[i3 + 2] *= dragFactor;

      const nextX = this.pPos[i3] + this.pVel[i3] * safeDt;
      const nextY = this.pPos[i3 + 1] + this.pVel[i3 + 1] * safeDt;
      const nextZ = this.pPos[i3 + 2] + this.pVel[i3 + 2] * safeDt;

      this.pPos[i3] = nextX;
      this.pPos[i3 + 1] = nextY;
      this.pPos[i3 + 2] = nextZ;

      const t = nextAge / life;
      const fadeIn = Math.min(1, t * 8.0);
      const fadeOut = Math.pow(Math.max(1 - t, 0.0001), 1.15);
      this.pAlpha[i] = fadeIn * fadeOut * this.pOpacity[i] * (this.dayFactor > 0.55 ? 0.92 : 0.78);

      if (this.pCanRipple[i] && nextY <= 0.0 && this.pVel[i3 + 1] < -2.0) {
        this.pCanRipple[i] = 0;
        if (this.rippleCooldown <= 0) {
          this.waterSurface.addRipple(nextX, nextZ, 0.55);
          this.rippleCooldown = 0.08;
        }
      }
    }

    (this.particlePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.particlePoints.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.particlePoints.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.particlePoints.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.particlePoints.geometry.attributes.aAngle as THREE.BufferAttribute).needsUpdate = true;

    // Update WaterSurface underwater LED illumination zones
    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankSurfaceColors[i].set(pal.colors[i % 3]);
      this.bankSurfaceIntensity[i] = Math.min(1.25, this.currentPressure[i] * this.masterPressure);
    }
    this.waterSurface.setBankLights(this.bankSurfaceColors, this.bankSurfaceIntensity);
  }

  dispose(): void {
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
    for (const s of this.punchSlugs) {
      s.mesh.geometry.dispose();
      s.mat.dispose();
      s.boilMesh.geometry.dispose();
      s.boilMat.dispose();
    }
    for (const m of this.fanSheetMeshes) m.geometry.dispose();
    for (const m of this.fanSheetMats) m.dispose();
    for (const m of this.columnMeshes) m.geometry.dispose();
    for (const m of this.columnMats) m.dispose();
    for (const m of this.swingRibbonMeshes) m.geometry.dispose();
    for (const m of this.swingRibbonMats) m.dispose();
    for (const m of this.ringMeshes) m.geometry.dispose();
    for (const m of this.ringMats) m.dispose();
    for (const m of this.archMeshes) m.geometry.dispose();
    for (const m of this.archMats) m.dispose();
    for (const m of this.wiggleMeshes) m.geometry.dispose();
    for (const m of this.wiggleMats) m.dispose();
    if (this.circleHaloMeshes[0]) {
      this.circleHaloMeshes[0].geometry.dispose();
    }
    this.circleHaloMat.dispose();
    this.mistCurtainMesh.geometry.dispose();
    this.mistCurtainMat.dispose();
    this.shatinEngine.dispose();
    this.tungChungEngine.dispose();
    this.tatTungEngine.dispose();
    this.neyagawaEngine.dispose();
    this.ogimachiEngine.dispose();
  }
}
