import * as THREE from 'three';
import { AudioEnergy, PaletteSpec } from '../types/fountain';
import { FoliageSystem } from './FoliageBuilder';
import { OgimachiActiveJet, OgimachiCrowd } from './OgimachiCrowd';

function seededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createPermeableYellowDeckTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  // Warm pale-yellow / cream-beige permeable concrete clearly visible in reference video
  ctx.fillStyle = '#ddd096';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(4242);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.2;
    const tone = rand();
    if (tone < 0.35) ctx.fillStyle = 'rgba(182,166,104,0.34)';
    else if (tone < 0.7) ctx.fillStyle = 'rgba(235,226,180,0.36)';
    else ctx.fillStyle = 'rgba(148,136,88,0.22)';
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHerringboneBrickTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5e5854';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(7711);
  const bw = 32;
  const bh = 16;
  for (let y = 0; y < size; y += bh) {
    for (let x = 0; x < size; x += bw) {
      const alt = ((y / bh) % 2) * (bw / 2);
      const v = Math.floor(110 + (rand() - 0.5) * 24);
      const r = v + 6;
      const g = v - 2;
      const b = v - 8;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect((x + alt) % size, y + 1, bw - 2, bh - 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKansaiTvFacadeTexture(emissiveOnly = false): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  if (emissiveOnly) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#1854a8';
    ctx.fillRect(0, 0, w, h);
  }

  const rand = seededRand(1997);
  const cols = 16;
  const rows = 20;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand() > 0.42;
      if (emissiveOnly) {
        if (lit) {
          const warm = rand() > 0.35;
          ctx.fillStyle = warm ? '#ffe4ad' : '#9ed4ff';
          ctx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
        }
      } else {
        ctx.fillStyle = rand() > 0.5 ? '#1f64c2' : '#14478e';
        ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
        ctx.strokeStyle = 'rgba(200,225,255,0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAptFacadeTexture(baseHex: string, emissiveOnly = false): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = emissiveOnly ? '#000000' : baseHex;
  ctx.fillRect(0, 0, w, h);
  const rand = seededRand(baseHex.charCodeAt(1) * 97 + baseHex.charCodeAt(3));
  const cols = 6;
  const rows = 9;
  const cw = w / cols;
  const ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (emissiveOnly) {
        if (rand() > 0.52) {
          ctx.fillStyle = rand() > 0.3 ? '#ffd9a0' : '#cce8ff';
          ctx.fillRect(c * cw + 7, r * ch + 7, cw - 14, ch - 12);
        }
      } else {
        ctx.fillStyle = '#334150';
        ctx.fillRect(c * cw + 6, r * ch + 6, cw - 12, ch - 11);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSafetySignTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f4f8fc';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#1c65b5';
  ctx.fillRect(0, 0, 256, 44);
  ctx.strokeStyle = '#1c65b5';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 152);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAUTION', 128, 31);
  ctx.fillStyle = '#123d6e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(label, 128, 102);
  ctx.font = '18px sans-serif';
  ctx.fillText('立入禁止 · Do Not Enter', 128, 134);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBotanicoSignTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252629';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#f4ece1';
  ctx.font = '600 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 3D environment for Osaka Ogimachi Park Fountain Plaza (大阪[扇町公園]):
 * - Warm pale-yellow permeable concrete elongated teardrop splash pad with rough stone curb
 * - Dark taupe-grey herringbone interlocking brick walkways & slotted drain grates
 * - Natural boulder-rimmed headwater basin (`岩池`) with Voronoi caustic water & timber/rope barrier
 * - Stone-lined stream (`小川`) + low arched black vertical-picket bridge
 * - Iconic Kids Plaza Osaka / Kansai TV building (cobalt glass, protruding red cubes, silver rooftop tower)
 * - Botanico 扇町公園 cafe pavilion & 扇町茶屋 timber kiosk
 * - Cantilevered benches with warm LED under-lighting, frosted globe pole lamps, lush trees & GPU grass
 * - Reactive kids (incl. featured boy from user's video) & park visitors
 */
export class OgimachiScene {
  readonly group = new THREE.Group();

  private readonly foliage = new FoliageSystem();
  private readonly crowd = new OgimachiCrowd();
  private readonly disposables: { dispose: () => void }[] = [];

  private basinWaterMat!: THREE.ShaderMaterial;
  private wetDeckMat!: THREE.ShaderMaterial;
  private readonly reflectMeshes: THREE.Object3D[] = [];
  private benchLedMat!: THREE.MeshBasicMaterial;
  private globeLampMat!: THREE.MeshStandardMaterial;
  private bollardMat!: THREE.MeshBasicMaterial;
  private kansaiMat!: THREE.MeshStandardMaterial;
  private aptMats: THREE.MeshStandardMaterial[] = [];
  private cafeGlassMat!: THREE.MeshStandardMaterial;
  private grassMat!: THREE.ShaderMaterial;
  private basinUplight!: THREE.PointLight;
  private plazaNightLight!: THREE.PointLight;
  private treeUplights: THREE.PointLight[] = [];

  private dayFactor = 1.0;

  constructor() {
    this.group.visible = false;

    this.buildGroundAndSplashDeck();
    this.buildRockBasinAndStream();
    this.buildStreamBridge();
    this.buildKansaiTvLandmark();
    this.buildBotanicoAndTeaHouse();
    this.buildParkBenchesAndLamps();
    this.buildOsakaApartments();
    this.buildFoliageAndGrass();
    this.group.add(this.crowd.group);

    this.applyDayFactor(1.0);
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildGroundAndSplashDeck(): void {
    // 1. Wide park ground plane (pale sandy-cream open park plaza beyond walkways)
    const groundMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#d8ceb7', roughness: 0.96, metalness: 0.0 })
    );
    const baseGround = new THREE.Mesh(this.track(new THREE.PlaneGeometry(150, 150)), groundMat);
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.y = -0.14;
    this.group.add(baseGround);

    // 2. Dark taupe-grey herringbone interlocking brick walkway surrounding the splash pad
    const brickTex = this.track(createHerringboneBrickTexture());
    const walkwayMat = this.track(
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.78, metalness: 0.05 })
    );
    const walkwayShape = new THREE.Shape();
    walkwayShape.absellipse(0, 0, 16.5, 11.4, 0, Math.PI * 2, false, 0);
    const walkwayGeo = this.track(new THREE.ShapeGeometry(walkwayShape, 48));
    const walkway = new THREE.Mesh(walkwayGeo, walkwayMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0.2, -0.05, 0);
    walkway.material.side = THREE.DoubleSide;
    this.group.add(walkway);

    // Lawn patches framing the walkways
    const lawnMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#588246', roughness: 0.92, metalness: 0.0 })
    );
    const lawnDefs = [
      { x: -1.0, z: -12.6, rx: 14.5, rz: 4.5 },
      { x: -15.5, z: 7.5, rx: 7.2, rz: 5.5 },
      { x: 16.2, z: 8.5, rx: 7.5, rz: 6.2 },
    ];
    for (const ld of lawnDefs) {
      const sh = new THREE.Shape();
      sh.absellipse(0, 0, ld.rx, ld.rz, 0, Math.PI * 2, false, 0);
      const geo = this.track(new THREE.ShapeGeometry(sh, 32));
      const m = new THREE.Mesh(geo, lawnMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(ld.x, -0.07, ld.z);
      m.material.side = THREE.DoubleSide;
      this.group.add(m);
    }

    // 3. Flush elongated tapered oval / teardrop splash pad (warm pale-yellow permeable concrete)
    //    Spans x ∈ [-7.5, +8.5], z ∈ [-4.4, +4.4]
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-7.5, 0);
    deckShape.bezierCurveTo(-7.5, 3.0, -4.6, 4.15, 0.2, 4.35);
    deckShape.bezierCurveTo(5.6, 4.55, 8.5, 2.75, 8.5, 0);
    deckShape.bezierCurveTo(8.5, -2.75, 5.6, -4.55, 0.2, -4.35);
    deckShape.bezierCurveTo(-4.6, -4.15, -7.5, -3.0, -7.5, 0);

    // Light-grey flush concrete border ring
    const borderPts = deckShape.getPoints(64);
    const borderShape = new THREE.Shape();
    borderShape.moveTo(borderPts[0].x * 1.045, borderPts[0].y * 1.08);
    for (let i = 1; i < borderPts.length; i++) {
      borderShape.lineTo(borderPts[i].x * 1.045, borderPts[i].y * 1.08);
    }
    const borderMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#c8c6be', roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide })
    );
    const borderMesh = new THREE.Mesh(this.track(new THREE.ShapeGeometry(borderShape, 32)), borderMat);
    borderMesh.rotation.x = -Math.PI / 2;
    borderMesh.position.set(0.05, -0.015, 0);
    this.group.add(borderMesh);

    const yellowTex = this.track(createPermeableYellowDeckTexture());
    const deckMat = this.track(
      new THREE.MeshStandardMaterial({
        map: yellowTex,
        color: '#f2e8bd',
        roughness: 0.56,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const deckMesh = new THREE.Mesh(this.track(new THREE.ShapeGeometry(deckShape, 48)), deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.position.set(0, 0.0, 0);
    this.group.add(deckMesh);

    // Dynamic wet-deck splash puddle film that spreads & glistens with planar reflections as water fires
    this.wetDeckMat = this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uFlow: { value: 0 },
          uDayFactor: { value: 1.0 },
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
          uniform float uFlow;
          uniform float uDayFactor;
          uniform sampler2D uReflectMap;
          uniform float uHasReflect;
          varying vec3 vWorldPos;
          varying vec4 vReflectUv;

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
            vec2 p = vWorldPos.xz;
            // Organic puddle mask clustered around nozzle rows & center mist lane
            float n = vnoise(p * 0.65) * 0.6 + vnoise(p * 1.45 + vec2(2.3, -1.7)) * 0.4;
            float rowBias = exp(-pow(abs(abs(p.y) - 1.85) * 0.9, 2.0)) * 0.35 + exp(-pow(p.y * 0.85, 2.0)) * 0.25;
            float xBias = smoothstep(7.4, 5.2, abs(p.x));
            float wetness = clamp((0.18 + uFlow * 0.72) * (n * 0.75 + rowBias) * xBias, 0.0, 1.0);
            float puddleMask = smoothstep(0.18, 0.56, wetness);
            if (puddleMask < 0.01) discard;

            // Concentric splash micro-ripples around the two nozzle rows
            float rA = sin(length(p - vec2(-2.4, 1.85)) * 10.0 - uTime * 7.5);
            float rB = sin(length(p - vec2(2.4, -1.85)) * 10.0 - uTime * 7.0);
            float rC = sin(length(p) * 8.0 - uTime * 6.0);
            vec2 rippleGrad = vec2(rA + rC * 0.5, rB - rC * 0.5) * 0.012 * (0.25 + uFlow * 0.75);

            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(max(1.0 - max(V.y, 0.0), 0.0), 2.8);
            fresnel = clamp(fresnel * 0.82 + 0.18, 0.0, 1.0);

            vec3 reflCol = mix(vec3(0.16, 0.24, 0.38), vec3(0.68, 0.82, 0.96), uDayFactor);
            if (uHasReflect > 0.5 && vReflectUv.w > 0.001) {
              vec2 ruv = clamp(vReflectUv.xy / vReflectUv.w + rippleGrad, 0.002, 0.998);
              reflCol = texture2D(uReflectMap, ruv).rgb;
            }

            // Subtle darkening where permeable concrete is wet + sharp reflected sky/jets/trees
            vec3 wetTint = mix(vec3(0.14, 0.16, 0.18), vec3(0.55, 0.52, 0.4), uDayFactor);
            vec3 col = mix(wetTint, reflCol, fresnel);
            float rimSparkle = pow(max(0.0, rA * rB), 4.0) * uFlow * 0.28 * uDayFactor;
            col += vec3(rimSparkle);

            float alpha = puddleMask * mix(0.62, 0.48, uDayFactor) * fresnel + puddleMask * 0.14;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
          }
        `,
      })
    );
    const wetDeckMesh = new THREE.Mesh(this.track(new THREE.ShapeGeometry(deckShape, 48)), this.wetDeckMat);
    wetDeckMesh.rotation.x = -Math.PI / 2;
    wetDeckMesh.position.set(0, 0.004, 0);
    this.group.add(wetDeckMesh);
    this.reflectMeshes.push(wetDeckMesh);

    // 4. Rough-cut natural stone low curb around the splash pad perimeter
    const stoneColors = ['#b4a892', '#a59a84', '#c2b69e', '#9c927d'];
    const stoneMats = stoneColors.map((c) =>
      this.track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.02 }))
    );
    const curbGeo = this.track(new THREE.BoxGeometry(0.68, 0.16, 0.34));
    const curbPts = deckShape.getSpacedPoints(86);
    for (let i = 0; i < curbPts.length; i++) {
      const p = curbPts[i];
      // Leave small open entry gaps on the south walkway side & east bridge side
      if (p.x > 6.6 && Math.abs(p.y) < 1.8) continue;
      if (p.x > -1.4 && p.x < 1.4 && p.y < -3.6) continue;
      const next = curbPts[(i + 1) % curbPts.length];
      const ang = Math.atan2(-(next.y - p.y), next.x - p.x);
      const block = new THREE.Mesh(curbGeo, stoneMats[i % stoneMats.length]);
      block.position.set(p.x * 1.035, 0.04, -p.y * 1.055);
      block.rotation.y = ang;
      this.group.add(block);
    }

    // 5. Central square dark-grey slotted floor drain grate + side rectangular trench drain
    const drainMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: 0.48, metalness: 0.65 })
    );
    const centerDrain = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.92, 0.02, 0.92)), drainMat);
    centerDrain.position.set(0, 0.006, 0);
    this.group.add(centerDrain);

    const trenchDrain = new THREE.Mesh(this.track(new THREE.BoxGeometry(6.8, 0.018, 0.24)), drainMat);
    trenchDrain.position.set(0, 0.005, 3.65);
    this.group.add(trenchDrain);
  }

  private buildRockBasinAndStream(): void {
    // Headwater rock-lined basin centered at (-10.8, 0, 0) feeding the park stream (小川)
    const basinX = -10.8;
    const basinZ = 0;

    // Dark recessed stone basin bed
    const bedMat = this.track(new THREE.MeshStandardMaterial({ color: '#2b3d44', roughness: 0.9 }));
    const bed = new THREE.Mesh(this.track(new THREE.CircleGeometry(2.85, 32)), bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(basinX, -0.02, basinZ);
    this.group.add(bed);

    // Animated Voronoi caustic + planar-reflection water surface shared by basin & stream
    this.basinWaterMat = this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uFlow: { value: 0 },
          uDayFactor: { value: 1.0 },
          uGlowColor: { value: new THREE.Color('#2d7dff') },
          uReflectMap: { value: null as THREE.Texture | null },
          uReflectMatrix: { value: new THREE.Matrix4() },
          uHasReflect: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          uniform mat4 uReflectMatrix;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec4 vReflectUv;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vReflectUv = uReflectMatrix * wp;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uFlow;
          uniform float uDayFactor;
          uniform vec3 uGlowColor;
          uniform sampler2D uReflectMap;
          uniform float uHasReflect;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          varying vec4 vReflectUv;

          vec2 hash2(vec2 p) {
            p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
            return fract(sin(p) * 43758.5453);
          }

          float voronoi(vec2 x, float t) {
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
            return smoothstep(0.0, 0.25, m2 - m1);
          }

          void main() {
            float c1 = 1.0 - voronoi(vWorldPos.xz * 1.15 + vec2(uTime * 0.16, -uTime * 0.1), uTime * 1.4);
            float c2 = 1.0 - voronoi(vWorldPos.xz * 2.1 - vec2(uTime * 0.12, uTime * 0.15), uTime * 1.8);
            float caustics = pow(max(0.0, c1 * 0.65 + c2 * 0.5), 2.1);

            vec3 dayCol = vec3(0.18, 0.56, 0.72) + vec3(0.38, 0.5, 0.54) * caustics;
            vec3 nightCol = mix(vec3(0.04, 0.1, 0.2), uGlowColor, 0.35 + uFlow * 0.45) + uGlowColor * caustics * (0.55 + uFlow * 0.6);
            vec3 col = mix(nightCol, dayCol, uDayFactor);

            if (uHasReflect > 0.5 && vReflectUv.w > 0.001) {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float fresnel = pow(max(1.0 - max(V.y, 0.0), 0.0), 3.0);
              vec2 ripple = vec2(sin(vWorldPos.x * 3.5 + uTime * 2.6), cos(vWorldPos.z * 3.5 - uTime * 2.2)) * 0.018;
              vec2 ruv = clamp(vReflectUv.xy / vReflectUv.w + ripple, 0.002, 0.998);
              vec3 refl = texture2D(uReflectMap, ruv).rgb;
              col = mix(col, refl, clamp(0.16 + fresnel * 0.68, 0.0, 0.78));
            }
            gl_FragColor = vec4(col, mix(0.88, 0.8, uDayFactor));
          }
        `,
      })
    );

    const basinWater = new THREE.Mesh(this.track(new THREE.CircleGeometry(2.75, 36)), this.basinWaterMat);
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.set(basinX, 0.16, basinZ);
    this.group.add(basinWater);
    this.reflectMeshes.push(basinWater);

    // Boulder ring around the headwater basin
    const boulderMatA = this.track(new THREE.MeshStandardMaterial({ color: '#7a756b', roughness: 0.9, flatShading: true }));
    const boulderMatB = this.track(new THREE.MeshStandardMaterial({ color: '#615d56', roughness: 0.92, flatShading: true }));
    const boulderGeo = this.track(new THREE.DodecahedronGeometry(0.65, 1));
    const rand = seededRand(8812);
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      // Leave narrow outlet opening on the NE side toward the stream
      if (ang > 0.15 && ang < 0.72) continue;
      const r = 2.85 + (rand() - 0.5) * 0.35;
      const rock = new THREE.Mesh(boulderGeo, i % 2 === 0 ? boulderMatA : boulderMatB);
      const sx = 0.85 + rand() * 0.9;
      const sy = 0.5 + rand() * 0.75;
      const sz = 0.75 + rand() * 0.8;
      rock.scale.set(sx, sy, sz);
      rock.position.set(basinX + Math.cos(ang) * r, sy * 0.25, basinZ - Math.sin(ang) * r);
      rock.rotation.set(rand() * 0.6, rand() * Math.PI, rand() * 0.6);
      this.group.add(rock);
    }

    // Low timber/rope barrier posts + 2 blue-and-white safety signs between splash pad & rock basin
    const postMat = this.track(new THREE.MeshStandardMaterial({ color: '#6d503a', roughness: 0.86 }));
    const ropeMat = this.track(new THREE.MeshStandardMaterial({ color: '#b9a88a', roughness: 0.92 }));
    const postPositions: [number, number][] = [
      [-8.05, -2.9],
      [-7.85, -1.0],
      [-7.85, 1.0],
      [-8.05, 2.9],
    ];
    for (let i = 0; i < postPositions.length; i++) {
      const [px, pz] = postPositions[i];
      const post = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.06, 0.07, 0.82, 8)), postMat);
      post.position.set(px, 0.41, pz);
      this.group.add(post);

      if (i < postPositions.length - 1) {
        const [nx, nz] = postPositions[i + 1];
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, 0.66, pz),
          new THREE.Vector3((px + nx) * 0.5, 0.56, (pz + nz) * 0.5),
          new THREE.Vector3(nx, 0.66, nz),
        ]);
        const rope = new THREE.Mesh(this.track(new THREE.TubeGeometry(curve, 10, 0.02, 6, false)), ropeMat);
        this.group.add(rope);
      }
    }

    const signGeo = this.track(new THREE.BoxGeometry(0.76, 0.48, 0.04));
    const signTex1 = this.track(createSafetySignTexture('WATER BASIN'));
    const signTex2 = this.track(createSafetySignTexture('KEEP CLEAR'));
    const sign1 = new THREE.Mesh(
      signGeo,
      this.track(new THREE.MeshStandardMaterial({ map: signTex1, roughness: 0.55 }))
    );
    sign1.position.set(-7.95, 0.62, -1.95);
    sign1.rotation.y = Math.PI / 2 - 0.12;
    this.group.add(sign1);

    const sign2 = new THREE.Mesh(
      signGeo,
      this.track(new THREE.MeshStandardMaterial({ map: signTex2, roughness: 0.55 }))
    );
    sign2.position.set(-7.95, 0.62, 1.95);
    sign2.rotation.y = Math.PI / 2 + 0.12;
    this.group.add(sign2);

    // Natural stone-lined park stream (小川) winding past the plaza and under the bridge
    const streamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9.2, 0.06, -2.0),
      new THREE.Vector3(-6.2, 0.05, -5.2),
      new THREE.Vector3(0.5, 0.04, -6.2),
      new THREE.Vector3(7.4, 0.03, -5.6),
      new THREE.Vector3(11.4, 0.02, -2.2),
      new THREE.Vector3(12.2, 0.02, 3.2),
      new THREE.Vector3(13.8, 0.02, 9.2),
    ]);
    const streamPts = streamCurve.getPoints(48);
    const leftEdge: THREE.Vector3[] = [];
    const rightEdge: THREE.Vector3[] = [];
    const ribbonPos: number[] = [];
    const ribbonUv: number[] = [];
    const ribbonIdx: number[] = [];
    for (let i = 0; i < streamPts.length; i++) {
      const p = streamPts[i];
      const next = streamPts[Math.min(streamPts.length - 1, i + 1)];
      const prev = streamPts[Math.max(0, i - 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const halfW = 1.05 + Math.sin(i * 0.4) * 0.2;
      const l = new THREE.Vector3(p.x + nx * halfW, p.y, p.z + nz * halfW);
      const r = new THREE.Vector3(p.x - nx * halfW, p.y, p.z - nz * halfW);
      leftEdge.push(l);
      rightEdge.push(r);
      ribbonPos.push(l.x, l.y, l.z, r.x, r.y, r.z);
      ribbonUv.push(0, i / streamPts.length, 1, i / streamPts.length);
      if (i < streamPts.length - 1) {
        const a = i * 2;
        ribbonIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const streamGeo = this.track(new THREE.BufferGeometry());
    streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPos, 3));
    streamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribbonUv, 2));
    streamGeo.setIndex(ribbonIdx);
    streamGeo.computeVertexNormals();
    const streamMesh = new THREE.Mesh(streamGeo, this.basinWaterMat);
    this.group.add(streamMesh);
    this.reflectMeshes.push(streamMesh);

    // Stream bank cobbles
    const cobbleGeo = this.track(new THREE.DodecahedronGeometry(0.32, 0));
    for (let i = 0; i < streamPts.length; i += 2) {
      for (const edge of [leftEdge[i], rightEdge[i]]) {
        const stone = new THREE.Mesh(cobbleGeo, i % 4 === 0 ? boulderMatA : boulderMatB);
        stone.scale.set(0.8 + rand() * 0.9, 0.42 + rand() * 0.35, 0.7 + rand() * 0.8);
        stone.position.set(edge.x, 0.04, edge.z);
        stone.rotation.y = rand() * Math.PI;
        this.group.add(stone);
      }
    }

    // Uplight inside the rock basin illuminating the cascade dome & 8.5m finale spire
    this.basinUplight = new THREE.PointLight('#2d7dff', 0, 22, 1.5);
    this.basinUplight.position.set(basinX, 1.2, basinZ);
    this.group.add(this.basinUplight);
  }

  private buildStreamBridge(): void {
    // Low arched black vertical-picket pedestrian bridge spanning the stream on the +X side
    const bridge = new THREE.Group();
    bridge.position.set(11.9, 0.02, 0.6);
    bridge.rotation.y = -0.18;

    const deckMat = this.track(new THREE.MeshStandardMaterial({ color: '#7d634b', roughness: 0.85 }));
    const ironMat = this.track(new THREE.MeshStandardMaterial({ color: '#1f2328', roughness: 0.45, metalness: 0.75 }));

    const segs = 12;
    const span = 4.6;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs - 0.5; // -0.5..0.5
      const x = t * span;
      const y = (1 - 4 * t * t) * 0.42 + 0.14;
      const plank = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.42, 0.1, 2.35)), deckMat);
      plank.position.set(x, y, 0);
      plank.rotation.z = -t * 0.34;
      bridge.add(plank);
    }

    // Arched black side handrails + vertical pickets
    for (const side of [-1, 1]) {
      const rz = side * 1.12;
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14 - 0.5;
        const x = t * span;
        const y = (1 - 4 * t * t) * 0.42 + 1.04;
        railPts.push(new THREE.Vector3(x, y, rz));

        const picket = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.04, 0.9, 0.04)), ironMat);
        picket.position.set(x, y - 0.45, rz);
        bridge.add(picket);
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      const topRail = new THREE.Mesh(this.track(new THREE.TubeGeometry(railCurve, 20, 0.045, 6, false)), ironMat);
      bridge.add(topRail);
    }

    this.group.add(bridge);
  }

  private buildKansaiTvLandmark(): void {
    // Iconic Kids Plaza Osaka / Kansai TV Building rising behind the NW skyline
    const bldg = new THREE.Group();
    bldg.position.set(-22, 0, -34);
    bldg.rotation.y = 0.22;

    const glassMap = this.track(createKansaiTvFacadeTexture(false));
    const glassEmit = this.track(createKansaiTvFacadeTexture(true));
    this.kansaiMat = this.track(
      new THREE.MeshStandardMaterial({
        map: glassMap,
        emissiveMap: glassEmit,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.0,
        roughness: 0.22,
        metalness: 0.65,
      })
    );

    // Tall cobalt-blue curtain-wall main tower
    const tower = new THREE.Mesh(this.track(new THREE.BoxGeometry(19, 34, 12)), this.kansaiMat);
    tower.position.y = 17;
    bldg.add(tower);

    // Lower white & red podium block
    const podiumWhite = this.track(new THREE.MeshStandardMaterial({ color: '#edeef2', roughness: 0.72 }));
    const podiumRed = this.track(new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.52, metalness: 0.1 }));

    const podium = new THREE.Mesh(this.track(new THREE.BoxGeometry(24, 9.5, 13.8)), podiumWhite);
    podium.position.set(-1.5, 4.75, 1.2);
    bldg.add(podium);

    const redBand = new THREE.Mesh(this.track(new THREE.BoxGeometry(24.3, 1.5, 14.1)), podiumRed);
    redBand.position.set(-1.5, 9.2, 1.2);
    bldg.add(redBand);

    // Signature protruding bright red cubic window frames across the cobalt facade
    const cubePositions: [number, number, number][] = [
      [-6.2, 26.5, 6.2],
      [2.8, 22.0, 6.2],
      [-2.5, 16.5, 6.2],
      [6.4, 28.0, 6.2],
      [-7.0, 14.2, 6.2],
    ];
    for (const [cx, cy, cz] of cubePositions) {
      const cube = new THREE.Mesh(this.track(new THREE.BoxGeometry(3.2, 3.0, 1.6)), podiumRed);
      cube.position.set(cx, cy, cz);
      bldg.add(cube);
      const innerGlass = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(2.3, 2.1, 0.2)),
        this.track(new THREE.MeshStandardMaterial({ color: '#0d2b57', roughness: 0.15, metalness: 0.8 }))
      );
      innerGlass.position.set(cx, cy, cz + 0.78);
      bldg.add(innerGlass);
    }

    // Stepped cylindrical silver-grey rooftop communication tower
    const steelMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#b4bdc7', roughness: 0.38, metalness: 0.78 })
    );
    const baseCyl = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.4, 3.8, 4.2, 20)), steelMat);
    baseCyl.position.set(0, 36.1, 0);
    bldg.add(baseCyl);

    const midCyl = new THREE.Mesh(this.track(new THREE.CylinderGeometry(2.2, 2.6, 5.2, 20)), steelMat);
    midCyl.position.set(0, 40.8, 0);
    bldg.add(midCyl);

    const mast = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.18, 0.42, 9.5, 10)), steelMat);
    mast.position.set(0, 48.0, 0);
    bldg.add(mast);

    const dish = new THREE.Mesh(this.track(new THREE.CylinderGeometry(1.5, 1.5, 0.32, 16)), podiumWhite);
    dish.position.set(0, 45.2, 0);
    bldg.add(dish);

    // Subtle red aviation beacon at mast tip
    const beacon = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.28, 8, 8)),
      this.track(new THREE.MeshBasicMaterial({ color: '#ff3b30' }))
    );
    beacon.position.set(0, 52.8, 0);
    bldg.add(beacon);

    this.group.add(bldg);
  }

  private buildBotanicoAndTeaHouse(): void {
    // Botanico 扇町公園 cafe pavilion beyond the arched bridge
    const cafe = new THREE.Group();
    cafe.position.set(17.5, 0, -13.5);
    cafe.rotation.y = -0.35;

    const stuccoMat = this.track(new THREE.MeshStandardMaterial({ color: '#dfd3c1', roughness: 0.85 }));
    const soffitMat = this.track(new THREE.MeshStandardMaterial({ color: '#262523', roughness: 0.65, metalness: 0.2 }));
    const woodDeckMat = this.track(new THREE.MeshStandardMaterial({ color: '#8f6948', roughness: 0.82 }));
    const awningMat = this.track(new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.9, side: THREE.DoubleSide }));

    this.cafeGlassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#2d3b46',
        emissive: new THREE.Color('#ffdca4'),
        emissiveIntensity: 0.0,
        roughness: 0.18,
        metalness: 0.6,
      })
    );

    // Wooden terrace deck
    const terrace = new THREE.Mesh(this.track(new THREE.BoxGeometry(12.8, 0.22, 8.8)), woodDeckMat);
    terrace.position.y = 0.08;
    cafe.add(terrace);

    // Main beige stucco body
    const body = new THREE.Mesh(this.track(new THREE.BoxGeometry(10.8, 3.8, 5.4)), stuccoMat);
    body.position.set(0, 2.0, -0.8);
    cafe.add(body);

    // Full-height black-framed glass frontage with vertical mullions & subtle interior glow
    const glassFront = new THREE.Mesh(this.track(new THREE.BoxGeometry(9.2, 2.9, 0.14)), this.cafeGlassMat);
    glassFront.position.set(0, 1.62, 1.92);
    cafe.add(glassFront);

    const mullionMat = this.track(new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.45, metalness: 0.6 }));
    for (let mx = -4.6; mx <= 4.61; mx += 1.53) {
      const mull = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.11, 2.95, 0.22)), mullionMat);
      mull.position.set(mx, 1.62, 1.94);
      cafe.add(mull);
    }
    const transom = new THREE.Mesh(this.track(new THREE.BoxGeometry(9.35, 0.11, 0.22)), mullionMat);
    transom.position.set(0, 2.15, 1.94);
    cafe.add(transom);

    // Deep dark overhanging roof fascia & soffit
    const roof = new THREE.Mesh(this.track(new THREE.BoxGeometry(13.2, 0.42, 8.2)), soffitMat);
    roof.position.set(0, 4.05, 0.3);
    cafe.add(roof);

    // Cafe sign
    const signTex = this.track(createBotanicoSignTexture('BOTANICO  扇町公園'));
    const sign = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(4.4, 0.62, 0.12)),
      this.track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 }))
    );
    sign.position.set(0, 4.55, 3.2);
    cafe.add(sign);

    // Two light fabric awnings over outdoor terrace
    for (const ax of [-3.1, 3.1]) {
      const awning = new THREE.Mesh(this.track(new THREE.BoxGeometry(3.8, 0.08, 2.1)), awningMat);
      awning.position.set(ax, 3.05, 2.95);
      awning.rotation.x = 0.22;
      cafe.add(awning);
    }

    this.group.add(cafe);

    // Adjacent timber-slat kiosk: 扇町茶屋
    const kiosk = new THREE.Group();
    kiosk.position.set(17.8, 0, -2.5);
    kiosk.rotation.y = -Math.PI * 0.42;

    const timberMat = this.track(new THREE.MeshStandardMaterial({ color: '#a67b51', roughness: 0.84 }));
    const kioskBody = new THREE.Mesh(this.track(new THREE.BoxGeometry(4.6, 2.9, 3.2)), timberMat);
    kioskBody.position.y = 1.45;
    kiosk.add(kioskBody);

    const kioskRoof = new THREE.Mesh(this.track(new THREE.BoxGeometry(5.5, 0.28, 4.0)), soffitMat);
    kioskRoof.position.y = 3.02;
    kiosk.add(kioskRoof);

    const kioskWin = new THREE.Mesh(this.track(new THREE.BoxGeometry(3.1, 1.35, 0.12)), this.cafeGlassMat);
    kioskWin.position.set(0, 1.55, 1.62);
    kiosk.add(kioskWin);

    const kioskSignTex = this.track(createBotanicoSignTexture('扇町茶屋'));
    const kSign = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.2, 0.48, 0.1)),
      this.track(new THREE.MeshStandardMaterial({ map: kioskSignTex, roughness: 0.5 }))
    );
    kSign.position.set(0, 3.38, 1.7);
    kiosk.add(kSign);

    this.group.add(kiosk);
  }

  private buildParkBenchesAndLamps(): void {
    // Cantilevered dark wood-top benches on twin dark posts with warm white LED strip under-lighting
    const woodMat = this.track(new THREE.MeshStandardMaterial({ color: '#4c382c', roughness: 0.78 }));
    const postMat = this.track(new THREE.MeshStandardMaterial({ color: '#22262b', roughness: 0.5, metalness: 0.65 }));
    this.benchLedMat = this.track(new THREE.MeshBasicMaterial({ color: '#ffe4b0' }));

    const benchDefs: [number, number, number][] = [
      [-1.8, -7.45, 0],
      [4.5, -7.45, 0],
      [-5.6, -7.2, 0.18],
      [-3.2, 7.35, Math.PI],
      [3.8, 7.35, Math.PI],
    ];
    for (const [bx, bz, rotY] of benchDefs) {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rotY;

      const seat = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.3, 0.12, 0.62)), woodMat);
      seat.position.y = 0.44;
      bench.add(seat);

      for (const px of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.12, 0.44, 0.28)), postMat);
        leg.position.set(px, 0.2, 0);
        bench.add(leg);
      }

      // Warm white LED strips underneath both front & rear edges so benches glow cleanly from every angle
      const ledStripF = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.05, 0.045, 0.08)), this.benchLedMat);
      ledStripF.position.set(0, 0.365, 0.2);
      bench.add(ledStripF);
      const ledStripB = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.05, 0.045, 0.08)), this.benchLedMat);
      ledStripB.position.set(0, 0.365, -0.2);
      bench.add(ledStripB);

      this.group.add(bench);
    }

    // Tall grey cylindrical pole lamps with frosted globe tops (clearly visible in user's video)
    const poleMat = this.track(new THREE.MeshStandardMaterial({ color: '#9a9d98', roughness: 0.55, metalness: 0.4 }));
    this.globeLampMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#f2f0e6',
        emissive: new THREE.Color('#fff1d2'),
        emissiveIntensity: 0.0,
        roughness: 0.35,
      })
    );
    const polePositions: [number, number][] = [
      [-9.8, 6.2],
      [-1.5, -8.8],
      [8.2, -7.8],
      [9.8, 6.4],
    ];
    for (const [px, pz] of polePositions) {
      const pole = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 12)), poleMat);
      pole.position.set(px, 2.55, pz);
      this.group.add(pole);

      const globe = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.32, 14, 12)), this.globeLampMat);
      globe.position.set(px, 5.38, pz);
      this.group.add(globe);
    }

    // Short black path bollards along walkway edge
    this.bollardMat = this.track(new THREE.MeshBasicMaterial({ color: '#ffdf9e' }));
    const bollardPositions: [number, number][] = [
      [-6.5, 6.0],
      [1.2, 6.2],
      [7.8, 5.4],
      [-13.0, -4.2],
    ];
    for (const [bx, bz] of bollardPositions) {
      const body = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 10)), postMat);
      body.position.set(bx, 0.35, bz);
      this.group.add(body);
      const lens = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.082, 0.082, 0.1, 10)), this.bollardMat);
      lens.position.set(bx, 0.62, bz);
      this.group.add(lens);
    }

    // Subtle warm plaza fill light active at dusk/night
    this.plazaNightLight = new THREE.PointLight('#ffdfb0', 0, 32, 1.4);
    this.plazaNightLight.position.set(1.5, 6.2, -3.5);
    this.group.add(this.plazaNightLight);
  }

  private buildOsakaApartments(): void {
    // Mid-rise Tenma / Umeda residential background buildings framing the north & east horizons
    const aptDefs = [
      { x: 4, z: -38, w: 12, h: 20, d: 9, color: '#8e9299' },
      { x: 18, z: -34, w: 11, h: 17, d: 8.5, color: '#b8a996' },
      { x: 32, z: -26, w: 10, h: 22, d: 9, color: '#a5abb2' },
      { x: -40, z: -24, w: 11, h: 18, d: 9, color: '#9ea19e' },
      { x: 35, z: -6, w: 10, h: 15, d: 9, color: '#c4b6a4' },
    ];
    for (const a of aptDefs) {
      const map = this.track(createAptFacadeTexture(a.color, false));
      const emit = this.track(createAptFacadeTexture(a.color, true));
      const mat = this.track(
        new THREE.MeshStandardMaterial({
          map,
          emissiveMap: emit,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.0,
          roughness: 0.82,
        })
      );
      this.aptMats.push(mat);
      const mesh = new THREE.Mesh(this.track(new THREE.BoxGeometry(a.w, a.h, a.d)), mat);
      mesh.position.set(a.x, a.h * 0.5, a.z);
      this.group.add(mesh);
    }
  }

  private buildFoliageAndGrass(): void {
    // Mature lush park broadleaf trees built with shared FoliageSystem
    const treeDefs: [number, number, number, number, number][] = [
      [-15.5, -9.5, 8.8, 3.6, 101],
      [-10.2, -13.8, 9.6, 4.1, 202],
      [-2.0, -15.5, 8.4, 3.5, 303],
      [7.8, -14.2, 9.2, 3.9, 404],
      [14.5, -18.5, 9.0, 3.8, 505],
      [22.5, -6.5, 8.2, 3.4, 606],
      [-17.2, 6.2, 7.8, 3.2, 707],
      [16.8, 7.8, 8.5, 3.5, 808],
      [-12.5, 11.2, 8.0, 3.4, 909],
      [9.5, 12.2, 7.5, 3.1, 1010],
    ];
    for (const [x, z, h, r, seed] of treeDefs) {
      this.group.add(this.foliage.createBroadleafTree(x, z, h, r, seed));
    }

    // Subtle tree uplights active at night matching evening park illumination
    const uplightCoords: [number, number][] = [
      [-15.5, -9.5],
      [-10.2, -13.8],
      [7.8, -14.2],
    ];
    for (const [ux, uz] of uplightCoords) {
      const pl = new THREE.PointLight('#a8ffcf', 0, 14, 1.8);
      pl.position.set(ux, 1.8, uz + 1.2);
      this.group.add(pl);
      this.treeUplights.push(pl);
    }

    // Lightweight GPU instanced grass blades on the lawn strips flanking the splash plaza
    const rand = seededRand(5151);
    const bladeCount = 1200;
    const positions = new Float32Array([
      -0.035, 0.0, 0.0,
       0.035, 0.0, 0.0,
      -0.025, 0.25, 0.02,
       0.025, 0.25, 0.02,
       0.0, 0.48, 0.07,
    ]);
    const uvs = new Float32Array([0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1]);
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    geo.computeVertexNormals();

    this.grassMat = this.track(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uDayFactor: { value: 1.0 },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 origin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float sway = sin(origin.x * 0.4 + uTime * 2.0) * 0.08 * uv.y * uv.y;
            vec3 lp = position;
            lp.x += sway;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(lp, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uDayFactor;
          varying vec2 vUv;
          void main() {
            vec3 rootCol = vec3(0.14, 0.28, 0.12);
            vec3 tipCol = vec3(0.38, 0.62, 0.26);
            vec3 col = mix(rootCol, tipCol, vUv.y) * mix(0.28, 1.0, uDayFactor);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );

    const grassMesh = new THREE.InstancedMesh(geo, this.grassMat, bladeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bladeCount; i++) {
      let x = 0;
      let z = 0;
      const patch = i % 3;
      if (patch === 0) {
        x = (rand() - 0.5) * 24 - 1.0;
        z = -12.6 + (rand() - 0.5) * 6.5;
      } else if (patch === 1) {
        x = -15.5 + (rand() - 0.5) * 11;
        z = 7.5 + (rand() - 0.5) * 8;
      } else {
        x = 16.2 + (rand() - 0.5) * 11;
        z = 8.5 + (rand() - 0.5) * 9;
      }
      dummy.position.set(x, -0.06, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.7 + rand() * 0.75;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    this.group.add(grassMesh);
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.basinWaterMat.uniforms.uReflectMap.value = reflectTex;
    this.basinWaterMat.uniforms.uReflectMatrix.value = reflectMatrix;
    this.basinWaterMat.uniforms.uHasReflect.value = 1.0;
    this.wetDeckMat.uniforms.uReflectMap.value = reflectTex;
    this.wetDeckMat.uniforms.uReflectMatrix.value = reflectMatrix;
    this.wetDeckMat.uniforms.uHasReflect.value = 1.0;
  }

  getReflectHiddenObjects(): THREE.Object3D[] {
    return this.reflectMeshes;
  }

  applyDayFactor(df: number): void {
    this.dayFactor = df;
    const night = 1 - df;
    this.basinWaterMat.uniforms.uDayFactor.value = df;
    this.wetDeckMat.uniforms.uDayFactor.value = df;
    this.grassMat.uniforms.uDayFactor.value = df;

    this.kansaiMat.emissiveIntensity = night * 0.38;
    this.cafeGlassMat.emissiveIntensity = night * 0.42;
    this.globeLampMat.emissiveIntensity = night * 1.25;
    this.benchLedMat.color.set(night > 0.25 ? '#ffe7b3' : '#5e5548');
    this.bollardMat.color.set(night > 0.25 ? '#ffdfa0' : '#3d3930');
    this.plazaNightLight.intensity = night * 2.2;

    for (const m of this.aptMats) {
      m.emissiveIntensity = night * 0.32;
    }
    for (const pl of this.treeUplights) {
      pl.intensity = night * 1.15;
    }
  }

  update(
    dt: number,
    time: number,
    _energy: AudioEnergy,
    palette: PaletteSpec,
    totalFlow: number,
    activeJets: ReadonlyArray<OgimachiActiveJet> = []
  ): void {
    this.basinWaterMat.uniforms.uTime.value = time;
    this.basinWaterMat.uniforms.uFlow.value = totalFlow;
    (this.basinWaterMat.uniforms.uGlowColor.value as THREE.Color).set(palette.colors[0]);
    this.wetDeckMat.uniforms.uTime.value = time;
    this.wetDeckMat.uniforms.uFlow.value = totalFlow;

    const night = 1 - this.dayFactor;
    this.basinUplight.color.set(palette.colors[0]);
    this.basinUplight.intensity = night * (1.2 + totalFlow * 3.8);

    this.grassMat.uniforms.uTime.value = time;
    this.foliage.update(time);
    this.crowd.update(dt, time, activeJets);
  }

  dispose(): void {
    this.foliage.dispose();
    this.crowd.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
