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
  OGIMACHI_TOTAL_NOZZLES,
  PaletteId,
  PunchPattern,
  WiggleMode,
} from '../types/fountain';
import { createWaterDropletTexture } from '../scene/textures';

const BANK_COUNT = BANK_ORDER.length; // 10 (uses matrix=2, wiggle=8, ring=4, geyser=5)
const IDX_MATRIX = BANK_ORDER.indexOf('matrix'); // 2 (16 pop-up jets)
const IDX_WIGGLE = BANK_ORDER.indexOf('wiggle'); // 8 (6 plaza mist emitters)
const IDX_RING = BANK_ORDER.indexOf('ring'); // 4 (1 rock basin dome)
const IDX_GEYSER = BANK_ORDER.indexOf('geyser'); // 5 (1 rock basin 8.5m spire)

const POPUP_COUNT = 16; // 2 rows × 8
const MIST_COUNT = 6; // 1 center row × 6
const BASIN_X = -10.8;
const BASIN_Z = 0;
const BASIN_Y = 0.16;

const MAX_PARTICLES = 7500;
const GRAVITY = -13.8;

interface PopupCoord {
  x: number;
  z: number;
  row: number;
  col: number;
}

/**
 * 24-nozzle fountain engine for Osaka Ogimachi Park (大阪[扇町公園]):
 *   - Bank 1 (matrix, 16 units): 2 rows × 8 flush blue-rimmed pop-up jets (up to 4.6m) + RGB LED rings
 *   - Bank 2 (wiggle,  6 units): 6 centerline flush mist emitters + soft ground-hugging lit mist clouds
 *   - Bank 3 (ring,    1 unit):  Rock-basin frothy aerated cascade dome (up to 2.4m)
 *   - Bank 4 (geyser,  1 unit):  Rock-basin towering vertical finale spire (up to 8.5m)
 */
export class OgimachiFountainEngine {
  readonly group = new THREE.Group();
  readonly nozzleCount = OGIMACHI_TOTAL_NOZZLES; // 24

  private readonly onPunchShock?: (strength: number) => void;

  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  private paletteId: PaletteId = 'ogimachi';
  private chaseMode: ChaseMode = 'wave';
  private wiggleMode: WiggleMode = 'wave';
  private circleMode: CircleMode = 'crown';
  private chaseSpeed = 1.0;
  private strobeEnabled = false;
  private dayFactor = 1.0;
  private climaxTimer = 0;

  private readonly popupCoords: PopupCoord[] = [];
  private readonly mistX: number[] = [];

  // Pop-up jets & LED rings
  private jetMeshes: THREE.Mesh[] = [];
  private jetMats: THREE.ShaderMaterial[] = [];
  private ledRingMats: THREE.MeshBasicMaterial[] = [];
  private jetHeights: number[] = new Array(POPUP_COUNT).fill(0);

  // Centerline mist glow domes
  private mistGlowMeshes: THREE.Mesh[] = [];
  private mistGlowMats: THREE.ShaderMaterial[] = [];
  private mistLevels: number[] = new Array(MIST_COUNT).fill(0);

  // Rock basin cascade dome + 8.5m spire
  private domeMesh!: THREE.Mesh;
  private domeMat!: THREE.ShaderMaterial;
  private spireMesh!: THREE.Mesh;
  private spireMat!: THREE.ShaderMaterial;
  private basinRingMat!: THREE.MeshBasicMaterial;

  // Pooled spray & mist particle system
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

  private readonly whiteCol = new THREE.Color('#f7fcff');
  private readonly tempCol = new THREE.Color();
  private readonly activeJetPoints: { x: number; z: number; height: number }[] = [];
  private disposables: { dispose: () => void }[] = [];

  constructor(onPunchShock?: (strength: number) => void) {
    this.onPunchShock = onPunchShock;
    this.group.visible = false;

    this.pAge.fill(999);
    this.pPos.fill(-50);

    for (let r = 0; r < 2; r++) {
      const z = r === 0 ? -1.85 : 1.85;
      for (let c = 0; c < 8; c++) {
        this.popupCoords.push({ x: -5.6 + c * 1.6, z, row: r, col: c });
      }
    }
    for (let i = 0; i < MIST_COUNT; i++) {
      this.mistX.push(-4.5 + i * 1.8);
    }

    this.buildNozzleHardware();
    this.buildPopupJetMeshes();
    this.buildMistEmitters();
    this.buildRockBasinWater();
    this.buildParticleSystem();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildNozzleHardware(): void {
    // 16 flush square precast plates with blue-rimmed circular bezels & RGB LED rings
    const plateGeo = this.track(new THREE.BoxGeometry(0.95, 0.018, 0.95));
    const plateMat = this.track(new THREE.MeshStandardMaterial({ color: '#e6dca8', roughness: 0.65, metalness: 0.04 }));
    const blueBezelGeo = this.track(new THREE.CylinderGeometry(0.19, 0.2, 0.026, 20));
    const blueBezelMat = this.track(new THREE.MeshStandardMaterial({ color: '#3b6f9e', roughness: 0.42, metalness: 0.35 }));
    const boreGeo = this.track(new THREE.CylinderGeometry(0.05, 0.05, 0.032, 12));
    const boreMat = this.track(new THREE.MeshStandardMaterial({ color: '#1b2229', roughness: 0.4, metalness: 0.8 }));
    const ledRingGeo = this.track(new THREE.RingGeometry(0.12, 0.185, 24));

    for (let i = 0; i < POPUP_COUNT; i++) {
      const p = this.popupCoords[i];
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.set(p.x, 0.009, p.z);
      this.group.add(plate);

      const bezel = new THREE.Mesh(blueBezelGeo, blueBezelMat);
      bezel.position.set(p.x, 0.014, p.z);
      this.group.add(bezel);

      const bore = new THREE.Mesh(boreGeo, boreMat);
      bore.position.set(p.x, 0.016, p.z);
      this.group.add(bore);

      const ledMat = this.track(
        new THREE.MeshBasicMaterial({
          color: '#2d7dff',
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const ledRing = new THREE.Mesh(ledRingGeo, ledMat);
      ledRing.rotation.x = -Math.PI / 2;
      ledRing.position.set(p.x, 0.029, p.z);
      this.group.add(ledRing);
      this.ledRingMats.push(ledMat);
    }

    // 6 flush center mist emitter plates
    const mistPlateGeo = this.track(new THREE.BoxGeometry(0.62, 0.018, 0.62));
    const mistCapGeo = this.track(new THREE.CylinderGeometry(0.12, 0.13, 0.026, 16));
    const mistCapMat = this.track(new THREE.MeshStandardMaterial({ color: '#4f5861', roughness: 0.45, metalness: 0.72 }));
    for (let i = 0; i < MIST_COUNT; i++) {
      const x = this.mistX[i];
      const mp = new THREE.Mesh(mistPlateGeo, plateMat);
      mp.position.set(x, 0.009, 0);
      this.group.add(mp);
      const cap = new THREE.Mesh(mistCapGeo, mistCapMat);
      cap.position.set(x, 0.015, 0);
      this.group.add(cap);
    }

    // Rock basin central bronze/steel nozzle manifold + LED halo ring
    const housing = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.42, 0.56, 0.24, 18)),
      this.track(new THREE.MeshStandardMaterial({ color: '#394048', roughness: 0.45, metalness: 0.78 }))
    );
    housing.position.set(BASIN_X, BASIN_Y + 0.04, BASIN_Z);
    this.group.add(housing);

    this.basinRingMat = this.track(
      new THREE.MeshBasicMaterial({
        color: '#2d7dff',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const basinRing = new THREE.Mesh(this.track(new THREE.RingGeometry(0.45, 1.35, 32)), this.basinRingMat);
    basinRing.rotation.x = -Math.PI / 2;
    basinRing.position.set(BASIN_X, BASIN_Y + 0.018, BASIN_Z);
    this.group.add(basinRing);
  }

  private createWaterColumnMat(initialHex: string): THREE.ShaderMaterial {
    return this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(initialHex) },
          uOpacity: { value: 0 },
          uDayFactor: { value: 1.0 },
          uRefractMap: { value: null as THREE.Texture | null },
          uHasRefract: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          varying vec4 vClipPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            vClipPos = projectionMatrix * viewMatrix * wp;
            gl_Position = vClipPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uDayFactor;
          uniform sampler2D uRefractMap;
          uniform float uHasRefract;
          varying vec2 vUv;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          varying vec4 vClipPos;
          void main() {
            float flow = 0.72 + 0.28 * sin(vUv.y * 28.0 - uTime * 22.0);
            float froth = 0.72 + 0.28 * sin(vUv.x * 18.0 + vUv.y * 36.0 - uTime * 20.0);
            float topFade = smoothstep(1.0, 0.76, vUv.y);
            float botFade = smoothstep(0.0, 0.05, vUv.y);

            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0), 2.1);

            vec3 dayCol = mix(vec3(0.76, 0.92, 0.99), vec3(0.99, 1.0, 1.0), clamp(fresnel * 0.7 + flow * 0.35, 0.0, 1.0));
            vec3 nightCol = mix(uColor * 1.15, vec3(0.96, 0.99, 1.0), 0.35 + fresnel * 0.35);
            vec3 col = mix(nightCol, dayCol, uDayFactor) * froth;

            if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
              vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
              vec2 disp = N.xy * (0.026 + 0.012 * froth);
              vec3 bg;
              bg.r = texture2D(uRefractMap, clamp(suv + disp + vec2(0.003, 0.0), 0.002, 0.998)).r;
              bg.g = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).g;
              bg.b = texture2D(uRefractMap, clamp(suv + disp - vec2(0.003, 0.0), 0.002, 0.998)).b;
              vec3 glassy = mix(bg * mix(vec3(0.88, 0.96, 1.0), uColor * 0.9 + vec3(0.55), (1.0 - uDayFactor) * 0.55), col, 0.55 + fresnel * 0.35);
              col = mix(glassy, col, clamp(fresnel * 0.75 + 0.2, 0.0, 1.0));
            }

            float alpha = uOpacity * topFade * botFade * mix(0.68, 1.0, fresnel) * flow;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      })
    );
  }

  private buildPopupJetMeshes(): void {
    // Tapered vertical aerated water column (pivot at base y = 0)
    const geo = this.track(new THREE.CylinderGeometry(0.11, 0.055, 1.0, 12, 8, true));
    geo.translate(0, 0.5, 0);

    for (let i = 0; i < POPUP_COUNT; i++) {
      const p = this.popupCoords[i];
      const mat = this.createWaterColumnMat('#2d7dff');
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, 0.02, p.z);
      mesh.visible = false;
      this.group.add(mesh);
      this.jetMeshes.push(mesh);
      this.jetMats.push(mat);
    }
  }

  private buildMistEmitters(): void {
    // Soft Fresnel-faded billowing mist glow cloud above each centerline emitter (no hard dome edge!)
    const geo = this.track(new THREE.SphereGeometry(1.0, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58));
    for (let i = 0; i < MIST_COUNT; i++) {
      const mat = this.track(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.FrontSide,
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color('#b8e8ff') },
            uOpacity: { value: 0.0 },
          },
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            varying float vY;
            void main() {
              vY = position.y;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uOpacity;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            varying float vY;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              // Soft volumetric puff: brightest at center facing camera, smoothly zero at rim & top
              float facing = pow(max(0.0, dot(normalize(vNormalW), V)), 2.2);
              float vFade = smoothstep(0.0, 0.25, vY) * smoothstep(1.0, 0.28, vY);
              float wisp = 0.72 + 0.28 * sin(vWorldPos.x * 2.6 + uTime * 1.6) * cos(vWorldPos.z * 2.4 - uTime * 1.3);
              float alpha = facing * vFade * wisp * uOpacity;
              gl_FragColor = vec4(uColor, alpha);
            }
          `,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(this.mistX[i], 0.01, 0);
      mesh.visible = false;
      this.group.add(mesh);
      this.mistGlowMeshes.push(mesh);
      this.mistGlowMats.push(mat);
    }
  }

  private buildRockBasinWater(): void {
    // Organic curved frothy aerated cascade mound inside rock headwater basin (LatheGeometry bell curve)
    const domePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14; // 0 base -> 1 rounded crown
      const r = 1.38 * Math.pow(1 - t, 0.62) + 0.06;
      const y = t * 1.0;
      domePts.push(new THREE.Vector2(r, y));
    }
    const domeGeo = this.track(new THREE.LatheGeometry(domePts, 24));
    this.domeMat = this.createWaterColumnMat('#28e0a8');
    this.domeMesh = new THREE.Mesh(domeGeo, this.domeMat);
    this.domeMesh.position.set(BASIN_X, BASIN_Y, BASIN_Z);
    this.domeMesh.visible = false;
    this.group.add(this.domeMesh);

    // Towering 8.5m vertical finale spire with natural tapered frothy profile
    const spirePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = 0.48 * (1 - t * 0.46) + Math.sin(t * Math.PI) * 0.08;
      spirePts.push(new THREE.Vector2(r, t));
    }
    const spireGeo = this.track(new THREE.LatheGeometry(spirePts, 20));
    this.spireMat = this.createWaterColumnMat('#8b5cff');
    this.spireMesh = new THREE.Mesh(spireGeo, this.spireMat);
    this.spireMesh.position.set(BASIN_X, BASIN_Y, BASIN_Z);
    this.spireMesh.visible = false;
    this.group.add(this.spireMesh);
  }

  private buildParticleSystem(): void {
    const tex = this.track(createWaterDropletTexture());
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(this.pAngle, 1));

    this.particleMat = this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uMap: { value: tex },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aAlpha;
          attribute float aAngle;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vAngle;
          void main() {
            vColor = aColor;
            vAlpha = aAlpha;
            vAngle = aAngle;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * (290.0 / max(1.0, -mv.z));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vAngle;
          void main() {
            if (vAlpha <= 0.005) discard;
            vec2 cUv = gl_PointCoord - 0.5;
            float distSq = dot(cUv, cUv);
            if (distSq > 0.25) discard;
            float c = cos(vAngle);
            float s = sin(vAngle);
            vec2 uv = vec2(c * cUv.x - s * cUv.y, s * cUv.x + c * cUv.y) + 0.5;
            vec4 t = texture2D(uMap, uv);
            float gauss = exp(-distSq * 14.0);
            float wisp = 0.8 + 0.2 * sin(uv.x * 12.0 + vAngle) * cos(uv.y * 12.0 - vAngle);
            gl_FragColor = vec4(vColor, mix(t.a, gauss, 0.55) * wisp * vAlpha);
          }
        `,
      })
    );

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
    opacity: number,
    drag: number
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
    this.pLife[i] = life;
    this.pAge[i] = 0;
    this.pOpacity[i] = opacity;
    this.pAlpha[i] = opacity;
    this.pDrag[i] = drag;
    this.pAngle[i] = Math.random() * Math.PI * 2;
  }

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.targetPressure[idx] = Math.max(0, Math.min(1.25, pressure));
    if (pressure > 0.25) {
      this.bankPulseBoost[idx] = Math.max(this.bankPulseBoost[idx], 0.22);
    }
  }

  getAllCurrentPressures(): number[] {
    return this.currentPressure.slice();
  }

  getTotalFlow(): number {
    return (
      Math.min(
        1,
        (this.currentPressure[IDX_MATRIX] * 0.42 +
          this.currentPressure[IDX_WIGGLE] * 0.22 +
          this.currentPressure[IDX_RING] * 0.16 +
          this.currentPressure[IDX_GEYSER] * 0.26) *
          this.masterPressure
      )
    );
  }

  getActiveJetPoints(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.activeJetPoints;
  }

  setMasterPressure(p: number): void {
    this.masterPressure = Math.max(0.25, Math.min(1.35, p));
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
  }

  setFanStyle(_style: FanStyle): void {}
  setArchMode(_mode: ArchMode): void {}
  setWiggleMode(mode: WiggleMode): void {
    this.wiggleMode = mode;
  }
  setCircleMode(mode: CircleMode): void {
    this.circleMode = mode;
  }
  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
  }
  setChaseSpeed(speed: number): void {
    this.chaseSpeed = Math.max(0.3, Math.min(2.6, speed));
  }
  setStrobe(enabled: boolean): void {
    this.strobeEnabled = enabled;
  }
  setDayFactor(df: number): void {
    this.dayFactor = df;
  }

  setRefractTexture(tex: THREE.Texture): void {
    for (const m of this.jetMats) {
      m.uniforms.uRefractMap.value = tex;
      m.uniforms.uHasRefract.value = 1.0;
    }
    this.domeMat.uniforms.uRefractMap.value = tex;
    this.domeMat.uniforms.uHasRefract.value = 1.0;
    this.spireMat.uniforms.uRefractMap.value = tex;
    this.spireMat.uniforms.uHasRefract.value = 1.0;
  }

  firePunch(_pattern: PunchPattern, strength = 1.0): void {
    this.bankPulseBoost[IDX_GEYSER] = Math.min(1.0, this.bankPulseBoost[IDX_GEYSER] + strength * 0.9);
    this.bankPulseBoost[IDX_MATRIX] = Math.min(1.0, this.bankPulseBoost[IDX_MATRIX] + strength * 0.55);
    this.onPunchShock?.(strength * 0.45);
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 3.2;
    this.bankPulseBoost[IDX_MATRIX] = 0.85;
    this.bankPulseBoost[IDX_WIGGLE] = 0.85;
    this.bankPulseBoost[IDX_RING] = 0.85;
    this.bankPulseBoost[IDX_GEYSER] = 1.0;
    this.onPunchShock?.(0.75);
  }

  triggerWaterPoint(worldX: number, worldZ: number): string[] {
    if (worldX < -7.5) {
      this.bankPulseBoost[IDX_RING] = 0.85;
      this.bankPulseBoost[IDX_GEYSER] = 0.9;
      return ['ring', 'geyser'];
    }
    if (Math.abs(worldZ) < 1.1) {
      this.bankPulseBoost[IDX_WIGGLE] = 0.85;
      return ['wiggle'];
    }
    this.bankPulseBoost[IDX_MATRIX] = 0.85;
    return ['matrix'];
  }

  applyFormation(formation: FormationId): void {
    if (formation === 'stop') {
      this.resetAll();
      return;
    }
    if (formation === 'finale') {
      this.targetPressure[IDX_MATRIX] = 1.0;
      this.targetPressure[IDX_WIGGLE] = 1.0;
      this.targetPressure[IDX_RING] = 0.95;
      this.targetPressure[IDX_GEYSER] = 1.0;
      this.chaseMode = 'all';
      this.triggerClimaxSurge();
    } else if (formation === 'side-arch') {
      // Mist & Spire
      this.targetPressure[IDX_MATRIX] = 0.2;
      this.targetPressure[IDX_WIGGLE] = 1.0;
      this.targetPressure[IDX_RING] = 0.7;
      this.targetPressure[IDX_GEYSER] = 1.0;
      this.wiggleMode = 'wave';
    } else if (formation === 'fan-punch') {
      // Pop-up Wave
      this.targetPressure[IDX_MATRIX] = 0.95;
      this.targetPressure[IDX_WIGGLE] = 0.35;
      this.targetPressure[IDX_RING] = 0.0;
      this.targetPressure[IDX_GEYSER] = 0.0;
      this.chaseMode = 'ltr';
    } else if (formation === 'whip-cross') {
      // Rock Basin Dome
      this.targetPressure[IDX_MATRIX] = 0.4;
      this.targetPressure[IDX_WIGGLE] = 0.45;
      this.targetPressure[IDX_RING] = 1.0;
      this.targetPressure[IDX_GEYSER] = 0.0;
    } else if (formation === 'aquatree') {
      // Calm Mist
      this.targetPressure[IDX_MATRIX] = 0.0;
      this.targetPressure[IDX_WIGGLE] = 0.65;
      this.targetPressure[IDX_RING] = 0.45;
      this.targetPressure[IDX_GEYSER] = 0.0;
    }
  }

  resetAll(): void {
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.jetHeights.fill(0);
    this.mistLevels.fill(0);
    this.climaxTimer = 0;
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, dt);
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    const pal = COLOR_PALETTES[this.paletteId] ?? COLOR_PALETTES.ogimachi;
    const night = 1 - this.dayFactor;
    const strobeMul =
      this.strobeEnabled && night > 0.2 ? (Math.floor(time * 12) % 2 === 0 ? 1.3 : 0.35) : 1.0;

    // Smooth pressure physics
    for (let i = 0; i < BANK_COUNT; i++) {
      this.bankPulseBoost[i] = Math.max(0, this.bankPulseBoost[i] - safeDt * 1.1);
      const climaxBoost =
        this.climaxTimer > 0 && (i === IDX_MATRIX || i === IDX_WIGGLE || i === IDX_RING || i === IDX_GEYSER)
          ? 0.72
          : 0;
      const goal = Math.min(1.2, this.targetPressure[i] + this.bankPulseBoost[i] + climaxBoost);
      const rate = goal > this.currentPressure[i] ? 7.0 : 3.2;
      this.currentPressure[i] = THREE.MathUtils.lerp(this.currentPressure[i], goal, Math.min(1, safeDt * rate));
    }

    const pMatrix = this.currentPressure[IDX_MATRIX] * this.masterPressure;
    const pMist = this.currentPressure[IDX_WIGGLE] * this.masterPressure;
    const pDome = this.currentPressure[IDX_RING] * this.masterPressure;
    const pSpire = this.currentPressure[IDX_GEYSER] * this.masterPressure;

    this.activeJetPoints.length = 0;

    // 1. Update 16 Pop-up Jets & RGB LED ground rings
    for (let i = 0; i < POPUP_COUNT; i++) {
      const p = this.popupCoords[i];
      let mod = 1.0;
      if (this.chaseMode === 'wave') {
        mod = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(p.col * 0.75 - time * 3.4 * this.chaseSpeed + p.row * 0.9));
      } else if (this.chaseMode === 'ltr') {
        const wave = ((time * 2.4 * this.chaseSpeed) % 8) - p.col;
        mod = Math.max(0.18, Math.exp(-Math.pow((wave + 8) % 8, 2) * 0.35));
      } else if (this.chaseMode === 'rtl') {
        const wave = ((time * 2.4 * this.chaseSpeed) % 8) - (7 - p.col);
        mod = Math.max(0.18, Math.exp(-Math.pow((wave + 8) % 8, 2) * 0.35));
      } else if (this.chaseMode === 'center-out') {
        const dist = Math.abs(p.col - 3.5);
        mod = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 4.0 * this.chaseSpeed - dist * 1.1));
      } else if (this.chaseMode === 'alternate') {
        mod = (p.col + p.row + Math.floor(time * 2.5 * this.chaseSpeed)) % 2 === 0 ? 1.0 : 0.25;
      }

      const targetH = pMatrix * 4.5 * mod;
      this.jetHeights[i] = THREE.MathUtils.lerp(this.jetHeights[i], targetH, Math.min(1, safeDt * 7.5));
      const h = this.jetHeights[i];

      const mesh = this.jetMeshes[i];
      const mat = this.jetMats[i];
      mesh.visible = h > 0.08;
      if (mesh.visible) {
        mesh.scale.set(0.85 + Math.min(0.45, h / 6.0), h, 0.85 + Math.min(0.45, h / 6.0));
        mat.uniforms.uTime.value = time + i * 0.19;
        mat.uniforms.uDayFactor.value = this.dayFactor;
        mat.uniforms.uColor.value.set(pal.colors[p.col % 3]);
        mat.uniforms.uOpacity.value = Math.min(0.92, h / 1.1) * strobeMul;
        if (h > 0.45) {
          this.activeJetPoints.push({ x: p.x, z: p.z, height: h });
        }
        // Subtle crown spray droplets
        if (Math.random() < safeDt * (8 + h * 4)) {
          this.tempCol.lerpColors(mat.uniforms.uColor.value, this.whiteCol, 0.6 + this.dayFactor * 0.35);
          this.spawnParticle(
            p.x + (Math.random() - 0.5) * 0.18,
            h * 0.92,
            p.z + (Math.random() - 0.5) * 0.18,
            (Math.random() - 0.5) * 0.9,
            0.8 + Math.random() * 1.4,
            (Math.random() - 0.5) * 0.9,
            0.3 + Math.random() * 0.28,
            0.55 + Math.random() * 0.3,
            this.tempCol,
            0.62,
            0.42
          );
        }
      }

      // Integrated RGB LED ring around each blue nozzle bezel
      const led = this.ledRingMats[i];
      led.color.set(pal.colors[p.col % 3]);
      led.opacity = night * Math.min(0.95, 0.28 + (h / 4.5) * 0.72) * strobeMul;
    }

    // 2. Update 6 Centerline Plaza Mist Emitters
    for (let i = 0; i < MIST_COUNT; i++) {
      let mod = 1.0;
      if (this.wiggleMode === 'wave') {
        mod = 0.55 + 0.45 * Math.sin(time * 2.4 * this.chaseSpeed + i * 0.9);
      } else if (this.wiggleMode === 'mirror') {
        mod = 0.5 + 0.5 * Math.sin(time * 2.8 * this.chaseSpeed + Math.abs(i - 2.5) * 1.1);
      } else if (this.wiggleMode === 'twist') {
        mod = (i + Math.floor(time * 2.0 * this.chaseSpeed)) % 2 === 0 ? 1.0 : 0.35;
      }
      const lvl = pMist * mod;
      this.mistLevels[i] = THREE.MathUtils.lerp(this.mistLevels[i], lvl, Math.min(1, safeDt * 4.5));
      const m = this.mistLevels[i];

      const halo = this.mistGlowMeshes[i];
      const hm = this.mistGlowMats[i];
      halo.visible = m > 0.04 && night > 0.12;
      if (halo.visible) {
        const s = 0.9 + m * 1.45;
        halo.scale.set(s, 0.45 + m * 0.62, s);
        hm.uniforms.uTime.value = time + i * 0.7;
        (hm.uniforms.uColor.value as THREE.Color).set(pal.colors[i % 3]);
        hm.uniforms.uOpacity.value = night * Math.min(0.42, m * 0.34) * strobeMul;
      }

      if (m > 0.12) {
        const spawns = Math.ceil((18 + m * 36) * safeDt);
        for (let s = 0; s < spawns; s++) {
          this.tempCol.set(pal.colors[i % 3]).lerp(this.whiteCol, 0.35 + this.dayFactor * 0.58);
          this.spawnParticle(
            this.mistX[i] + (Math.random() - 0.5) * 0.85,
            0.12 + Math.random() * 0.25,
            (Math.random() - 0.5) * 0.85,
            (Math.random() - 0.5) * 1.35,
            0.45 + Math.random() * 1.05 * m,
            (Math.random() - 0.5) * 1.35,
            1.45 + Math.random() * 1.45,
            1.15 + Math.random() * 0.75,
            this.tempCol,
            mix(0.38, 0.26, this.dayFactor) * m,
            1.25
          );
        }
        this.activeJetPoints.push({ x: this.mistX[i], z: 0, height: m * 1.2 });
      }
    }

    // 3. Update Rock Basin Cascade Dome & 8.5m Finale Spire
    let domeMod = 1.0;
    if (this.circleMode === 'bloom') {
      domeMod = 0.65 + 0.35 * Math.sin(time * 2.2 * this.chaseSpeed);
    }
    const domeH = pDome * 2.35 * domeMod;
    this.domeMesh.visible = domeH > 0.08;
    if (this.domeMesh.visible) {
      this.domeMesh.scale.set(0.85 + Math.min(0.55, domeH * 0.25), domeH, 0.85 + Math.min(0.55, domeH * 0.25));
      this.domeMat.uniforms.uTime.value = time;
      this.domeMat.uniforms.uDayFactor.value = this.dayFactor;
      this.domeMat.uniforms.uColor.value.set(pal.colors[1]);
      this.domeMat.uniforms.uOpacity.value = Math.min(0.88, domeH / 0.9) * strobeMul;
      const domeSpawns = Math.ceil((12 + pDome * 24) * safeDt);
      for (let s = 0; s < domeSpawns; s++) {
        const ang = Math.random() * Math.PI * 2;
        this.tempCol.set(pal.colors[1]).lerp(this.whiteCol, 0.6 + this.dayFactor * 0.36);
        this.spawnParticle(
          BASIN_X + Math.cos(ang) * 0.6,
          BASIN_Y + domeH * 0.65,
          BASIN_Z + Math.sin(ang) * 0.6,
          Math.cos(ang) * (0.9 + Math.random() * 1.1),
          0.9 + Math.random() * 1.4,
          Math.sin(ang) * (0.9 + Math.random() * 1.1),
          0.55 + Math.random() * 0.55,
          0.65 + Math.random() * 0.4,
          this.tempCol,
          0.52,
          0.5
        );
      }
    }

    const spireH = pSpire * 8.5;
    this.spireMesh.visible = spireH > 0.1;
    if (this.spireMesh.visible) {
      this.spireMesh.scale.set(0.85 + Math.min(0.55, pSpire * 0.55), spireH, 0.85 + Math.min(0.55, pSpire * 0.55));
      this.spireMat.uniforms.uTime.value = time * 1.25;
      this.spireMat.uniforms.uDayFactor.value = this.dayFactor;
      this.spireMat.uniforms.uColor.value.set(pal.colors[2]);
      this.spireMat.uniforms.uOpacity.value = Math.min(0.92, spireH / 2.2) * strobeMul;
      const spireSpawns = Math.ceil((18 + pSpire * 48) * safeDt);
      for (let s = 0; s < spireSpawns; s++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.4 + Math.random() * 1.8;
        this.tempCol.set(pal.colors[2]).lerp(this.whiteCol, 0.62 + this.dayFactor * 0.34);
        this.spawnParticle(
          BASIN_X + Math.cos(ang) * 0.3,
          BASIN_Y + spireH * (0.45 + Math.random() * 0.52),
          BASIN_Z + Math.sin(ang) * 0.3,
          Math.cos(ang) * speed,
          1.0 + Math.random() * 2.6,
          Math.sin(ang) * speed,
          0.65 + Math.random() * 0.85,
          0.75 + Math.random() * 0.5,
          this.tempCol,
          0.58,
          0.38
        );
      }
    }

    // Rock basin LED halo glow
    this.basinRingMat.color.set(pSpire > pDome ? pal.colors[2] : pal.colors[1]);
    this.basinRingMat.opacity = night * Math.min(0.85, 0.15 + Math.max(pDome, pSpire) * 0.72) * strobeMul;

    // 4. Integrate pooled particles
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
      this.pVel[i3 + 1] += GRAVITY * (this.pDrag[i] > 0.9 ? 0.12 : 0.65) * safeDt;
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
    for (const d of this.disposables) d.dispose();
  }
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
