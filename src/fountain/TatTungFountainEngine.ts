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
  TAT_TUNG_TOTAL_NOZZLES,
  WiggleMode,
} from '../types/fountain';
import { tatTungFrontCurveZ } from '../scene/TatTungScene';
import { createWaterDropletTexture } from '../scene/textures';

const BANK_COUNT = BANK_ORDER.length; // 10 (uses 4 slots: matrix=2, ring=4, fan=1, geyser=5)
const MAX_RIPPLES = 10;
const MAX_PARTICLES = 4000;
const GRAVITY = -14.2;

interface BubblerNode {
  x: number;
  yBase: number;
  z: number;
  bankIdx: number;
  colIdx: number;
  maxH: number;
  level: number;
  phase: number;
  burstTimer: number;
  plumeMesh: THREE.Mesh;
  plumeMat: THREE.ShaderMaterial;
  foamMesh: THREE.Mesh;
  foamMat: THREE.MeshBasicMaterial;
}

/**
 * Dedicated ambient garden fountain engine for Tat Tung Road Garden (Tung Chung),
 * built from reference Street View photos (11 nozzles across 4 calm garden banks, no music):
 *   [1] matrix (2): 6 Front Jets   — slender universal single-stream jets along the curved front basin
 *   [2] ring   (4): 1 Goblet       — flared morning-glory / tulip water veil in the rear pond
 *   [3] fan    (1): 3 Side Pool    — slender universal single-stream jets along the left L-return channel
 *   [4] geyser (5): 1 Center Boost — taller universal single-stream jet at the front basin center
 */
export class TatTungFountainEngine {
  readonly group = new THREE.Group();
  readonly nozzleCount = TAT_TUNG_TOTAL_NOZZLES; // 11

  private targetPressure: number[] = new Array(BANK_COUNT).fill(0);
  private currentPressure: number[] = new Array(BANK_COUNT).fill(0);
  private bankPulseBoost: number[] = new Array(BANK_COUNT).fill(0);
  private masterPressure = 1.0;

  private paletteId: PaletteId = 'garden';
  private chaseMode: ChaseMode = 'all';
  private chaseSpeed = 1.0;
  private dayFactor = 1.0;
  private climaxTimer = 0;

  // Exact-fit olive-slate reflecting pond water surfaces
  private pondMat!: THREE.ShaderMaterial;
  private mainWaterMesh!: THREE.Mesh;
  private alcoveWaterMesh!: THREE.Mesh;
  private ripples: THREE.Vector4[] = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
  private rippleCursor = 0;
  private currentTime = 0;

  // Frothy aerated bubbler plumes (6 front + 3 side + 2 boost = 11)
  private bubblers: BubblerNode[] = [];

  // Rear alcove flared morning-glory / goblet water veil (1)
  private gobletMesh!: THREE.Mesh;
  private gobletMat!: THREE.ShaderMaterial;
  private gobletFoamMesh!: THREE.Mesh;
  private gobletLevel = 0;

  // Splash & rim droplet spray particles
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

  private readonly tempColor = new THREE.Color();
  private readonly whiteColor = new THREE.Color('#f4faf9');
  private disposables: { dispose: () => void }[] = [];

  constructor() {
    this.group.visible = false;
    this.pAge.fill(999);
    this.pPos.fill(-50);

    this.buildPondWaterSurfaces();
    this.buildBubblers();
    this.buildAlcoveGoblet();
    this.buildParticleSystem();
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildPondWaterSurfaces(): void {
    this.pondMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDayFactor: { value: 1.0 },
        uGlowColor: { value: new THREE.Color('#f4c77b') },
        uGlowIntensity: { value: 0.4 },
        uRipples: { value: this.ripples },
        uReflectMap: { value: null as THREE.Texture | null },
        uReflectMatrix: { value: new THREE.Matrix4() },
        uHasReflect: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uReflectMatrix;
        varying vec3 vWorldPos;
        varying vec4 vReflectUv;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vReflectUv = uReflectMatrix * wp;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDayFactor;
        uniform vec3 uGlowColor;
        uniform float uGlowIntensity;
        uniform vec4 uRipples[${MAX_RIPPLES}];
        uniform sampler2D uReflectMap;
        uniform float uHasReflect;
        varying vec3 vWorldPos;
        varying vec4 vReflectUv;

        vec2 hash2(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453);
        }

        float voronoiCaustic(vec2 x, float t) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          float m1 = 8.0;
          float m2 = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = hash2(n + g);
              o = 0.5 + 0.45 * sin(t + 6.2831 * o);
              vec2 r = g + o - f;
              float d = dot(r, r);
              if (d < m1) { m2 = m1; m1 = d; }
              else if (d < m2) { m2 = d; }
            }
          }
          return smoothstep(0.28, 0.0, sqrt(m2) - sqrt(m1));
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float h = sin(p.x * 2.1 + uTime * 1.9) * 0.015
                  + cos(p.y * 2.4 - uTime * 1.6) * 0.012
                  + sin((p.x - p.y) * 3.8 + uTime * 2.7) * 0.008;
          float dx = cos(p.x * 2.1 + uTime * 1.9) * 0.03;
          float dz = -sin(p.y * 2.4 - uTime * 1.6) * 0.028;

          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 rip = uRipples[i];
            float age = uTime - rip.z;
            if (age > 0.0 && age < 2.6 && rip.w > 0.01) {
              vec2 d = p - rip.xy;
              float dist = length(d) + 0.001;
              float rad = age * 1.8;
              float ring = exp(-pow((dist - rad) * 3.4, 2.0));
              float fade = (1.0 - age / 2.6) * rip.w;
              float w = cos((dist - rad) * 16.0) * ring * fade * 0.09;
              dx += (d.x / dist) * w;
              dz += (d.y / dist) * w;
            }
          }

          vec3 N = normalize(vec3(-dx * 2.2, 1.0, -dz * 2.2));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);

          vec3 dayBase = vec3(0.24, 0.29, 0.23); // olive-slate park reflecting pool
          vec3 nightBase = vec3(0.05, 0.08, 0.07);
          vec3 base = mix(nightBase, dayBase, uDayFactor);

          // Dual-layer Voronoi caustics projected across the shallow sandstone basin floor
          float c1 = voronoiCaustic(p * 1.15 + vec2(uTime * 0.08, -uTime * 0.05), uTime * 1.25);
          float c2 = voronoiCaustic(p * 1.85 - vec2(uTime * 0.06, uTime * 0.07), uTime * 1.65);
          float caustics = pow(c1 * 0.6 + c2 * 0.45, 1.85);
          base += caustics * mix(vec3(0.1, 0.22, 0.18), vec3(0.32, 0.42, 0.36), uDayFactor);

          vec3 reflCol = mix(vec3(0.12, 0.17, 0.24), vec3(0.72, 0.78, 0.76), uDayFactor);
          if (uHasReflect > 0.5 && vReflectUv.w > 0.001) {
            vec2 ruv = vReflectUv.xy / vReflectUv.w + vec2(-dx, dz) * 0.055;
            vec3 planar = texture2D(uReflectMap, clamp(ruv, 0.002, 0.998)).rgb;
            reflCol = mix(reflCol, planar, 0.84);
          }
          vec3 col = mix(base, reflCol, clamp(fres * 0.78 + 0.18, 0.0, 0.88));

          // Soft warm underwater garden glow at dusk/night
          float nightAmt = 1.0 - uDayFactor;
          float shimmer = 0.7 + 0.3 * sin(h * 45.0 + uTime * 2.5);
          col += uGlowColor * uGlowIntensity * nightAmt * 0.28 * shimmer;

          // Delicate highlight on ripple crests
          float crest = smoothstep(0.04, 0.11, abs(dx) + abs(dz));
          col += vec3(0.86, 0.92, 0.9) * crest * mix(0.22, 0.32, uDayFactor);

          float alpha = mix(0.86, 0.78, uDayFactor);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // (a) Main curved-front L-shaped reflecting basin water (y = 0.42)
    const mainShape = new THREE.Shape();
    mainShape.moveTo(-10.35, -6.65);
    mainShape.lineTo(-6.48, -6.65);
    mainShape.lineTo(-6.48, -0.45);
    mainShape.lineTo(6.35, -0.45);
    for (let i = 32; i >= 0; i--) {
      const x = THREE.MathUtils.lerp(-10.35, 6.35, i / 32);
      mainShape.lineTo(x, tatTungFrontCurveZ(x) - 0.16);
    }
    mainShape.closePath();

    const mainGeo = this.track(new THREE.ShapeGeometry(mainShape, 24));
    mainGeo.rotateX(Math.PI / 2);
    this.mainWaterMesh = new THREE.Mesh(mainGeo, this.pondMat);
    this.mainWaterMesh.position.y = 0.42;
    this.group.add(this.mainWaterMesh);

    // (b) Upper rear sandstone alcove pond water (y = 0.58)
    const alcoveGeo = this.track(new THREE.PlaneGeometry(4.85, 3.32));
    alcoveGeo.rotateX(-Math.PI / 2);
    this.alcoveWaterMesh = new THREE.Mesh(alcoveGeo, this.pondMat);
    this.alcoveWaterMesh.position.set(-3.7, 0.62, -7.05);
    this.group.add(this.alcoveWaterMesh);
  }

  private createBubblerMat(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#fff2d6') },
        uDayFactor: { value: 1.0 },
        uAlpha: { value: 0.85 },
        uRefractMap: { value: null as THREE.Texture | null },
        uHasRefract: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uDayFactor;
        uniform float uAlpha;
        uniform sampler2D uRefractMap;
        uniform float uHasRefract;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          // Frothy aerated white mushroom-crest texture
          float froth = 0.62 + 0.38 * sin(vUv.y * 28.0 - uTime * 15.0 + vUv.x * 16.0);
          float streak = 0.72 + 0.28 * sin(vUv.x * 25.1327 - uTime * 6.0);
          float topFade = smoothstep(1.0, 0.62, vUv.y);
          float botFade = smoothstep(0.0, 0.06, vUv.y);
          float alpha = uAlpha * topFade * botFade * froth * streak;
          vec3 dayCol = mix(vec3(0.84, 0.9, 0.9), vec3(0.99, 1.0, 1.0), froth);
          vec3 nightCol = mix(vec3(0.88, 0.94, 0.95), uColor * 1.15, 0.48 + 0.4 * (1.0 - vUv.y));
          vec3 col = mix(nightCol, dayCol, uDayFactor * 0.88);
          if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
            vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
            vec2 disp = normalize(vWorldNormal).xy * 0.022;
            vec3 bg = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).rgb;
            col = mix(bg * vec3(0.92, 0.97, 0.96), col, 0.62);
          }
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }

  private addBubbler(x: number, yBase: number, z: number, bankIdx: number, colIdx: number, maxH: number, radius = 0.042): void {
    // Slender straight universal single-stream vertical nozzle tapering cleanly upward
    const geo = this.track(new THREE.CylinderGeometry(radius * 0.62, radius * 1.0, 1.0, 10, 6, true));
    geo.translate(0, 0.5, 0);
    const plumeMat = this.createBubblerMat();
    const plumeMesh = new THREE.Mesh(geo, plumeMat);
    plumeMesh.position.set(x, yBase, z);
    plumeMesh.visible = false;
    this.group.add(plumeMesh);

    // Small dark metallic universal nozzle tip emerging just below the waterline
    const tipGeo = this.track(new THREE.CylinderGeometry(0.028, 0.036, 0.14, 10));
    const tipMat = this.track(new THREE.MeshStandardMaterial({ color: '#3b4244', roughness: 0.38, metalness: 0.78 }));
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.position.set(x, yBase - 0.05, z);
    this.group.add(tipMesh);

    // Delicate crisp base splash ring around the universal jet
    const foamGeo = this.track(new THREE.RingGeometry(0.04, 0.22, 18));
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: '#f2f7f5',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    foamMesh.position.set(x, yBase + 0.012, z);
    this.group.add(foamMesh);

    this.bubblers.push({
      x,
      yBase,
      z,
      bankIdx,
      colIdx,
      maxH,
      level: 0,
      phase: colIdx * 1.17 + bankIdx * 0.6,
      burstTimer: 0,
      plumeMesh,
      plumeMat,
      foamMesh,
      foamMat,
    });
  }

  private buildBubblers(): void {
    // Bank [1] matrix (index 2): 6 Front Curved Universal Single-Stream Jets
    for (let i = 0; i < 6; i++) {
      const fx = THREE.MathUtils.lerp(-8.2, 4.4, i / 5);
      const fz = tatTungFrontCurveZ(fx) - 1.15;
      this.addBubbler(fx, 0.42, fz, 2, i, 1.55, 0.042);
    }

    // Bank [3] fan (index 1): 3 Side Channel Universal Jets along left L-return channel
    const sideZs = [-1.2, -3.2, -5.2];
    sideZs.forEach((sz, i) => {
      this.addBubbler(-8.45, 0.42, sz, 1, i, 1.35, 0.042);
    });

    // Bank [4] geyser (index 5): 1 Center Boost Universal Jet in the front basin center only
    this.addBubbler(-1.9, 0.42, tatTungFrontCurveZ(-1.9) - 1.15, 5, 0, 2.95, 0.052);
  }

  private buildAlcoveGoblet(): void {
    // Graceful flared morning-glory / inverted-cone water veil inside the rear sandstone alcove pond
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = 0.05 + Math.pow(t, 1.35) * 0.92;
      const y = t * 1.0 - Math.pow(Math.max(0, t - 0.65), 2.0) * 1.35;
      pts.push(new THREE.Vector2(r, Math.max(0, y)));
    }
    const geo = this.track(new THREE.LatheGeometry(pts, 28));

    this.gobletMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#fff2d6') },
        uDayFactor: { value: 1.0 },
        uAlpha: { value: 0.72 },
        uRefractMap: { value: null as THREE.Texture | null },
        uHasRefract: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          vUv = uv;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vClipPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uDayFactor;
        uniform float uAlpha;
        uniform sampler2D uRefractMap;
        uniform float uHasRefract;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec4 vClipPos;
        void main() {
          float ribs = 0.65 + 0.35 * sin(vUv.x * 50.265 + vUv.y * 8.0);
          float flow = 0.7 + 0.3 * sin(vUv.y * 22.0 - uTime * 11.0);
          float rimFade = smoothstep(1.0, 0.78, vUv.y);
          float stemFade = smoothstep(0.0, 0.08, vUv.y);
          float alpha = uAlpha * ribs * flow * rimFade * stemFade;
          vec3 dayCol = mix(vec3(0.84, 0.9, 0.9), vec3(0.99, 1.0, 1.0), ribs);
          vec3 nightCol = mix(vec3(0.85, 0.92, 0.92), uColor * 1.15, 0.55);
          vec3 col = mix(nightCol, dayCol, uDayFactor * 0.85);
          if (uHasRefract > 0.5 && vClipPos.w > 0.001) {
            vec2 suv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
            vec2 disp = normalize(vWorldNormal).xy * 0.028;
            vec3 bg = texture2D(uRefractMap, clamp(suv + disp, 0.002, 0.998)).rgb;
            col = mix(bg * vec3(0.93, 0.97, 0.96), col, 0.58);
          }
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.gobletMesh = new THREE.Mesh(geo, this.gobletMat);
    this.gobletMesh.position.set(-3.7, 0.62, -7.0);
    this.gobletMesh.visible = false;
    this.group.add(this.gobletMesh);

    const gFoamGeo = this.track(new THREE.RingGeometry(0.18, 1.05, 24));
    gFoamGeo.rotateX(-Math.PI / 2);
    this.gobletFoamMesh = new THREE.Mesh(
      gFoamGeo,
      new THREE.MeshBasicMaterial({ color: '#eef6f4', transparent: true, opacity: 0.0, depthWrite: false })
    );
    this.gobletFoamMesh.position.set(-3.7, 0.635, -7.0);
    this.group.add(this.gobletFoamMesh);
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
          gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(1.0, -mv.z)), 1.0, 48.0);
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

  private addRipple(x: number, z: number, intensity = 0.7): void {
    this.ripples[this.rippleCursor].set(x, z, this.currentTime, Math.min(1.2, intensity));
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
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
    opacity = 0.56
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
    this.pDrag[i] = 0.45;
    this.pAngle[i] = Math.random() * Math.PI * 2;
    this.pAlpha[i] = opacity;
  }

  // --- Shared Control API ---
  setDayFactor(df: number): void {
    this.dayFactor = df;
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.pondMat.uniforms.uReflectMap.value = reflectTex;
    this.pondMat.uniforms.uReflectMatrix.value = reflectMatrix;
    this.pondMat.uniforms.uHasReflect.value = 1.0;
  }

  setRefractTexture(tex: THREE.Texture): void {
    for (const b of this.bubblers) {
      b.plumeMat.uniforms.uRefractMap.value = tex;
      b.plumeMat.uniforms.uHasRefract.value = 1.0;
    }
    this.gobletMat.uniforms.uRefractMap.value = tex;
    this.gobletMat.uniforms.uHasRefract.value = 1.0;
  }

  getReflectHiddenObjects(): THREE.Object3D[] {
    return [this.mainWaterMesh, this.alcoveWaterMesh];
  }

  setMasterPressure(val: number): void {
    this.masterPressure = THREE.MathUtils.clamp(val, 0.2, 1.4);
  }

  setPalette(paletteId: PaletteId): void {
    this.paletteId = paletteId;
  }

  setFanStyle(_style: FanStyle): void {}
  setPunchPattern(_pattern: PunchPattern): void {}
  setWiggleMode(_mode: WiggleMode): void {}
  setCircleMode(_mode: CircleMode): void {}
  setStrobe(_enabled: boolean): void {}

  setChaseMode(mode: ChaseMode): void {
    this.chaseMode = mode;
  }

  setChaseSpeed(speed: number): void {
    this.chaseSpeed = THREE.MathUtils.clamp(speed, 0.3, 2.6);
  }

  setBankTarget(bank: BankId, pressure: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.targetPressure[idx] = THREE.MathUtils.clamp(pressure, 0, 1);
  }

  firePunch(_pattern?: PunchPattern, _strength = 1.0): void {
    this.bankPulseBoost[5] = 0.9;
  }

  triggerClimaxSurge(): void {
    this.climaxTimer = 2.0;
    this.bankPulseBoost[2] = 1.0;
    this.bankPulseBoost[4] = 1.0;
    this.bankPulseBoost[1] = 0.95;
    this.bankPulseBoost[5] = 1.0;
    this.addRipple(-1.9, tatTungFrontCurveZ(-1.9) - 1.15, 1.1);
    this.addRipple(-3.7, -7.0, 1.0);
  }

  triggerWaterPoint(wx: number, wz: number): BankId {
    this.addRipple(wx, wz, 0.95);
    let hitAny = false;
    for (const b of this.bubblers) {
      if (Math.hypot(b.x - wx, b.z - wz) < 2.6) {
        b.burstTimer = 1.1;
        hitAny = true;
      }
    }
    if (Math.hypot(wx + 3.7, wz + 7.0) < 2.4) {
      this.bankPulseBoost[4] = 0.95;
      return 'ring';
    }
    return hitAny ? 'matrix' : 'matrix';
  }

  applyFormation(formation: FormationId): void {
    this.targetPressure.fill(0);
    if (formation === 'stop') return;
    if (formation === 'finale') {
      // Full Garden
      this.targetPressure[2] = 0.95;
      this.targetPressure[4] = 1.0;
      this.targetPressure[1] = 0.9;
      this.targetPressure[5] = 0.95;
    } else if (formation === 'side-arch') {
      // Goblet Focus
      this.targetPressure[4] = 1.0;
      this.targetPressure[2] = 0.35;
    } else if (formation === 'fan-punch') {
      // Front Bubblers
      this.targetPressure[2] = 0.92;
      this.chaseMode = 'wave';
    } else if (formation === 'whip-cross') {
      // Quiet Cascade
      this.targetPressure[2] = 0.42;
      this.targetPressure[4] = 0.52;
      this.targetPressure[1] = 0.38;
      this.chaseMode = 'ltr';
    } else if (formation === 'aquatree') {
      // Calm Pool default matching the photos
      this.targetPressure[2] = 0.62;
      this.targetPressure[4] = 0.78;
      this.targetPressure[1] = 0.45;
      this.chaseMode = 'all';
    }
  }

  getAllCurrentPressures(): number[] {
    return [...this.currentPressure];
  }

  getTotalFlow(): number {
    const sum =
      this.currentPressure[2] +
      this.currentPressure[4] +
      this.currentPressure[1] +
      this.currentPressure[5];
    return Math.min(1, sum / 3.2);
  }

  resetAll(): void {
    this.targetPressure.fill(0);
    this.currentPressure.fill(0);
    this.bankPulseBoost.fill(0);
    this.gobletLevel = 0;
    this.gobletMesh.visible = false;
    for (const b of this.bubblers) {
      b.level = 0;
      b.burstTimer = 0;
      b.plumeMesh.visible = false;
      b.foamMat.opacity = 0;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pAge[i] = 999;
      this.pPos[i * 3 + 1] = -50;
    }
  }

  update(dt: number, time: number, _beatPhase: number): void {
    const safeDt = Math.min(0.05, dt);
    this.currentTime = time;
    if (this.climaxTimer > 0) this.climaxTimer = Math.max(0, this.climaxTimer - safeDt);

    const pal = COLOR_PALETTES[this.paletteId];

    for (const idx of [1, 2, 4, 5]) {
      this.bankPulseBoost[idx] = Math.max(0, this.bankPulseBoost[idx] - safeDt * 0.85);
      const climaxAdd = this.climaxTimer > 0 ? 0.95 : 0;
      const target = Math.min(1.05, Math.max(this.targetPressure[idx], this.bankPulseBoost[idx], climaxAdd));
      const rate = target > this.currentPressure[idx] ? 4.2 : 2.8;
      this.currentPressure[idx] = THREE.MathUtils.lerp(
        this.currentPressure[idx],
        target,
        Math.min(1, safeDt * rate)
      );
    }

    // 1. Update pond water surfaces
    this.pondMat.uniforms.uTime.value = time;
    this.pondMat.uniforms.uDayFactor.value = this.dayFactor;
    this.pondMat.uniforms.uGlowColor.value.set(pal.accent);
    this.pondMat.uniforms.uGlowIntensity.value = 0.25 + this.getTotalFlow() * 0.75;

    // 2. Update 11 frothy aerated bubbler plumes + surface foam rings
    for (const b of this.bubblers) {
      if (b.burstTimer > 0) b.burstTimer = Math.max(0, b.burstTimer - safeDt);
      b.plumeMat.uniforms.uTime.value = time;
      b.plumeMat.uniforms.uDayFactor.value = this.dayFactor;
      b.plumeMat.uniforms.uColor.value.set(pal.colors[b.colIdx % 3]);

      let mult = 0.88 + 0.12 * Math.sin(time * 2.6 + b.phase);
      if (b.bankIdx === 2) {
        const f = b.colIdx / 5;
        if (this.chaseMode === 'wave') mult = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(f * Math.PI * 2 - time * 2.4 * this.chaseSpeed));
        else if (this.chaseMode === 'ltr') mult = 0.35 + 0.65 * Math.max(0, Math.sin(f * 5 - time * 2.2 * this.chaseSpeed));
        else if (this.chaseMode === 'center-out') mult = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(Math.abs(f - 0.5) * 6 - time * 2.5 * this.chaseSpeed));
      }

      const p = Math.max(this.currentPressure[b.bankIdx], b.burstTimer > 0 ? 0.9 * b.burstTimer : 0);
      const targetH = p * b.maxH * mult * this.masterPressure;
      b.level = THREE.MathUtils.lerp(b.level, targetH, Math.min(1, safeDt * 6.5));

      const vis = b.level > 0.04;
      b.plumeMesh.visible = vis;
      if (vis) {
        const width = 0.85 + Math.min(0.25, b.level * 0.08);
        b.plumeMesh.scale.set(width, b.level, width);
        b.plumeMat.uniforms.uAlpha.value = Math.min(0.9, 0.48 + p * 0.4);
        b.foamMat.opacity = Math.min(0.42, 0.12 + p * 0.3);
        const fScale = 0.85 + 0.2 * Math.sin(time * 5.0 + b.phase) + b.level * 0.08;
        b.foamMesh.scale.set(fScale, fScale, 1);

        if (Math.random() < safeDt * (9 + p * 12)) {
          this.tempColor.lerpColors(new THREE.Color(pal.colors[b.colIdx % 3]), this.whiteColor, 0.58 + this.dayFactor * 0.4);
          const ang = Math.random() * Math.PI * 2;
          const out = 0.35 + Math.random() * 0.45;
          this.spawnParticle(
            b.x + (Math.random() - 0.5) * 0.06,
            b.yBase + b.level * (0.85 + Math.random() * 0.15),
            b.z + (Math.random() - 0.5) * 0.06,
            Math.cos(ang) * out,
            0.7 + Math.random() * 0.9,
            Math.sin(ang) * out,
            0.16 + Math.random() * 0.12,
            0.46 + Math.random() * 0.26,
            this.tempColor,
            0.52
          );
        }
        if (Math.random() < safeDt * 1.1) {
          this.addRipple(b.x, b.z, 0.36 * p);
        }
      } else {
        b.foamMat.opacity = 0;
      }
    }

    // 3. Update rear alcove flared morning-glory / goblet water veil
    const gp = this.currentPressure[4];
    this.gobletLevel = THREE.MathUtils.lerp(this.gobletLevel, gp * this.masterPressure, Math.min(1, safeDt * 4.5));
    this.gobletMesh.visible = this.gobletLevel > 0.05;
    if (this.gobletMesh.visible) {
      this.gobletMat.uniforms.uTime.value = time;
      this.gobletMat.uniforms.uDayFactor.value = this.dayFactor;
      this.gobletMat.uniforms.uColor.value.set(pal.colors[0]);
      this.gobletMat.uniforms.uAlpha.value = Math.min(0.76, 0.32 + this.gobletLevel * 0.44);
      const gh = 0.65 + this.gobletLevel * 1.65;
      const gw = 0.55 + this.gobletLevel * 0.62;
      this.gobletMesh.scale.set(gw, gh, gw);
      (this.gobletFoamMesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.5, this.gobletLevel * 0.45);
      this.gobletFoamMesh.scale.set(gw, gw, 1);

      if (Math.random() < safeDt * 16 * this.gobletLevel) {
        const ang = Math.random() * Math.PI * 2;
        const r = gw * 0.78;
        this.tempColor.lerpColors(new THREE.Color(pal.colors[0]), this.whiteColor, 0.5 + this.dayFactor * 0.45);
        this.spawnParticle(
          -3.7 + Math.cos(ang) * r,
          0.62 + gh * 0.65,
          -7.0 + Math.sin(ang) * r,
          Math.cos(ang) * 0.65,
          0.4 + Math.random() * 0.5,
          Math.sin(ang) * 0.65,
          0.22 + Math.random() * 0.14,
          0.45 + Math.random() * 0.2,
          this.tempColor,
          0.48
        );
      }
    } else {
      (this.gobletFoamMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // 4. Integrate splash particles
    const posAttr = this.particlePoints.geometry.attributes.position as THREE.BufferAttribute;
    const alphaAttr = this.particlePoints.geometry.attributes.aAlpha as THREE.BufferAttribute;
    const colAttr = this.particlePoints.geometry.attributes.aColor as THREE.BufferAttribute;
    const sizeAttr = this.particlePoints.geometry.attributes.aSize as THREE.BufferAttribute;
    const angleAttr = this.particlePoints.geometry.attributes.aAngle as THREE.BufferAttribute;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pAge[i] >= this.pLife[i]) continue;
      this.pAge[i] += safeDt;
      const i3 = i * 3;
      if (this.pAge[i] >= this.pLife[i] || this.pPos[i3 + 1] < 0.35) {
        this.pAlpha[i] = 0;
        this.pPos[i3 + 1] = -50;
        continue;
      }
      const drag = Math.exp(-this.pDrag[i] * safeDt);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 1] += GRAVITY * 0.6 * safeDt;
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
    this.pondMat.dispose();
    this.gobletMat.dispose();
    this.particlePoints.geometry.dispose();
    this.particleMat.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
