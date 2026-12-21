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
  NEYAGAWA_TOTAL_NOZZLES,
  PaletteId,
  PunchPattern,
  WiggleMode,
} from '../types/fountain';
import { createWaterDropletTexture } from '../scene/textures';

const BANK_COUNT = BANK_ORDER.length; // 10 (uses arch=7, ring=4, geyser=5, matrix=2)
const OUTER_ARCH_COUNT = 24;
const OUTER_R = 9.95;
const INNER_RING_COUNT = 12;
const INNER_R = 5.4;
const CROWN_COUNT = 6;
const CROWN_R = 0.9;
const MAX_PARTICLES = 9500;
const GRAVITY = -14.2;
const ARCH_SEGS = 28;
const ARCH_SIDES = 6;

const IDX_ARCH = BANK_ORDER.indexOf('arch'); // 7 (24 outer parabolic arches)
const IDX_RING = BANK_ORDER.indexOf('ring'); // 4 (12 inner spray ring jets)
const IDX_GEYSER = BANK_ORDER.indexOf('geyser'); // 5 (1 giant center frothy geyser)
const IDX_MATRIX = BANK_ORDER.indexOf('matrix'); // 2 (6 center crown frothy geysers)

/**
 * 43-nozzle daytime splash fountain engine for Osaka Neyagawa Park (大阪の寝屋川公園):
 *   - Bank 1 (arch,   24 units): Inward-angled parabolic streams around R = 9.95m forming a 360° dome
 *   - Bank 2 (ring,   12 units): Inner vertical/slightly-inward spray ring inside the drain at R = 5.4m
 *   - Bank 3 (geyser,  1 unit):  Towering thick frothy white central geyser up to 10m inside fence
 *   - Bank 4 (matrix,  6 units): 6 heavy frothy white foam columns ringing the central geyser up to 7.5m
 */
export class NeyagawaFountainEngine {
  readonly group = new THREE.Group();
  readonly nozzleCount = NEYAGAWA_TOTAL_NOZZLES; // 43

  private readonly onPunchShock?: (strength: number) => void;

  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  private paletteId: PaletteId = 'neyagawa';
  private archMode: ArchMode = 'bridge';
  private circleMode: CircleMode = 'crown';
  private chaseMode: ChaseMode = 'all';
  private chaseSpeed = 1.0;
  private dayFactor = 1.0;
  private climaxTimer = 0;

  // 24 parabolic outer arches
  private archMeshes: THREE.Mesh[] = [];
  private archMats: THREE.ShaderMaterial[] = [];
  private archHeights: number[] = new Array(OUTER_ARCH_COUNT).fill(0);

  // 12 inner ring spray jets (InstancedMesh)
  private innerMesh!: THREE.InstancedMesh;
  private innerMat!: THREE.ShaderMaterial;
  private innerHeights: number[] = new Array(INNER_RING_COUNT).fill(0);

  // 1 towering center frothy geyser + 6 frothy crown columns inside guardrail
  private centerMainMesh!: THREE.Mesh;
  private centerMainMat!: THREE.ShaderMaterial;
  private centerCrownMeshes: THREE.Mesh[] = [];
  private centerCrownMats: THREE.ShaderMaterial[] = [];
  private foamBillowTex!: THREE.CanvasTexture;
  private rainbowMesh!: THREE.Mesh;
  private rainbowMat!: THREE.ShaderMaterial;

  // Natural white splash & foam mist droplets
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
  private readonly whiteCol = new THREE.Color('#f7fcff');
  private readonly tempCol = new THREE.Color();
  private readonly activeJetPoints: { x: number; z: number; height: number }[] = [];

  constructor(onPunchShock?: (strength: number) => void) {
    this.onPunchShock = onPunchShock;
    this.group.visible = false;

    this.pAge.fill(999);
    this.pPos.fill(-50);

    this.buildOuterParabolicArches();
    this.buildInnerRingJets();
    this.buildCenterFrothyGeysers();
    this.buildRainbowMistArc();
    this.buildParticleSystem();
  }

  private buildOuterParabolicArches(): void {
    // Shared tubular arch geometry deformed dynamically in vertex shader or CPU buffer
    for (let i = 0; i < OUTER_ARCH_COUNT; i++) {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array((ARCH_SEGS + 1) * (ARCH_SIDES + 1) * 3);
      const norms = new Float32Array((ARCH_SEGS + 1) * (ARCH_SIDES + 1) * 3);
      const uvs = new Float32Array((ARCH_SEGS + 1) * (ARCH_SIDES + 1) * 2);
      const indices: number[] = [];

      for (let s = 0; s <= ARCH_SEGS; s++) {
        const u = s / ARCH_SEGS;
        for (let k = 0; k <= ARCH_SIDES; k++) {
          const vi = s * (ARCH_SIDES + 1) + k;
          uvs[vi * 2] = u;
          uvs[vi * 2 + 1] = k / ARCH_SIDES;
        }
      }
      for (let s = 0; s < ARCH_SEGS; s++) {
        for (let k = 0; k < ARCH_SIDES; k++) {
          const a = s * (ARCH_SIDES + 1) + k;
          const b = a + ARCH_SIDES + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#eef9ff') },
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
            float flow = 0.72 + 0.28 * sin(vUv.x * 38.0 - uTime * 22.0);
            float breakUp = mix(1.0, 0.56 + 0.44 * sin(vUv.x * 65.0 + vUv.y * 12.0 - uTime * 18.0), smoothstep(0.45, 0.95, vUv.x));
            float startFade = smoothstep(0.0, 0.04, vUv.x);
            float endFade = smoothstep(1.0, 0.84, vUv.x);

            // Physically inspired Fresnel liquid refraction rim & sunlit specular glint
            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0), 2.2);
            vec3 sunDir = normalize(vec3(16.0, 48.0, 18.0));
            vec3 H = normalize(sunDir + V);
            float spec = pow(max(abs(dot(N, H)), 0.0), 42.0) * 0.65 * uDayFactor;

            // Core refracts real background scene (with subtle RGB dispersion) when refract RT is bound
            vec3 refractCore = mix(uColor, vec3(0.72, 0.91, 0.99), uDayFactor * 0.8);
            if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
              vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
              vec2 disp = N.xy * 0.028;
              vec3 bg;
              bg.r = texture2D(uRefractMap, clamp(suv + disp + vec2(0.003, 0.0), 0.002, 0.998)).r;
              bg.g = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).g;
              bg.b = texture2D(uRefractMap, clamp(suv + disp - vec2(0.003, 0.0), 0.002, 0.998)).b;
              refractCore = mix(bg * vec3(0.9, 0.97, 1.0), refractCore, 0.48);
            }
            vec3 rimFlash = vec3(0.99, 1.0, 1.0);
            vec3 col = mix(refractCore, rimFlash, clamp(fresnel * 0.85 + flow * 0.25, 0.0, 1.0)) + vec3(spec);

            // Subtle prismatic dispersion shimmer along upper sunlit arch crest
            float crest = sin(clamp((vUv.x - 0.24) / 0.56, 0.0, 1.0) * 3.14159);
            float prismPhase = vUv.x * 16.0 + vUv.y * 6.283 + uTime * 2.2;
            vec3 prism = 0.5 + 0.5 * cos(prismPhase + vec3(0.0, 2.094, 4.188));
            col = mix(col, prism, crest * fresnel * 0.16 * uDayFactor);

            float alpha = uOpacity * startFade * endFade * mix(0.68, 1.0, fresnel) * flow * breakUp;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.archMeshes.push(mesh);
      this.archMats.push(mat);
    }
  }

  private updateArchGeometry(idx: number, height: number): void {
    const mesh = this.archMeshes[idx];
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const norm = mesh.geometry.attributes.normal as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const nArr = norm.array as Float32Array;

    const ang = (idx / OUTER_ARCH_COUNT) * Math.PI * 2;
    const sx = Math.cos(ang) * OUTER_R;
    const sz = Math.sin(ang) * OUTER_R;
    // Aim strictly inward across the circular drain toward R = 3.1m..4.2m depending on pressure
    const reach = 2.0 + Math.min(1, height / 5.5) * 4.7;
    const ex = Math.cos(ang) * (OUTER_R - reach);
    const ez = Math.sin(ang) * (OUTER_R - reach);
    const perpX = -Math.sin(ang);
    const perpZ = Math.cos(ang);

    for (let s = 0; s <= ARCH_SEGS; s++) {
      const t = s / ARCH_SEGS;
      const cx = sx + (ex - sx) * t;
      const cz = sz + (ez - sz) * t;
      const cy = Math.max(-0.04, 4.0 * height * t * (1 - t) - 0.03);
      // Thin crisp nozzle base widening softly as the arc sprays out near landing
      const rad = 0.036 + t * 0.055;

      // Tangent approx for perpendicular ring orientation
      const tx = ex - sx;
      const tz = ez - sz;
      const ty = 4.0 * height * (1 - 2 * t);
      const tLen = Math.hypot(tx, ty, tz) || 1;
      const nX = (-ty * (tx / tLen)) / tLen;
      const nY = Math.hypot(tx, tz) / tLen;
      const nZ = (-ty * (tz / tLen)) / tLen;

      for (let k = 0; k <= ARCH_SIDES; k++) {
        const theta = (k / ARCH_SIDES) * Math.PI * 2;
        const c = Math.cos(theta);
        const sn = Math.sin(theta);
        const ox = perpX * c + nX * sn;
        const oy = nY * sn;
        const oz = perpZ * c + nZ * sn;
        const oLen = Math.hypot(ox, oy, oz) || 1;
        const vi = (s * (ARCH_SIDES + 1) + k) * 3;
        arr[vi] = cx + ox * rad;
        arr[vi + 1] = cy + oy * rad;
        arr[vi + 2] = cz + oz * rad;
        nArr[vi] = ox / oLen;
        nArr[vi + 1] = oy / oLen;
        nArr[vi + 2] = oz / oLen;
      }
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;
  }

  private buildInnerRingJets(): void {
    const geo = new THREE.CylinderGeometry(0.055, 0.042, 1.0, 8, 6, true);
    geo.translate(0, 0.5, 0);

    this.innerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#9beeff') },
        uDayFactor: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uDayFactor;
        varying vec2 vUv;
        void main() {
          float ripple = 0.72 + 0.28 * sin(vUv.y * 28.0 - uTime * 19.0);
          float tipFade = smoothstep(1.0, 0.65, vUv.y);
          float baseFade = smoothstep(0.0, 0.04, vUv.y);
          float alpha = tipFade * baseFade * 0.78 * ripple;
          vec3 col = mix(uColor * 1.1, vec3(0.95, 0.99, 1.0), uDayFactor * 0.85);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.innerMesh = new THREE.InstancedMesh(geo, this.innerMat, INNER_RING_COUNT);
    this.innerMesh.frustumCulled = false;
    this.group.add(this.innerMesh);
  }

  private createFoamShaderMaterial(isMain: boolean): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#f7fcff') },
        uOpacity: { value: 0 },
        uDayFactor: { value: 1.0 },
        uSpeed: { value: isMain ? 14.0 : 12.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uSpeed;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Billowing frothy outward turbulence toward upper plume
          float swell = 1.0 + 0.25 * sin(uv.y * 14.0 - uTime * uSpeed) * smoothstep(0.08, 0.85, uv.y);
          p.x *= swell;
          p.z *= swell;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uDayFactor;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          float froth1 = 0.65 + 0.35 * sin(vUv.y * 26.0 - uTime * 15.0 + vUv.x * 12.56);
          float froth2 = 0.72 + 0.28 * cos(vUv.y * 42.0 - uTime * 21.0 - vUv.x * 18.84);
          float baseFade = smoothstep(0.0, 0.05, vUv.y);
          float tipFade = smoothstep(1.0, 0.64, vUv.y);

          // Sunlit Fresnel rim-scattering & warm backlit foam depth
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0), 1.85);
          vec3 sunDir = normalize(vec3(16.0, 48.0, 18.0));
          float scatter = pow(max(0.0, dot(V, -sunDir)), 2.5) * 0.35 * uDayFactor;

          float alpha = uOpacity * baseFade * tipFade * froth1 * froth2;
          vec3 dayFoam = mix(vec3(0.84, 0.92, 0.97), vec3(1.0, 0.99, 0.97), clamp(froth1 * 0.7 + fresnel * 0.45 + scatter, 0.0, 1.0));
          vec3 col = mix(uColor * 1.12, dayFoam, uDayFactor * 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }

  private buildCenterFrothyGeysers(): void {
    // Giant central frothy white column inside R = 1.85m fence (max 10m)
    const mainGeo = new THREE.CylinderGeometry(0.68, 0.22, 1.0, 14, 10, true);
    mainGeo.translate(0, 0.5, 0);
    this.centerMainMat = this.createFoamShaderMaterial(true);
    this.centerMainMesh = new THREE.Mesh(mainGeo, this.centerMainMat);
    this.centerMainMesh.position.set(0, 0.08, 0);
    this.centerMainMesh.scale.set(1, 0.001, 1);
    this.group.add(this.centerMainMesh);

    // 6 heavy frothy crown geysers ringing the central column (max 7.5m)
    const subGeo = new THREE.CylinderGeometry(0.42, 0.14, 1.0, 10, 8, true);
    subGeo.translate(0, 0.5, 0);
    for (let i = 0; i < CROWN_COUNT; i++) {
      const ang = (i / CROWN_COUNT) * Math.PI * 2;
      const mat = this.createFoamShaderMaterial(false);
      const mesh = new THREE.Mesh(subGeo, mat);
      mesh.position.set(Math.cos(ang) * CROWN_R, 0.06, Math.sin(ang) * CROWN_R);
      mesh.scale.set(1, 0.001, 1);
      this.group.add(mesh);
      this.centerCrownMeshes.push(mesh);
      this.centerCrownMats.push(mat);
    }
  }

  private buildRainbowMistArc(): void {
    // Soft translucent sunlit rainbow arc refracting through Neyagawa's giant 10m spray mist
    const geo = new THREE.RingGeometry(2.2, 3.6, 40, 1, 0, Math.PI);
    this.rainbowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vLocal;
        void main() {
          vLocal = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vLocal;
        void main() {
          float r = length(vLocal);
          float t = clamp((r - 2.2) / 1.4, 0.0, 1.0);
          float ang = atan(vLocal.y, vLocal.x);
          float arcFade = smoothstep(0.0, 0.55, ang) * smoothstep(3.14159, 2.58, ang);
          float bandFade = smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.72, t);
          float shimmer = 0.85 + 0.15 * sin(uTime * 1.8 + ang * 3.0);
          // Natural spectral arc (violet inner -> blue -> green -> yellow -> red outer)
          vec3 spectrum = 0.5 + 0.5 * cos(6.28318 * (0.78 - t * 0.68) + vec3(0.0, 2.094, 4.188));
          float alpha = uOpacity * arcFade * bandFade * shimmer;
          gl_FragColor = vec4(spectrum * alpha, alpha);
        }
      `,
    });
    this.rainbowMesh = new THREE.Mesh(geo, this.rainbowMat);
    this.rainbowMesh.position.set(1.4, 2.6, 0.4);
    this.rainbowMesh.rotation.y = -0.2;
    this.rainbowMesh.visible = false;
    this.group.add(this.rainbowMesh);
  }

  private buildParticleSystem(): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.pAlpha, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(this.pAngle, 1));

    this.foamBillowTex = createWaterDropletTexture();
    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uMap: { value: this.foamBillowTex },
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
          gl_PointSize = clamp(aSize * uPixelRatio * (210.0 / max(1.0, -mv.z)), 1.0, 96.0);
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
    opacity = 0.62,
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
    for (const m of this.archMats) {
      m.uniforms.uRefractMap.value = tex;
      m.uniforms.uHasRefract.value = 1.0;
    }
  }

  setMasterPressure(val: number): void {
    this.masterPressure = THREE.MathUtils.clamp(val, 0.2, 1.4);
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
  }

  setFanStyle(_style: FanStyle): void {}
  setPunchPattern(_pattern: PunchPattern): void {}
  setArchMode(mode: ArchMode): void {
    this.archMode = mode;
  }
  setCircleMode(mode: CircleMode): void {
    this.circleMode = mode;
  }
  setWiggleMode(_mode: WiggleMode): void {}
  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
  }
  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.6);
  }
  setStrobe(_enabled: boolean): void {}

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    if (idx !== IDX_ARCH && idx !== IDX_RING && idx !== IDX_GEYSER && idx !== IDX_MATRIX) return;
    this.targetPressure[idx] = THREE.MathUtils.clamp(pressure, 0, 1);
  }

  firePunch(_pattern?: PunchPattern, strength = 1.0): void {
    this.bankPulseBoost[IDX_GEYSER] = Math.max(this.bankPulseBoost[IDX_GEYSER], strength);
    this.bankPulseBoost[IDX_MATRIX] = Math.max(this.bankPulseBoost[IDX_MATRIX], strength * 0.9);
    this.onPunchShock?.(strength * 0.45);
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 2.4;
    this.bankPulseBoost[IDX_ARCH] = 1.0;
    this.bankPulseBoost[IDX_RING] = 1.0;
    this.bankPulseBoost[IDX_GEYSER] = 1.0;
    this.bankPulseBoost[IDX_MATRIX] = 1.0;
    this.onPunchShock?.(0.65);
  }

  triggerWaterPoint(wx: number, wz: number): BankId {
    const dist = Math.hypot(wx, wz);
    if (dist < 2.8) {
      this.bankPulseBoost[IDX_GEYSER] = Math.max(this.bankPulseBoost[IDX_GEYSER], 0.95);
      this.bankPulseBoost[IDX_MATRIX] = Math.max(this.bankPulseBoost[IDX_MATRIX], 0.9);
      return 'geyser';
    }
    if (dist < 7.2) {
      this.bankPulseBoost[IDX_RING] = Math.max(this.bankPulseBoost[IDX_RING], 0.9);
      return 'ring';
    }
    this.bankPulseBoost[IDX_ARCH] = Math.max(this.bankPulseBoost[IDX_ARCH], 0.95);
    return 'arch';
  }

  applyFormation(formation: FormationId): void {
    this.targetPressure.fill(0);
    if (formation === 'stop') return;
    if (formation === 'finale') {
      this.targetPressure[IDX_ARCH] = 1.0;
      this.targetPressure[IDX_RING] = 0.95;
      this.targetPressure[IDX_GEYSER] = 1.0;
      this.targetPressure[IDX_MATRIX] = 0.96;
      this.triggerClimaxSurge();
    } else if (formation === 'side-arch') {
      this.targetPressure[IDX_ARCH] = 0.92;
      this.targetPressure[IDX_RING] = 0.55;
    } else if (formation === 'fan-punch') {
      this.targetPressure[IDX_GEYSER] = 0.95;
      this.targetPressure[IDX_MATRIX] = 0.88;
      this.targetPressure[IDX_ARCH] = 0.68;
    } else if (formation === 'whip-cross') {
      this.targetPressure[IDX_ARCH] = 0.85;
      this.targetPressure[IDX_RING] = 0.8;
    } else if (formation === 'aquatree') {
      this.targetPressure[IDX_ARCH] = 0.45;
      this.targetPressure[IDX_RING] = 0.42;
      this.targetPressure[IDX_GEYSER] = 0.35;
    }
  }

  getAllCurrentPressures(): number[] {
    return [...this.currentPressure];
  }

  getTotalFlow(): number {
    return Math.min(
      1,
      (this.currentPressure[IDX_ARCH] * 0.3 +
        this.currentPressure[IDX_RING] * 0.2 +
        this.currentPressure[IDX_GEYSER] * 0.28 +
        this.currentPressure[IDX_MATRIX] * 0.22) *
        this.masterPressure
    );
  }

  getActiveJetPoints(): ReadonlyArray<{ x: number; z: number; height: number }> {
    return this.activeJetPoints;
  }

  resetAll(): void {
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.climaxTimer = 0;
    this.activeJetPoints.length = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pPos[i * 3 + 1] = -50;
    }
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, dt);
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    const pal = COLOR_PALETTES[this.paletteId];
    const activeIndices = [IDX_ARCH, IDX_RING, IDX_GEYSER, IDX_MATRIX];
    for (const idx of activeIndices) {
      this.bankPulseBoost[idx] = Math.max(0, this.bankPulseBoost[idx] - safeDt * 0.65);
      const climaxAdd = this.climaxTimer > 0 ? 1.0 : 0;
      const target = Math.min(1.05, Math.max(this.targetPressure[idx], this.bankPulseBoost[idx], climaxAdd));
      const rate = target > this.currentPressure[idx] ? 3.8 : 2.5;
      this.currentPressure[idx] = THREE.MathUtils.lerp(
        this.currentPressure[idx],
        target,
        Math.min(1, safeDt * rate)
      );
    }

    const pArch = this.currentPressure[IDX_ARCH] * this.masterPressure;
    const pRing = this.currentPressure[IDX_RING] * this.masterPressure;
    const pGeyser = this.currentPressure[IDX_GEYSER] * this.masterPressure;
    const pCrown = this.currentPressure[IDX_MATRIX] * this.masterPressure;

    // 1. Update 24 outer inward-arching parabolic streams
    this.activeJetPoints.length = 0;
    for (let i = 0; i < OUTER_ARCH_COUNT; i++) {
      let mod = 1.0;
      const ang = (i / OUTER_ARCH_COUNT) * Math.PI * 2;
      if (this.archMode === 'alternate') {
        mod = (i + Math.floor(time * this.chaseSpeed * 1.4)) % 2 === 0 ? 1.0 : 0.35;
      } else if (this.archMode === 'sweep') {
        mod = 0.55 + 0.45 * Math.sin(ang * 2.0 - time * this.chaseSpeed * 2.4);
      } else if (this.archMode === 'left') {
        mod = Math.cos(ang) < 0.15 ? 1.0 : 0.2;
      } else if (this.archMode === 'right') {
        mod = Math.cos(ang) > -0.15 ? 1.0 : 0.2;
      }

      const targetH = pArch * 5.2 * mod;
      this.archHeights[i] = THREE.MathUtils.lerp(this.archHeights[i], targetH, Math.min(1, safeDt * 6.5));
      const h = this.archHeights[i];

      const mat = this.archMats[i];
      mat.uniforms.uTime.value = time + i * 0.19;
      mat.uniforms.uDayFactor.value = this.dayFactor;
      mat.uniforms.uColor.value.set(pal.colors[i % 3]);
      mat.uniforms.uOpacity.value = Math.min(0.86, h / 2.2);

      if (h > 0.08) {
        this.archMeshes[i].visible = true;
        this.updateArchGeometry(i, h);
        if (h > 0.35) {
          const reach = 2.0 + Math.min(1, h / 5.5) * 4.7;
          const landR = OUTER_R - reach;
          this.activeJetPoints.push({ x: Math.cos(ang) * landR, z: Math.sin(ang) * landR, height: h });
        }

        // Spray droplets along arc landing zone
        if (Math.random() < safeDt * (3.0 + (h / 5.2) * 14.0)) {
          const reach = 2.0 + Math.min(1, h / 5.5) * 4.7;
          const t = 0.55 + Math.random() * 0.45;
          const r = OUTER_R - reach * t;
          const py = Math.max(0.05, 4.0 * h * t * (1 - t));
          this.tempCol.lerpColors(mat.uniforms.uColor.value, this.whiteCol, 0.72 + this.dayFactor * 0.24);
          this.spawnParticle(
            Math.cos(ang) * r + (Math.random() - 0.5) * 0.2,
            py,
            Math.sin(ang) * r + (Math.random() - 0.5) * 0.2,
            -Math.cos(ang) * (1.2 + Math.random() * 1.4),
            0.6 + Math.random() * 1.4,
            -Math.sin(ang) * (1.2 + Math.random() * 1.4),
            0.38 + Math.random() * 0.34,
            0.55 + Math.random() * 0.35,
            this.tempCol,
            0.58,
            0.4
          );
        }
      } else {
        this.archMeshes[i].visible = false;
      }
    }

    // 2. Update 12 inner ring spray jets (slightly angled inward)
    this.innerMat.uniforms.uTime.value = time;
    this.innerMat.uniforms.uDayFactor.value = this.dayFactor;
    this.innerMat.uniforms.uColor.value.set(pal.colors[1]);
    for (let i = 0; i < INNER_RING_COUNT; i++) {
      const ang = (i / INNER_RING_COUNT) * Math.PI * 2;
      let mod = 1.0;
      if (this.circleMode === 'spin') {
        mod = 0.45 + 0.55 * Math.sin(ang - time * this.chaseSpeed * 2.8);
      } else if (this.circleMode === 'spiral') {
        mod = (i + Math.floor(time * 2.2 * this.chaseSpeed)) % 2 === 0 ? 1.0 : 0.4;
      } else if (this.circleMode === 'bloom') {
        mod = 0.65 + 0.35 * Math.sin(time * 2.4 * this.chaseSpeed);
      }
      const targetH = pRing * 3.4 * mod;
      this.innerHeights[i] = THREE.MathUtils.lerp(this.innerHeights[i], targetH, Math.min(1, safeDt * 6.5));
      const h = this.innerHeights[i];

      this.dummy.position.set(Math.cos(ang) * INNER_R, -0.02, Math.sin(ang) * INNER_R);
      // Slight inward cant toward center
      this.dummy.rotation.set(0, -ang, 0.22);
      this.dummy.scale.set(h > 0.08 ? 0.9 + (h / 3.4) * 0.35 : 0.001, Math.max(0.001, h), h > 0.08 ? 0.9 + (h / 3.4) * 0.35 : 0.001);
      this.dummy.updateMatrix();
      this.innerMesh.setMatrixAt(i, this.dummy.matrix);
      if (h > 0.35) {
        this.activeJetPoints.push({ x: Math.cos(ang) * INNER_R, z: Math.sin(ang) * INNER_R, height: h });
      }
    }
    this.innerMesh.instanceMatrix.needsUpdate = true;

    // 3. Update 1 giant frothy white center geyser + 6 frothy crown columns inside fence
    const mainH = pGeyser * 9.8;
    if (mainH > 0.5) {
      this.activeJetPoints.push({ x: 0, z: 0, height: mainH });
    }
    this.centerMainMat.uniforms.uTime.value = time;
    this.centerMainMat.uniforms.uDayFactor.value = this.dayFactor;
    this.centerMainMat.uniforms.uColor.value.set(pal.colors[0]);
    this.centerMainMat.uniforms.uOpacity.value = Math.min(0.92, mainH / 2.2);
    this.centerMainMesh.visible = mainH > 0.08;
    this.centerMainMesh.scale.set(
      0.88 + Math.min(0.55, pGeyser * 0.55),
      Math.max(0.001, mainH),
      0.88 + Math.min(0.55, pGeyser * 0.55)
    );

    // Subtle sunlit rainbow refracting in the center spray cloud on bright days
    const rbTarget =
      this.dayFactor > 0.55 && pGeyser > 0.45
        ? ((this.dayFactor - 0.55) / 0.45) * Math.min(1, (pGeyser - 0.45) / 0.45) * 0.28
        : 0;
    this.rainbowMat.uniforms.uTime.value = time;
    this.rainbowMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      this.rainbowMat.uniforms.uOpacity.value,
      rbTarget,
      Math.min(1, safeDt * 3.0)
    );
    this.rainbowMesh.visible = this.rainbowMat.uniforms.uOpacity.value > 0.01;

    // Dense billowing white foam spray around center big geyser
    if (mainH > 0.8) {
      const spawns = Math.ceil((18 + pGeyser * 55) * safeDt);
      for (let s = 0; s < spawns; s++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.6 + Math.random() * 2.2;
        this.tempCol.lerpColors(this.centerMainMat.uniforms.uColor.value, this.whiteCol, 0.82 + this.dayFactor * 0.16);
        this.spawnParticle(
          Math.cos(ang) * (0.15 + Math.random() * 0.55),
          mainH * (0.45 + Math.random() * 0.52),
          Math.sin(ang) * (0.15 + Math.random() * 0.55),
          Math.cos(ang) * speed,
          1.2 + Math.random() * 3.0,
          Math.sin(ang) * speed,
          0.75 + Math.random() * 0.95,
          0.8 + Math.random() * 0.55,
          this.tempCol,
          0.66,
          0.35
        );
      }
    }

    for (let i = 0; i < CROWN_COUNT; i++) {
      let mod = 1.0;
      const ang = (i / CROWN_COUNT) * Math.PI * 2;
      if (this.chaseMode === 'wave') {
        mod = 0.55 + 0.45 * Math.sin(ang + time * 2.8 * this.chaseSpeed);
      } else if (this.chaseMode === 'alternate') {
        mod = (i + Math.floor(time * 2.2 * this.chaseSpeed)) % 2 === 0 ? 1.0 : 0.4;
      }
      const ch = pCrown * 7.2 * mod;
      const mat = this.centerCrownMats[i];
      mat.uniforms.uTime.value = time + i * 0.31;
      mat.uniforms.uDayFactor.value = this.dayFactor;
      mat.uniforms.uColor.value.set(pal.colors[2]);
      mat.uniforms.uOpacity.value = Math.min(0.88, ch / 2.2);
      this.centerCrownMeshes[i].visible = ch > 0.08;
      this.centerCrownMeshes[i].scale.set(
        0.85 + Math.min(0.45, pCrown * 0.45),
        Math.max(0.001, ch),
        0.85 + Math.min(0.45, pCrown * 0.45)
      );

      if (ch > 1.0 && Math.random() < safeDt * 18.0) {
        this.tempCol.lerpColors(mat.uniforms.uColor.value, this.whiteCol, 0.8 + this.dayFactor * 0.18);
        this.spawnParticle(
          Math.cos(ang) * CROWN_R + (Math.random() - 0.5) * 0.35,
          ch * (0.65 + Math.random() * 0.32),
          Math.sin(ang) * CROWN_R + (Math.random() - 0.5) * 0.35,
          Math.cos(ang) * (0.8 + Math.random() * 1.4),
          0.9 + Math.random() * 2.0,
          Math.sin(ang) * (0.8 + Math.random() * 1.4),
          0.55 + Math.random() * 0.65,
          0.7 + Math.random() * 0.45,
          this.tempCol,
          0.6,
          0.38
        );
      }
    }

    // 4. Integrate spray & foam mist particles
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
    for (const m of this.archMeshes) m.geometry.dispose();
    for (const m of this.archMats) m.dispose();
    this.innerMesh.geometry.dispose();
    this.innerMat.dispose();
    this.centerMainMesh.geometry.dispose();
    this.centerMainMat.dispose();
    for (const m of this.centerCrownMeshes) m.geometry.dispose();
    for (const m of this.centerCrownMats) m.dispose();
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
    this.foamBillowTex.dispose();
    this.rainbowMesh.geometry.dispose();
    this.rainbowMat.dispose();
  }
}
