import * as THREE from 'three';
import {
  BANK_ORDER,
  BankId,
  ChaseMode,
  COLOR_PALETTES,
  FormationId,
  OarsmenMode,
  PaletteId,
  PaletteSpec,
} from '../types/fountain';
import { WaterSurface } from '../scene/WaterSurface';
import { createWaterDropletTexture } from '../scene/textures';

interface NozzleNode {
  id: number;
  bank: BankId;
  bankIndex: number; // 0..6
  localIndex: number;
  bankCount: number;
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  targetYaw: number;
  targetPitch: number;
  burstTimer: number;
  oarsmanIndex: number; // -1 if not oarsman
}

const MAX_PARTICLES = 26000;
const GRAVITY = -14.5;
const ARCH_SEGMENTS = 22;

export class FountainEngine {
  readonly group = new THREE.Group();
  readonly nozzles: NozzleNode[] = [];

  private readonly waterSurface: WaterSurface;
  private readonly onShooterImpact?: (normX: number, colorHex: string, strength: number) => void;

  // Per-bank control & smooth valve physics
  private targetPressure: number[] = new Array(7).fill(0);
  private currentPressure: number[] = new Array(7).fill(0);
  private bankPulseBoost: number[] = new Array(7).fill(0);
  private masterPressure = 1.0;

  // Choreography parameters
  private paletteId: PaletteId = 'hakata';
  private oarsmenMode: OarsmenMode = 'fan';
  private manualAim = 0; // -1..+1
  private chaseMode: ChaseMode = 'center-out';
  private chaseSpeed = 1.0;
  private strobeEnabled = false;
  private climaxTimer = 0;
  private dayFactor = 0;

  // 3D Hardware InstancedMeshes
  private nozzleBodyMesh!: THREE.InstancedMesh;
  private ledRingMesh!: THREE.InstancedMesh;
  private oarsmanGimbalMesh!: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();
  private readonly tempColor2 = new THREE.Color();

  // Particle System Buffers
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
  private pCanRipple = new Uint8Array(MAX_PARTICLES);
  private writeCursor = 0;
  private rippleCooldown = 0;

  // Laminar Arch Ribbons (10 smooth parabolic jumping streams)
  private archMeshes: THREE.Mesh[] = [];
  private archMaterials: THREE.ShaderMaterial[] = [];

  // Water Screen Mist Fan Curtain (Bank 7)
  private mistCurtainMesh!: THREE.Mesh;
  private mistCurtainMat!: THREE.ShaderMaterial;

  // Reusable arrays for WaterSurface underwater LED pools
  private readonly bankSurfaceColors: THREE.Color[] = Array.from(
    { length: 7 },
    () => new THREE.Color('#38d4e8')
  );
  private readonly bankSurfaceIntensity: number[] = new Array(7).fill(0);

  constructor(
    scene: THREE.Scene,
    waterSurface: WaterSurface,
    onShooterImpact?: (normX: number, colorHex: string, strength: number) => void
  ) {
    this.waterSurface = waterSurface;
    this.onShooterImpact = onShooterImpact;
    scene.add(this.group);

    this.layoutNozzles();
    this.buildNozzleHardware();
    this.buildParticleSystem();
    this.buildLaminarArchRibbons();
    this.buildWaterScreenCurtain();
  }

  private layoutNozzles(): void {
    let id = 0;
    let oarsmanIdx = 0;

    // 1. Air Shooters (7) — iconic central back-mid dramatic arc
    const shooterXs = [-12, -8, -4, 0, 4, 8, 12];
    for (let i = 0; i < 7; i++) {
      const norm = (i - 3) / 3;
      this.nozzles.push({
        id: id++,
        bank: 'shooters',
        bankIndex: 0,
        localIndex: i,
        bankCount: 7,
        pos: new THREE.Vector3(shooterXs[i], -0.18, -2.4 + Math.abs(norm) * 0.6),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }

    // 2. Mini Shooters (16) — curving along front inner canal facing Sun Plaza stage
    for (let i = 0; i < 16; i++) {
      const frac = i / 15;
      const x = THREE.MathUtils.lerp(-13.2, 13.2, frac);
      const curveZ = 3.9 - Math.pow((frac - 0.5) * 2, 2) * 1.4;
      this.nozzles.push({
        id: id++,
        bank: 'mini',
        bankIndex: 1,
        localIndex: i,
        bankCount: 16,
        pos: new THREE.Vector3(x, -0.16, curveZ),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }

    // 3. Swinging Oarsmen (12) — twin rows (6 left, 6 right)
    for (let i = 0; i < 12; i++) {
      const side = i < 6 ? -1 : 1;
      const idx = i % 6;
      const x = side * (3.6 + idx * 2.05);
      const z = 0.25 + (idx % 2) * 0.85 - 0.4;
      this.nozzles.push({
        id: id++,
        bank: 'oarsmen',
        bankIndex: 2,
        localIndex: i,
        bankCount: 12,
        pos: new THREE.Vector3(x, -0.16, z),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
        oarsmanIndex: oarsmanIdx++,
      });
    }

    // 4. Crown Ring (12) — central concentric circle around (0, -0.18, -0.4)
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const radius = 3.9;
      this.nozzles.push({
        id: id++,
        bank: 'crown',
        bankIndex: 3,
        localIndex: i,
        bankCount: 12,
        pos: new THREE.Vector3(Math.cos(ang) * radius, -0.18, -0.4 + Math.sin(ang) * radius * 0.72),
        yaw: ang,
        pitch: 0.24,
        targetYaw: ang,
        targetPitch: 0.24,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }

    // 5. Laminar Arches (10) — 5 pairs leaping gracefully from flanks toward canal center
    for (let i = 0; i < 10; i++) {
      const isLeft = i < 5;
      const k = i % 5;
      const x = (isLeft ? -1 : 1) * (10.5 - k * 0.65);
      const z = -2.8 + k * 1.45;
      this.nozzles.push({
        id: id++,
        bank: 'arches',
        bankIndex: 4,
        localIndex: i,
        bankCount: 10,
        pos: new THREE.Vector3(x, -0.15, z),
        yaw: isLeft ? 0 : Math.PI,
        pitch: 0.7,
        targetYaw: isLeft ? 0 : Math.PI,
        targetPitch: 0.7,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }

    // 6. Vortex Spinners (8) — mid-rear rotating dual-helix heads
    for (let i = 0; i < 8; i++) {
      const frac = i / 7;
      const x = THREE.MathUtils.lerp(-10.8, 10.8, frac);
      const z = -4.2 + Math.abs(frac - 0.5) * 1.2;
      this.nozzles.push({
        id: id++,
        bank: 'spinners',
        bankIndex: 5,
        localIndex: i,
        bankCount: 8,
        pos: new THREE.Vector3(x, -0.17, z),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }

    // 7. Water Screen & Mist (16) — wide semicircular rear manifold beneath projection wall
    for (let i = 0; i < 16; i++) {
      const frac = i / 15;
      const ang = THREE.MathUtils.lerp(-0.42, 0.42, frac);
      const x = Math.sin(ang) * 32;
      const z = -7.2 + (1 - Math.cos(ang)) * 11;
      this.nozzles.push({
        id: id++,
        bank: 'screen',
        bankIndex: 6,
        localIndex: i,
        bankCount: 16,
        pos: new THREE.Vector3(x, -0.17, z),
        yaw: 0,
        pitch: 0,
        targetYaw: 0,
        targetPitch: 0,
        burstTimer: 0,
        oarsmanIndex: -1,
      });
    }
  }

  private buildNozzleHardware(): void {
    // Dark stainless steel underwater manifold pipes connecting nozzle groups
    const pipeMat = new THREE.MeshStandardMaterial({
      color: '#343d4b',
      roughness: 0.4,
      metalness: 0.85,
    });

    const miniPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 27, 12), pipeMat);
    miniPipe.rotation.z = Math.PI / 2;
    miniPipe.position.set(0, -0.35, 3.4);
    this.group.add(miniPipe);

    const shooterPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 25, 12), pipeMat);
    shooterPipe.rotation.z = Math.PI / 2;
    shooterPipe.position.set(0, -0.38, -2.2);
    this.group.add(shooterPipe);

    const crownRingPipe = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.1, 8, 36), pipeMat);
    crownRingPipe.rotation.x = Math.PI / 2;
    crownRingPipe.scale.set(1.1, 0.78, 1);
    crownRingPipe.position.set(0, -0.35, -0.4);
    this.group.add(crownRingPipe);

    // 81 metallic nozzle housings
    const bodyGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.34, 12);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#8896a8',
      roughness: 0.28,
      metalness: 0.88,
    });
    this.nozzleBodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, this.nozzles.length);
    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.pos.x, n.pos.y - 0.08, n.pos.z);
      this.dummy.rotation.set(0, 0, 0);
      const scale = n.bank === 'shooters' ? 1.45 : n.bank === 'mini' ? 0.82 : 1.0;
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.nozzleBodyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.nozzleBodyMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.nozzleBodyMesh);

    // 81 Glowing Underwater LED Ring Collars (per-instance color!)
    const ringGeo = new THREE.TorusGeometry(0.24, 0.055, 8, 18);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.ledRingMesh = new THREE.InstancedMesh(ringGeo, ringMat, this.nozzles.length);
    for (let i = 0; i < this.nozzles.length; i++) {
      const n = this.nozzles[i];
      this.dummy.position.set(n.pos.x, n.pos.y + 0.03, n.pos.z);
      this.dummy.rotation.set(0, 0, 0);
      const scale = n.bank === 'shooters' ? 1.45 : n.bank === 'mini' ? 0.82 : 1.05;
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.ledRingMesh.setMatrixAt(i, this.dummy.matrix);
      this.ledRingMesh.setColorAt(i, new THREE.Color('#132232'));
    }
    this.ledRingMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.ledRingMesh);

    // 12 Articulating Gimbal Heads for Swinging Oarsmen
    const gimbalGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.42, 10);
    gimbalGeo.translate(0, 0.21, 0);
    const gimbalMat = new THREE.MeshStandardMaterial({
      color: '#c2cbd8',
      roughness: 0.25,
      metalness: 0.92,
    });
    this.oarsmanGimbalMesh = new THREE.InstancedMesh(gimbalGeo, gimbalMat, 12);
    this.oarsmanGimbalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.oarsmanGimbalMesh);
  }

  private buildParticleSystem(): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));

    // Initialize all particles dead below floor
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pLife[i] = 1;
      this.pPos[i * 3 + 1] = -50;
    }

    const dropletTex = createWaterDropletTexture();

    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uMap: { value: dropletTex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (215.0 / dist), 1.5, 52.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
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

  private buildLaminarArchRibbons(): void {
    // 10 dynamic ribbon strips following exact ballistic parabolas of Bank 5
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array((ARCH_SEGMENTS + 1) * 2 * 3);
      const uvs = new Float32Array((ARCH_SEGMENTS + 1) * 2 * 2);
      const indices: number[] = [];

      for (let s = 0; s <= ARCH_SEGMENTS; s++) {
        const u = s / ARCH_SEGMENTS;
        uvs[s * 4 + 0] = u;
        uvs[s * 4 + 1] = 0;
        uvs[s * 4 + 2] = u;
        uvs[s * 4 + 3] = 1;
        if (s < ARCH_SEGMENTS) {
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
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#7be3ff') },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: i * 0.63 },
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
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            if (uOpacity <= 0.01) discard;
            float crossCore = 1.0 - abs(vUv.y - 0.5) * 2.0;
            crossCore = pow(max(clamp(crossCore, 0.0, 1.0), 0.0001), 1.35);
            // Smooth traveling laminar light pulse along arc
            float pulse = 0.65 + 0.45 * sin((vUv.x * 4.5 - uTime * 3.8 + uPhase) * 3.14159);
            float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
            vec3 col = mix(uColor, vec3(1.0), 0.35 * crossCore);
            gl_FragColor = vec4(col, crossCore * pulse * ends * uOpacity);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.archMeshes.push(mesh);
      this.archMaterials.push(mat);
    }
  }

  private buildWaterScreenCurtain(): void {
    // Wide rear semicircular fine mist sheet spanning x = -13..+13 at z ~ -6.7
    const arcRadius = 32;
    const arcSpan = 0.84;
    const geo = new THREE.CylinderGeometry(
      arcRadius,
      arcRadius,
      11.5,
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
          // Semicircular fan silhouette fading softly toward top & side edges
          float archMask = 1.0 - pow(max(abs(vUv.x - 0.5) * 2.0, 0.0001), 2.2);
          float topFade = smoothstep(1.0, 0.25 + (1.0 - uIntensity) * 0.55, vUv.y);
          float bottomFade = smoothstep(0.0, 0.12, vUv.y);
          float streaks = 0.72 + 0.28 * sin(vUv.x * 75.0 + sin(vUv.y * 8.0 - uTime * 5.0));
          float rising = 0.78 + 0.22 * sin(vUv.y * 18.0 - uTime * 7.5 + vUv.x * 12.0);
          float alpha = archMask * topFade * bottomFade * streaks * rising * uIntensity * 0.32;
          vec3 col = mix(uColorA, uColorB, vUv.y * 0.75 + 0.15 * sin(vUv.x * 6.28 + uTime));
          col = mix(col, vec3(0.92, 0.98, 1.0), 0.28);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.mistCurtainMesh = new THREE.Mesh(geo, this.mistCurtainMat);
    this.mistCurtainMesh.position.set(0, 5.5, 25.0);
    this.group.add(this.mistCurtainMesh);
  }

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx >= 0) {
      const prev = this.targetPressure[idx];
      const clamped = THREE.MathUtils.clamp(pressure, 0, 1);
      this.targetPressure[idx] = clamped;
      if (clamped > 0.45 && prev < 0.35) {
        this.bankPulseBoost[idx] = 1.0;
        if (bank === 'shooters' && this.onShooterImpact) {
          this.onShooterImpact(0.5, this.getPalette().colors[0], 0.9);
        }
      }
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
    return [...this.currentPressure];
  }

  setMasterPressure(val: number): void {
    this.masterPressure = THREE.MathUtils.clamp(val, 0.15, 1.4);
  }

  getMasterPressure(): number {
    return this.masterPressure;
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
  }

  getPalette(): PaletteSpec {
    return COLOR_PALETTES[this.paletteId];
  }

  setOarsmenMode(mode: OarsmenMode): void {
    this.oarsmenMode = mode;
  }

  getOarsmenMode(): OarsmenMode {
    return this.oarsmenMode;
  }

  setManualAim(aim: number): void {
    this.manualAim = THREE.MathUtils.clamp(aim, -1, 1);
  }

  getManualAim(): number {
    return this.manualAim;
  }

  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
  }

  getChaseMode(): ChaseMode {
    return this.chaseMode;
  }

  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.8);
  }

  setStrobe(enabled: boolean): void {
    this.strobeEnabled = enabled;
  }

  getStrobe(): boolean {
    return this.strobeEnabled;
  }

  setDayFactor(dayFactor: number): void {
    this.dayFactor = dayFactor;
    const isDay = dayFactor >= 0.55;
    const targetBlend = isDay ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.particleMat.blending !== targetBlend) {
      this.particleMat.blending = targetBlend;
      this.particleMat.needsUpdate = true;
    }
    for (const m of this.archMaterials) {
      if (m.blending !== targetBlend) {
        m.blending = targetBlend;
        m.needsUpdate = true;
      }
    }
    if (this.mistCurtainMat.blending !== targetBlend) {
      this.mistCurtainMat.blending = targetBlend;
      this.mistCurtainMat.needsUpdate = true;
    }
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 1.55;
    for (let i = 0; i < 7; i++) {
      this.bankPulseBoost[i] = 1.0;
    }
    // Fire massive central & symmetrical geyser burst
    const pal = this.getPalette();
    for (const n of this.nozzles) {
      if (n.bank === 'shooters') {
        n.burstTimer = 1.1;
        this.spawnStream(n, 24.5, 0.32, 0.45, pal.colors[n.localIndex % 3], 1.35, 36);
      } else if (n.bank === 'crown' || n.bank === 'mini') {
        n.burstTimer = 0.85;
      }
    }
    this.waterSurface.addRipple(0, -1.5, 1.4);
    this.waterSurface.addRipple(-8, -1.5, 1.1);
    this.waterSurface.addRipple(8, -1.5, 1.1);

    if (this.onShooterImpact) {
      this.onShooterImpact(0.25, pal.colors[0], 1.3);
      this.onShooterImpact(0.5, pal.colors[2], 1.5);
      this.onShooterImpact(0.75, pal.colors[1], 1.3);
    }
  }

  pulseNearestNozzles(worldX: number, worldZ: number): void {
    let hitShooter = false;
    let closestDist = Infinity;
    const pal = this.getPalette();

    for (const n of this.nozzles) {
      const dx = n.pos.x - worldX;
      const dz = n.pos.z - worldZ;
      const d = Math.hypot(dx, dz);
      if (d < 4.5) {
        n.burstTimer = Math.max(n.burstTimer, 0.65);
        this.bankPulseBoost[n.bankIndex] = Math.max(this.bankPulseBoost[n.bankIndex], 0.85);
        if (n.bank === 'shooters') hitShooter = true;
      }
      if (d < closestDist) closestDist = d;
    }

    this.waterSurface.addRipple(worldX, worldZ, 1.1);
    if (hitShooter && this.onShooterImpact) {
      const normX = THREE.MathUtils.clamp((worldX + 15) / 30, 0.1, 0.9);
      this.onShooterImpact(normX, pal.colors[0], 0.85);
    }
  }

  applyFormation(formation: FormationId): void {
    if (formation === 'stop') {
      for (let i = 0; i < 7; i++) this.targetPressure[i] = 0;
      return;
    }
    if (formation === 'finale') {
      this.targetPressure = [1.0, 0.92, 0.95, 1.0, 0.9, 0.85, 1.0];
      this.oarsmenMode = 'crisscross';
      this.chaseMode = 'center-out';
      this.triggerClimaxSurge();
    } else if (formation === 'peacock') {
      this.targetPressure = [0.45, 0.75, 1.0, 0.9, 0.85, 0.0, 0.75];
      this.oarsmenMode = 'fan';
      this.chaseMode = 'center-out';
    } else if (formation === 'domino') {
      this.targetPressure = [0.35, 1.0, 0.55, 0.4, 0.95, 0.6, 0.3];
      this.oarsmenMode = 'wave';
      this.chaseMode = 'ltr';
    } else if (formation === 'aquatree') {
      // Iconic Canal City inter-show illuminated Aqua Tree spire
      this.targetPressure = [0.55, 0.4, 0.0, 0.95, 0.6, 0.8, 0.85];
      this.chaseMode = 'all';
    }
  }

  getTotalFlow(): number {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += this.currentPressure[i];
    return Math.min(1, sum / 4.2);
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
    canRipple: boolean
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
    this.pAlpha[i] = 1.0;
    this.pAge[i] = 0;
    this.pLife[i] = life;
    this.pDrag[i] = drag;
    this.pCanRipple[i] = canRipple ? 1 : 0;
  }

  private spawnStream(
    nozzle: NozzleNode,
    speed: number,
    spread: number,
    pitchOffset: number,
    colorHex: string,
    size: number,
    count: number,
    yawOverride?: number
  ): void {
    const yaw = yawOverride ?? nozzle.yaw;
    const pitch = nozzle.pitch + pitchOffset;

    const sinP = Math.sin(pitch);
    const cosP = Math.cos(pitch);
    const dirX = Math.sin(yaw) * sinP;
    const dirY = cosP;
    const dirZ = Math.cos(yaw) * sinP;

    this.tempColor.set(colorHex);
    // Boost daylight visibility toward bright white-aqua foam
    if (this.dayFactor > 0.4) {
      this.tempColor2.set('#eef9ff');
      this.tempColor.lerp(this.tempColor2, (this.dayFactor - 0.4) * 1.1);
    }

    for (let k = 0; k < count; k++) {
      const rx = (Math.random() - 0.5) * spread;
      const ry = (Math.random() - 0.5) * spread * 0.4;
      const rz = (Math.random() - 0.5) * spread;
      const spd = speed * (0.9 + Math.random() * 0.16);
      const flightLife = Math.max(0.55, (2 * spd * Math.max(0.35, dirY)) / -GRAVITY + 0.18);

      this.spawnParticle(
        nozzle.pos.x + (Math.random() - 0.5) * 0.08,
        Math.max(0.02, nozzle.pos.y + 0.18),
        nozzle.pos.z + (Math.random() - 0.5) * 0.08,
        dirX * spd + rx * 2.4,
        dirY * spd + ry * 1.4,
        dirZ * spd + rz * 2.4,
        this.tempColor,
        size * (0.85 + Math.random() * 0.35),
        flightLife,
        0.16,
        k === 0
      );
    }
  }

  private getChaseMultiplier(nozzle: NozzleNode, time: number): number {
    if (this.chaseMode === 'all') return 1.0;
    const phase = (time * this.chaseSpeed * 1.15) % 1;
    const norm = nozzle.localIndex / Math.max(1, nozzle.bankCount - 1);

    if (this.chaseMode === 'ltr') {
      const dist = Math.abs(norm - phase);
      const wrapped = Math.min(dist, 1 - dist);
      return wrapped < 0.22 ? 1.0 : 0.28;
    }
    if (this.chaseMode === 'rtl') {
      const dist = Math.abs(1 - norm - phase);
      const wrapped = Math.min(dist, 1 - dist);
      return wrapped < 0.22 ? 1.0 : 0.28;
    }
    if (this.chaseMode === 'center-out') {
      const distCenter = Math.abs(norm - 0.5) * 2;
      const wave = Math.abs(distCenter - phase);
      return wave < 0.28 ? 1.0 : 0.3;
    }
    // alternate
    const beatFlip = Math.floor(time * this.chaseSpeed * 2.4) % 2;
    return nozzle.localIndex % 2 === beatFlip ? 1.0 : 0.25;
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, dt);
    this.rippleCooldown = Math.max(0, this.rippleCooldown - safeDt);
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    // Smooth valve attack/decay physics per bank
    const attackRates = [18, 20, 9, 10, 11, 9, 6.5];
    const decayRates = [4.8, 7.5, 4.2, 4.0, 5.2, 3.8, 3.2];

    for (let i = 0; i < 7; i++) {
      this.bankPulseBoost[i] = Math.max(0, this.bankPulseBoost[i] - safeDt * 1.45);
      const climaxAdd = this.climaxTimer > 0 ? (i === 0 || i === 3 ? 0.95 : 0.72) : 0;
      const target = Math.min(1.15, Math.max(this.targetPressure[i], this.bankPulseBoost[i], climaxAdd));
      const rate = target > this.currentPressure[i] ? attackRates[i] : decayRates[i];
      this.currentPressure[i] = THREE.MathUtils.lerp(
        this.currentPressure[i],
        target,
        Math.min(1, safeDt * rate)
      );
    }

    const pal = this.getPalette();
    const strobeGain = this.strobeEnabled ? (Math.sin(time * 28) > 0 ? 1.25 : 0.25) : 1.0;

    // Emit water streams & update visible 3D nozzle hardware / LED rings
    let oarsmanCounter = 0;
    for (let idx = 0; idx < this.nozzles.length; idx++) {
      const n = this.nozzles[idx];
      if (n.burstTimer > 0) n.burstTimer = Math.max(0, n.burstTimer - safeDt);

      const bankP = Math.max(this.currentPressure[n.bankIndex], n.burstTimer > 0 ? 0.95 : 0);
      const effectiveP = bankP * this.masterPressure;

      // Determine palette color for this nozzle
      let colorHex = pal.colors[n.bankIndex % 3];
      if (this.paletteId === 'prism') {
        const hue = ((n.pos.x + 15) / 30 + time * 0.14) % 1;
        this.tempColor.setHSL(hue, 0.88, 0.62);
        colorHex = `#${this.tempColor.getHexString()}`;
      } else if (n.localIndex % 2 === 1 && n.bankIndex !== 6) {
        colorHex = pal.colors[(n.bankIndex + 1) % 3];
      }

      // LED ring collar glow
      const ledOn = effectiveP > 0.04;
      if (ledOn) {
        this.tempColor.set(colorHex).multiplyScalar(Math.min(1.5, (0.45 + effectiveP * 0.95) * strobeGain));
      } else {
        this.tempColor.set('#0e1928');
      }
      this.ledRingMesh.setColorAt(idx, this.tempColor);

      // Update Oarsmen gimbal articulation
      if (n.bank === 'oarsmen') {
        const side = n.localIndex < 6 ? -1 : 1;
        const posInSide = n.localIndex % 6;
        if (this.oarsmenMode === 'manual') {
          n.targetYaw = this.manualAim * 0.78;
          n.targetPitch = 0.28 + Math.abs(this.manualAim) * 0.25;
        } else if (this.oarsmenMode === 'fan') {
          const fanSpread = (posInSide - 2.5) * 0.14;
          n.targetYaw = side * (0.28 + Math.sin(time * 1.9 * this.chaseSpeed) * 0.34) + fanSpread;
          n.targetPitch = 0.36 + Math.cos(time * 1.4) * 0.14;
        } else if (this.oarsmenMode === 'crisscross') {
          n.targetYaw = -side * (0.58 + Math.sin(time * 2.4 * this.chaseSpeed + posInSide * 0.35) * 0.28);
          n.targetPitch = 0.42;
        } else if (this.oarsmenMode === 'wave') {
          n.targetYaw = Math.sin(time * 2.6 * this.chaseSpeed + n.localIndex * 0.55) * 0.68;
          n.targetPitch = 0.34 + 0.14 * Math.cos(time * 2.6 + n.localIndex * 0.55);
        } else {
          // helix
          n.targetYaw = Math.sin(time * 3.1 * this.chaseSpeed + posInSide * 0.8) * 0.55;
          n.targetPitch = 0.32 + Math.cos(time * 3.1 * this.chaseSpeed + posInSide * 0.8) * 0.22;
        }
        n.yaw = THREE.MathUtils.lerp(n.yaw, n.targetYaw, Math.min(1, safeDt * 10));
        n.pitch = THREE.MathUtils.lerp(n.pitch, n.targetPitch, Math.min(1, safeDt * 10));

        this.dummy.position.set(n.pos.x, n.pos.y - 0.02, n.pos.z);
        this.dummy.rotation.set(n.pitch, n.yaw, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.oarsmanGimbalMesh.setMatrixAt(oarsmanCounter++, this.dummy.matrix);
      }

      if (effectiveP < 0.04) continue;

      // Bank-specific hydraulic emission physics
      if (n.bank === 'shooters') {
        const chase = this.chaseMode === 'all' ? 1 : this.getChaseMultiplier(n, time);
        const p = effectiveP * chase;
        if (p > 0.12) {
          const speed = 13.5 + p * 11.8 + (this.climaxTimer > 0 ? 2.8 : 0);
          this.spawnStream(n, speed, 0.22, 0.02, colorHex, 1.05 + p * 0.45, Math.ceil(3 + p * 5));
        }
      } else if (n.bank === 'mini') {
        const chase = this.getChaseMultiplier(n, time);
        const p = effectiveP * chase;
        if (p > 0.15) {
          const speed = 9.5 + p * 6.5;
          this.spawnStream(n, speed, 0.12, 0.04, colorHex, 0.62 + p * 0.28, Math.ceil(1 + p * 2.5));
        }
      } else if (n.bank === 'oarsmen') {
        const speed = 11.2 + effectiveP * 6.8;
        this.spawnStream(n, speed, 0.1, 0, colorHex, 0.68 + effectiveP * 0.28, Math.ceil(2 + effectiveP * 3));
      } else if (n.bank === 'crown') {
        const pulse = 0.85 + 0.15 * Math.sin(time * 4.2 + n.localIndex * 0.5);
        const speed = (10.5 + effectiveP * 6.5) * pulse;
        const outwardYaw = n.yaw;
        const tilt = 0.22 + (1 - effectiveP) * 0.12;
        n.pitch = tilt;
        this.spawnStream(n, speed, 0.14, 0, colorHex, 0.72 + effectiveP * 0.3, 3, outwardYaw);
      } else if (n.bank === 'arches') {
        // Spawn landing splash droplets where the parabolic arch hits the canal water
        const isLeft = n.localIndex < 5;
        const flightTime = 1.45;
        const vHoriz = 8.4 + effectiveP * 3.4;
        const landX = n.pos.x + (isLeft ? 1 : -1) * vHoriz * flightTime;
        const landZ = n.pos.z;
        if (Math.random() < effectiveP * 0.55) {
          this.tempColor.set(colorHex);
          this.spawnParticle(
            landX + (Math.random() - 0.5) * 0.35,
            0.08,
            landZ + (Math.random() - 0.5) * 0.35,
            (isLeft ? 1 : -1) * (1.2 + Math.random()),
            1.6 + Math.random() * 1.4,
            (Math.random() - 0.5) * 1.2,
            this.tempColor,
            0.55,
            0.42,
            0.5,
            true
          );
        }
      } else if (n.bank === 'spinners') {
        const spinYaw = time * (5.2 * this.chaseSpeed) + n.localIndex * 0.9;
        const speed = 9.5 + effectiveP * 5.8;
        // Twin opposing jets per rotary nozzle for genuine helix corkscrew!
        this.spawnStream(n, speed, 0.08, 0.28, colorHex, 0.58 + effectiveP * 0.25, 2, spinYaw);
        this.spawnStream(n, speed, 0.08, 0.28, colorHex, 0.58 + effectiveP * 0.25, 2, spinYaw + Math.PI);
      } else if (n.bank === 'screen') {
        // Fine mist droplets around base & upper mist halo
        if (Math.random() < effectiveP * 0.6) {
          const speed = 8.2 + effectiveP * 5.5;
          this.spawnStream(n, speed, 0.42, 0.08, colorHex, 0.85, 1);
        }
      }
    }

    this.oarsmanGimbalMesh.instanceMatrix.needsUpdate = true;
    if (this.ledRingMesh.instanceColor) {
      this.ledRingMesh.instanceColor.needsUpdate = true;
    }

    // Update Laminar Arch Ribbons (Bank 5)
    const archP = this.currentPressure[4] * this.masterPressure;
    let archIdx = 0;
    for (const n of this.nozzles) {
      if (n.bank !== 'arches') continue;
      const mat = this.archMaterials[archIdx];
      const mesh = this.archMeshes[archIdx];
      const effectiveArch = Math.max(archP, n.burstTimer > 0 ? 0.9 : 0);

      mat.uniforms.uTime.value = time;
      mat.uniforms.uOpacity.value = Math.min(0.88, effectiveArch * 0.85 * strobeGain);
      (mat.uniforms.uColor.value as THREE.Color).set(pal.colors[(archIdx + 1) % 3]);

      if (effectiveArch > 0.02) {
        const isLeft = n.localIndex < 5;
        const dirSign = isLeft ? 1 : -1;
        const vHoriz = 8.4 + effectiveArch * 3.4;
        const vVert = 10.5 + effectiveArch * 1.4;
        const totalFlight = (2 * vVert) / -GRAVITY;
        const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
        const halfW = 0.085 + effectiveArch * 0.055;

        for (let s = 0; s <= ARCH_SEGMENTS; s++) {
          const tFrac = s / ARCH_SEGMENTS;
          const t = tFrac * totalFlight;
          const px = n.pos.x + dirSign * vHoriz * t;
          const py = Math.max(-0.08, n.pos.y + 0.15 + vVert * t + 0.5 * GRAVITY * t * t);
          const pz = n.pos.z + Math.sin(tFrac * Math.PI) * 0.25 * (archIdx % 2 === 0 ? 1 : -1);

          posAttr.setXYZ(s * 2, px, py, pz - halfW);
          posAttr.setXYZ(s * 2 + 1, px, py, pz + halfW);
        }
        posAttr.needsUpdate = true;
      }
      archIdx++;
    }

    // Update Water Screen Mist Curtain (Bank 7)
    const screenP = this.currentPressure[6] * this.masterPressure;
    this.mistCurtainMat.uniforms.uTime.value = time;
    this.mistCurtainMat.uniforms.uIntensity.value = Math.min(1.0, screenP * strobeGain);
    (this.mistCurtainMat.uniforms.uColorA.value as THREE.Color).set(pal.colors[0]);
    (this.mistCurtainMat.uniforms.uColorB.value as THREE.Color).set(pal.colors[1]);

    // Step all 26,000 water particles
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
      // Smooth fade-in and foam fade-out
      const fadeIn = Math.min(1, t * 7.0);
      const fadeOut = Math.pow(Math.max(1 - t, 0.0001), 1.15);
      this.pAlpha[i] = fadeIn * fadeOut * (this.dayFactor > 0.55 ? 0.76 : 0.50);

      // Subtle foam whitening near ballistic apex
      if (this.pVel[i3 + 1] < 2.2 && this.pVel[i3 + 1] > -2.5) {
        this.pCol[i3] = Math.min(1, this.pCol[i3] + safeDt * 0.45);
        this.pCol[i3 + 1] = Math.min(1, this.pCol[i3 + 1] + safeDt * 0.45);
        this.pCol[i3 + 2] = Math.min(1, this.pCol[i3 + 2] + safeDt * 0.45);
      }

      // Splash ripple when returning downward through canal surface y = 0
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

    // Update WaterSurface underwater LED illumination zones
    for (let i = 0; i < 7; i++) {
      this.bankSurfaceColors[i].set(pal.colors[i % 3]);
      this.bankSurfaceIntensity[i] = Math.min(1.2, this.currentPressure[i] * this.masterPressure);
    }
    this.waterSurface.setBankLights(this.bankSurfaceColors, this.bankSurfaceIntensity);
  }

  dispose(): void {
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
    for (const m of this.archMeshes) m.geometry.dispose();
    for (const m of this.archMaterials) m.dispose();
    this.mistCurtainMesh.geometry.dispose();
    this.mistCurtainMat.dispose();
  }
}
