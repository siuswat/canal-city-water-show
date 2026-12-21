import * as THREE from 'three';
import { AudioEnergy, PaletteSpec, TimeOfDay, VenueId } from '../types/fountain';
import { buildRealisticAudience } from './AudienceBuilder';
import {
  enhanceSceneMaterialsAndShadows,
  generateSkyEnvironments,
  SkyEnvMaps,
} from './GraphicsEnhancer';
import { NeyagawaScene } from './NeyagawaScene';
import { OgimachiScene } from './OgimachiScene';
import { ShaTinScene } from './ShaTinScene';
import { TatTungScene } from './TatTungScene';
import { TungChungScene } from './TungChungScene';
import {
  AquaPanoramaRenderer,
  createHotelTowerTextures,
  createHyattBayTextures,
  createHyattParapetTexture,
  createHyattPodiumTextures,
  createLouverTexture,
  createRailingTexture,
  createStageDeckTexture,
  createStuccoTexture,
} from './textures';

// Grand Hyatt Fukuoka podium geometry (concave crescent wrapping the canal basin)
const HYATT_CZ = 45.2; // circle center Z (in front of the facade, toward Sun Plaza)
const HYATT_R = 58.6; // podium facade radius -> back of crescent at z = -13.4
const HYATT_ARC = 0.9; // ~52m wide podium
const HYATT_TOP = 20.2; // top of 4F before roof parapet
const PARAPET_TOP = 23.4;
const BAY_HALF = 9.5; // convex central glass bay half-width
const BAY_FRONT_Z = -11.5; // convex bay bulges ~1.1m forward of the crescent
const BAY_TOP = 15.8;
const TOWER_R = 68.5;
const TOWER_ARC = 0.78;
const TOWER_BASE = 23.0;
const TOWER_TOP = 57.0;

interface FacadeGlowMat {
  mat: THREE.MeshStandardMaterial;
  night: number;
  day: number;
}
import { WaterSurface } from './WaterSurface';

interface MovingBeam {
  pivot: THREE.Group;
  coneMat: THREE.ShaderMaterial;
  baseYaw: number;
  basePitch: number;
  phase: number;
}

export class CanalCityEnvironment {
  readonly group = new THREE.Group();
  private readonly canalGroup = new THREE.Group();
  private readonly shatinScene = new ShaTinScene();
  private readonly tungChungScene = new TungChungScene();
  private readonly tatTungScene = new TatTungScene();
  private readonly neyagawaScene = new NeyagawaScene();
  private readonly ogimachiScene = new OgimachiScene();
  private venue: VenueId = 'canal-city';
  readonly waterSurface = new WaterSurface();
  readonly panorama = new AquaPanoramaRenderer();

  private readonly scene: THREE.Scene;
  private skyMat!: THREE.ShaderMaterial;
  private dirLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private stageFillLight!: THREE.PointLight;
  private basinGlowLight!: THREE.PointLight;
  private panoramaMesh!: THREE.Mesh;
  private panoramaMat!: THREE.MeshBasicMaterial;
  private envMaps: SkyEnvMaps | null = null;

  private storefrontMats: THREE.MeshStandardMaterial[] = [];
  private facadeGlowMats: FacadeGlowMat[] = [];
  private readonly bayRadius: number;
  private readonly bayCenterZ: number;
  private coveStripMats: THREE.MeshBasicMaterial[] = [];
  private movingBeams: MovingBeam[] = [];

  private audienceDispose: (() => void) | null = null;
  private readonly tempColor = new THREE.Color();

  private timeOfDay: TimeOfDay = 'night';
  private dayFactor = 0; // 0 night, 0.5 dusk, 1 day
  private targetDayFactor = 0;

  // Sky color palettes for night, dusk, day
  private readonly skyColors = {
    night: {
      zenith: new THREE.Color('#050914'),
      horizon: new THREE.Color('#132138'),
      fog: new THREE.Color('#0b1322'),
      sun: new THREE.Color('#ffd37a'),
      dir: new THREE.Color('#7ca8ff'),
      hemiSky: new THREE.Color('#2d4b7a'),
      hemiGround: new THREE.Color('#2b1812'),
    },
    dusk: {
      zenith: new THREE.Color('#19224a'),
      horizon: new THREE.Color('#c8684b'),
      fog: new THREE.Color('#35243b'),
      sun: new THREE.Color('#ffae5c'),
      dir: new THREE.Color('#ff9d66'),
      hemiSky: new THREE.Color('#9a6a8a'),
      hemiGround: new THREE.Color('#3b2218'),
    },
    day: {
      zenith: new THREE.Color('#2e76c4'),
      horizon: new THREE.Color('#9bd3f5'),
      fog: new THREE.Color('#79b7e0'),
      sun: new THREE.Color('#fff5dc'),
      dir: new THREE.Color('#fff7e6'),
      hemiSky: new THREE.Color('#b5e1ff'),
      hemiGround: new THREE.Color('#5a4638'),
    },
  };

  constructor(scene: THREE.Scene, renderer?: THREE.WebGLRenderer) {
    this.scene = scene;
    const edgeZ = HYATT_CZ - Math.sqrt(HYATT_R * HYATT_R - BAY_HALF * BAY_HALF);
    const sag = BAY_FRONT_Z - edgeZ;
    this.bayRadius = (BAY_HALF * BAY_HALF + sag * sag) / (2 * sag);
    this.bayCenterZ = BAY_FRONT_Z - this.bayRadius;
    this.scene.add(this.group);

    this.buildSkyAndLighting();
    this.buildCanalBasinAndStage();
    this.buildGrandHyattAndPanorama();
    this.buildJerdeCanyonWings();
    this.buildSkyBridgesAndSunSphere();
    this.buildBalconyCrowd();
    this.buildMovingBeams();

    this.group.add(this.canalGroup);
    this.group.add(this.shatinScene.group);
    this.group.add(this.tungChungScene.group);
    this.group.add(this.tatTungScene.group);
    this.group.add(this.neyagawaScene.group);
    this.group.add(this.ogimachiScene.group);
    this.group.add(this.waterSurface.mesh);

    if (renderer) {
      this.envMaps = generateSkyEnvironments(renderer);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      this.panoramaMesh.name = 'AquaPanorama';
      enhanceSceneMaterialsAndShadows(this.canalGroup, maxAniso);
      enhanceSceneMaterialsAndShadows(this.shatinScene.group, maxAniso);
      enhanceSceneMaterialsAndShadows(this.tungChungScene.group, maxAniso);
      enhanceSceneMaterialsAndShadows(this.tatTungScene.group, maxAniso);
      enhanceSceneMaterialsAndShadows(this.neyagawaScene.group, maxAniso);
      enhanceSceneMaterialsAndShadows(this.ogimachiScene.group, maxAniso);
    }

    this.setTimeOfDay('night', true);
  }

  private buildSkyAndLighting(): void {
    // Sky dome with smooth horizon gradient, drifting procedural clouds, sun glow & night stars
    const skyGeo = new THREE.SphereGeometry(140, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: this.skyColors.night.zenith.clone() },
        uHorizon: { value: this.skyColors.night.horizon.clone() },
        uSunCol: { value: this.skyColors.night.sun.clone() },
        uSunDir: { value: new THREE.Vector3(16, 42, 20).normalize() },
        uDayFactor: { value: 0.0 },
        uStarIntensity: { value: 1.0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunCol;
        uniform vec3 uSunDir;
        uniform float uDayFactor;
        uniform float uStarIntensity;
        uniform float uTime;
        varying vec3 vDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
          float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
          float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        void main() {
          float h = clamp(vDir.y * 0.9 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.68));

          // Soft atmospheric sun scatter / dusk halo
          float sunDot = max(0.0, dot(normalize(vDir), normalize(uSunDir)));
          col += uSunCol * (pow(sunDot, 10.0) * 0.16 + pow(sunDot, 96.0) * 0.38) * (0.18 + 0.82 * uDayFactor);

          // 2-octave gently drifting cumulus clouds
          if (vDir.y > 0.05) {
            vec2 cloudUv = vDir.xz / (vDir.y + 0.24) * 1.35;
            cloudUv += vec2(uTime * 0.012, uTime * 0.004);
            float n = noise2(cloudUv) * 0.64 + noise2(cloudUv * 2.35 + vec2(4.1, -2.7)) * 0.36;
            float cloudMask = smoothstep(0.54, 0.82, n) * smoothstep(0.05, 0.28, vDir.y);
            vec3 dayCloud = mix(vec3(0.86, 0.91, 0.96), vec3(1.0, 0.99, 0.96), smoothstep(0.55, 0.85, n));
            vec3 duskCloud = mix(vec3(0.45, 0.32, 0.42), uSunCol * 1.1, pow(sunDot, 2.0) * 0.75 + 0.25);
            vec3 nightCloud = vec3(0.09, 0.14, 0.23);
            vec3 cloudCol = uDayFactor > 0.5
              ? mix(duskCloud, dayCloud, (uDayFactor - 0.5) * 2.0)
              : mix(nightCloud, duskCloud, uDayFactor * 2.0);
            float cloudAlpha = cloudMask * mix(0.22, 0.58, uDayFactor);
            col = mix(col, cloudCol, cloudAlpha);
          }

          if (uStarIntensity > 0.02 && vDir.y > 0.1) {
            vec3 cell = floor(vDir * 130.0);
            float n = hash(cell);
            if (n > 0.992) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + n * 100.0);
              col += vec3(0.85, 0.92, 1.0) * twinkle * uStarIntensity * smoothstep(0.1, 0.5, vDir.y);
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    skyDome.name = 'SkyDome';
    this.group.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight('#2d4b7a', '#2b1812', 0.85);
    this.group.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#7ca8ff', 1.15);
    this.dirLight.position.set(16, 36, 22);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 110;
    this.dirLight.shadow.camera.left = -32;
    this.dirLight.shadow.camera.right = 32;
    this.dirLight.shadow.camera.top = 32;
    this.dirLight.shadow.camera.bottom = -32;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.04;
    this.group.add(this.dirLight);

    // Subtle non-shadow counter-fill directional light for richer 3D sculptural shading
    this.fillLight = new THREE.DirectionalLight('#a8c8f0', 0.35);
    this.fillLight.position.set(-20, 18, -16);
    this.group.add(this.fillLight);

    // Warm architectural fill from Sun Plaza stage & waterfront promenade
    this.stageFillLight = new THREE.PointLight('#ffd29a', 2.8, 48, 1.3);
    this.stageFillLight.position.set(0, 7.2, 16.5);
    this.group.add(this.stageFillLight);

    this.basinGlowLight = new THREE.PointLight('#38d4e8', 2.4, 34, 1.4);
    this.basinGlowLight.position.set(0, 4.5, -1.5);
    this.group.add(this.basinGlowLight);
  }

  private buildCanalBasinAndStage(): void {
    const deckTex = createStageDeckTexture();
    deckTex.repeat.set(8, 3);

    const stoneTex = createStuccoTexture('#2a2d36', '#454a57');
    stoneTex.repeat.set(8, 2);

    // Shallow turquoise-teal basin floor matching Canal City Hakata's canal bed
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#174854',
      roughness: 0.85,
      metalness: 0.08,
    });
    const basinFloor = new THREE.Mesh(new THREE.PlaneGeometry(98, 28), floorMat);
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.set(0, -1.05, 0.5);
    this.canalGroup.add(basinFloor);

    // Basin perimeter walls (North wall at z = -11.5, South promenade wall at z = +11.2)
    const wallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.72,
      metalness: 0.1,
    });

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(96, 2.1, 1.2), wallMat);
    northWall.position.set(0, -0.05, -11.8);
    this.canalGroup.add(northWall);

    // South promenade deck (B1F viewing terrace along +Z)
    const promenadeMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.65,
      metalness: 0.18,
    });
    const southDeck = new THREE.Mesh(new THREE.BoxGeometry(96, 1.5, 9.0), promenadeMat);
    southDeck.position.set(0, -0.1, 15.6);
    this.canalGroup.add(southDeck);

    // East & West canal quays
    const eastQuay = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 24), promenadeMat);
    eastQuay.position.set(36, -0.15, 0);
    this.canalGroup.add(eastQuay);

    const westQuay = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 24), promenadeMat);
    westQuay.position.set(-36, -0.15, 0);
    this.canalGroup.add(westQuay);

    // Protruding Sun Plaza Circular Stage on the +Z canal edge (iconic round stage!)
    const stageGroup = new THREE.Group();
    stageGroup.position.set(0, 0, 11.4);

    const stageDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(6.3, 6.6, 1.2, 40),
      promenadeMat
    );
    stageDeck.position.y = 0.05;
    stageGroup.add(stageDeck);

    // Warm golden under-lip stage cove ring
    const coveMat = new THREE.MeshBasicMaterial({ color: '#f5be62' });
    this.coveStripMats.push(coveMat);
    const stageRimLight = new THREE.Mesh(
      new THREE.TorusGeometry(6.32, 0.06, 8, 48),
      coveMat
    );
    stageRimLight.rotation.x = Math.PI / 2;
    stageRimLight.position.y = 0.62;
    stageGroup.add(stageRimLight);

    // Stage coping band
    const stageCoping = new THREE.Mesh(
      new THREE.CylinderGeometry(6.48, 6.48, 0.14, 40),
      wallMat
    );
    stageCoping.position.y = 0.66;
    stageGroup.add(stageCoping);

    this.canalGroup.add(stageGroup);

    // B1F glass & steel waterfront guardrails flanking the stage along z = 11.1
    const railMetalMat = new THREE.MeshStandardMaterial({
      color: '#8f9aa8',
      roughness: 0.35,
      metalness: 0.85,
    });
    const glassRailMat = new THREE.MeshPhysicalMaterial({
      color: '#8ad8f0',
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.1,
    });

    for (const side of [-1, 1]) {
      const len = 18;
      const centerX = side * 15.2;
      const glassPanel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.06), glassRailMat);
      glassPanel.position.set(centerX, 1.1, 11.15);
      this.canalGroup.add(glassPanel);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.12), railMetalMat);
      topBar.position.set(centerX, 1.56, 11.15);
      this.canalGroup.add(topBar);
    }
  }

  /** Front-face Z of the Grand Hyatt podium (concave crescent + convex central glass bay). */
  private facadeFrontZ(x: number): number {
    const ax = Math.min(Math.abs(x), HYATT_R - 0.01);
    const flank = HYATT_CZ - Math.sqrt(HYATT_R * HYATT_R - ax * ax);
    if (ax < BAY_HALF) {
      const bay = this.bayCenterZ + Math.sqrt(this.bayRadius * this.bayRadius - ax * ax);
      return Math.max(flank, bay);
    }
    return flank;
  }

  /** Concave crescent band concentric with the Grand Hyatt podium, facing +Z toward Sun Plaza. */
  private addCrescentBand(
    radius: number,
    height: number,
    centerY: number,
    arc: number,
    mat: THREE.Material,
    segs = 48
  ): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(radius, radius, height, segs, 1, true, Math.PI - arc / 2, arc);
    geo.scale(-1, 1, 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, centerY, HYATT_CZ);
    this.canalGroup.add(mesh);
    return mesh;
  }

  /** Point on a crescent of given radius at angle phi (0 = back-center, + = right). */
  private crescentPoint(radius: number, phi: number): { x: number; z: number } {
    return { x: radius * Math.sin(phi), z: HYATT_CZ - radius * Math.cos(phi) };
  }

  private buildGrandHyattAndPanorama(): void {
    const beigeTex = createStuccoTexture('#c8b4a2', '#e2d3c3');
    beigeTex.repeat.set(2, 4);
    const beigeMat = new THREE.MeshStandardMaterial({ map: beigeTex, roughness: 0.78, metalness: 0.04 });
    const mauveTex = createStuccoTexture('#a98b81', '#c2a59a');
    mauveTex.repeat.set(3, 4);
    const mauveMat = new THREE.MeshStandardMaterial({ map: mauveTex, roughness: 0.82, metalness: 0.04 });

    // --- 1. Concave crescent podium flanks (canal-level brick, banded mauve stucco floors, 4F ribbon windows)
    const podium = createHyattPodiumTextures();
    const podiumRepeat = Math.round((HYATT_R * HYATT_ARC) / 6.6);
    podium.map.repeat.set(podiumRepeat, 1);
    podium.emissiveMap.repeat.set(podiumRepeat, 1);
    const podiumMat = new THREE.MeshStandardMaterial({
      map: podium.map,
      emissiveMap: podium.emissiveMap,
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      roughness: 0.82,
      metalness: 0.04,
    });
    this.facadeGlowMats.push({ mat: podiumMat, night: 0.95, day: 0.0 });
    const podiumH = HYATT_TOP + 1;
    this.addCrescentBand(HYATT_R, podiumH, -1 + podiumH / 2, HYATT_ARC, podiumMat, 72);

    // Return walls closing both ends of the crescent podium
    for (const sign of [-1, 1]) {
      const phi = sign * HYATT_ARC * 0.5;
      const p = this.crescentPoint(HYATT_R + 6, phi);
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.8, PARAPET_TOP + 1, 12), mauveMat);
      end.position.set(p.x, (PARAPET_TOP - 1) / 2, p.z);
      end.rotation.y = Math.PI - phi;
      this.canalGroup.add(end);
    }

    // --- 2. Convex central glass bay (warm canal-level restaurant + 2F/3F glass curtain walls)
    const bayTex = createHyattBayTextures();
    const bayMat = new THREE.MeshStandardMaterial({
      map: bayTex.map,
      emissiveMap: bayTex.emissiveMap,
      emissive: '#ffffff',
      emissiveIntensity: 1.0,
      roughness: 0.24,
      metalness: 0.5,
    });
    this.facadeGlowMats.push({ mat: bayMat, night: 1.05, day: 0.1 });
    const bayHalfAng = Math.asin(BAY_HALF / this.bayRadius);
    const bayH = BAY_TOP + 1;
    const bay = new THREE.Mesh(
      new THREE.CylinderGeometry(this.bayRadius, this.bayRadius, bayH, 40, 1, true, -bayHalfAng, bayHalfAng * 2),
      bayMat
    );
    bay.position.set(0, -1 + bayH / 2, this.bayCenterZ);
    this.canalGroup.add(bay);

    // Curved beige cap slab over the glass bay
    const capR = this.bayRadius + 0.55;
    const capHalf = Math.asin(Math.min(0.99, (BAY_HALF + 0.4) / capR));
    const bayCap = new THREE.Mesh(
      new THREE.CylinderGeometry(capR, capR, 0.5, 40, 1, false, -capHalf, capHalf * 2),
      beigeMat
    );
    bayCap.position.set(0, BAY_TOP + 0.25, this.bayCenterZ);
    this.canalGroup.add(bayCap);

    // Two great round beige columns + bay edge pilasters
    for (const cx of [-3.4, 3.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, bayH, 20), beigeMat);
      col.position.set(cx, -1 + bayH / 2, this.facadeFrontZ(cx) + 0.62);
      this.canalGroup.add(col);
    }
    for (const sign of [-1, 1]) {
      const px = sign * BAY_HALF;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.3, bayH + 0.5, 1.4), beigeMat);
      pil.position.set(px, -1 + (bayH + 0.5) / 2, this.facadeFrontZ(px) + 0.45);
      pil.rotation.y = -Math.asin(px / HYATT_R);
      this.canalGroup.add(pil);
    }

    // --- 3. Long curved glass canopy over the canal-level restaurants
    const canopySamples = 96;
    const canopyPos: number[] = [];
    const canopyIdx: number[] = [];
    const outerPts: THREE.Vector3[] = [];
    const covePts: THREE.Vector3[] = [];
    for (let i = 0; i <= canopySamples; i++) {
      const x = THREE.MathUtils.lerp(-24, 24, i / canopySamples);
      const fz = this.facadeFrontZ(x);
      canopyPos.push(x, 5.6, fz + 0.12, x, 5.25, fz + 2.5);
      outerPts.push(new THREE.Vector3(x, 5.22, fz + 2.5));
      covePts.push(new THREE.Vector3(x, 5.08, fz + 2.42));
      if (i < canopySamples) {
        const a = i * 2;
        canopyIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const canopyGeo = new THREE.BufferGeometry();
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(canopyPos, 3));
    canopyGeo.setIndex(canopyIdx);
    canopyGeo.computeVertexNormals();
    const canopy = new THREE.Mesh(
      canopyGeo,
      new THREE.MeshPhysicalMaterial({
        color: '#cfe0ea',
        transparent: true,
        opacity: 0.42,
        roughness: 0.15,
        metalness: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.canalGroup.add(canopy);
    const canopyFrameMat = new THREE.MeshStandardMaterial({ color: '#8d969e', roughness: 0.35, metalness: 0.85 });
    this.canalGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerPts), 96, 0.09, 6, false), canopyFrameMat)
    );
    const canopyCoveMat = new THREE.MeshBasicMaterial({ color: '#ffd59a' });
    this.coveStripMats.push(canopyCoveMat);
    this.canalGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(covePts), 96, 0.045, 5, false), canopyCoveMat)
    );

    // --- 4. Roof terrace parapet, beige coping, black baluster railing & spotlight fixtures
    const parapetTex = createHyattParapetTexture();
    parapetTex.repeat.set(podiumRepeat, 1);
    const parapetMat = new THREE.MeshStandardMaterial({ map: parapetTex, roughness: 0.8, metalness: 0.04 });
    const parapetH = PARAPET_TOP - HYATT_TOP;
    this.addCrescentBand(HYATT_R, parapetH, HYATT_TOP + parapetH / 2, HYATT_ARC, parapetMat, 72);
    this.addCrescentBand(HYATT_R - 0.35, 0.42, PARAPET_TOP - 0.2, HYATT_ARC + 0.01, beigeMat, 72);
    this.addCrescentBand(HYATT_R - 0.3, 0.3, HYATT_TOP + 0.1, HYATT_ARC + 0.01, beigeMat, 72);

    const railTex = createRailingTexture();
    railTex.repeat.set(Math.round((HYATT_R * HYATT_ARC) / 1.2), 1);
    const railMat = new THREE.MeshStandardMaterial({
      color: '#1d1e22',
      map: railTex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.6,
    });
    this.addCrescentBand(HYATT_R - 0.15, 1.2, PARAPET_TOP + 0.6, HYATT_ARC, railMat, 72);

    const fixtureCount = 26;
    const fixtures = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.34, 0.3, 0.44),
      new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 0.45, metalness: 0.7 }),
      fixtureCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < fixtureCount; i++) {
      const phi = THREE.MathUtils.lerp(-HYATT_ARC * 0.47, HYATT_ARC * 0.47, i / (fixtureCount - 1));
      const p = this.crescentPoint(HYATT_R - 0.42, phi);
      dummy.position.set(p.x, PARAPET_TOP - 0.85, p.z);
      dummy.rotation.set(0, -phi, 0);
      dummy.updateMatrix();
      fixtures.setMatrixAt(i, dummy.matrix);
    }
    fixtures.instanceMatrix.needsUpdate = true;
    this.canalGroup.add(fixtures);

    // --- 5. Planted roof terrace (deck, hedge line & trees)
    const deckGeo = new THREE.RingGeometry(HYATT_R - 0.2, TOWER_R + 0.5, 64, 1, Math.PI / 2 - HYATT_ARC / 2, HYATT_ARC);
    deckGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, new THREE.MeshStandardMaterial({ color: '#5d5953', roughness: 0.9 }));
    deck.position.set(0, PARAPET_TOP - 0.05, HYATT_CZ);
    this.canalGroup.add(deck);

    const hedgeTex = createStuccoTexture('#2f5a2c', '#5b9a46');
    hedgeTex.repeat.set(24, 1);
    const hedgeMat = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.95 });
    this.addCrescentBand(HYATT_R + 0.9, 1.1, PARAPET_TOP + 0.5, HYATT_ARC * 0.96, hedgeMat, 64);

    const treeCount = 36;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.1, 0.16, 1, 6),
      new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.9 }),
      treeCount
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }),
      treeCount
    );
    let seed = 8128;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const leafColors = ['#3f7a3a', '#4f8f40', '#5c9a48', '#356b34', '#6aa552'];
    for (let i = 0; i < treeCount; i++) {
      const phi = (rand() - 0.5) * HYATT_ARC * 0.92;
      const r = HYATT_R + 1.8 + rand() * 6.8;
      const p = this.crescentPoint(r, phi);
      const h = 2.2 + rand() * 2.8;
      dummy.position.set(p.x, PARAPET_TOP + h / 2, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      const cr = 1.0 + rand() * 1.1;
      dummy.position.set(p.x, PARAPET_TOP + h + cr * 0.45, p.z);
      dummy.rotation.set(rand() * 3, rand() * 3, 0);
      dummy.scale.set(cr * 1.25, cr * 0.9, cr * 1.25);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(i, this.tempColor.set(leafColors[i % leafColors.length]));
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.canalGroup.add(trunks, crowns);

    // --- 6. Salmon-pink Grand Hyatt Fukuoka hotel tower rising behind the terrace
    const tower = createHotelTowerTextures();
    const towerH = TOWER_TOP - TOWER_BASE;
    const towerRepeatX = Math.round((TOWER_R * TOWER_ARC) / 7.2);
    tower.map.repeat.set(towerRepeatX, towerH / 9);
    tower.emissiveMap.repeat.set(towerRepeatX, towerH / 9);
    const towerMat = new THREE.MeshStandardMaterial({
      map: tower.map,
      emissiveMap: tower.emissiveMap,
      emissive: '#ffffff',
      emissiveIntensity: 0.85,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.facadeGlowMats.push({ mat: towerMat, night: 0.85, day: 0.0 });
    this.addCrescentBand(TOWER_R, towerH, TOWER_BASE + towerH / 2, TOWER_ARC, towerMat, 64);

    const salmonTex = createStuccoTexture('#d99389', '#eab0a6');
    salmonTex.repeat.set(3, 6);
    const salmonMat = new THREE.MeshStandardMaterial({ map: salmonTex, roughness: 0.82, metalness: 0.04 });
    this.addCrescentBand(TOWER_R - 0.45, 1.4, TOWER_TOP + 0.4, TOWER_ARC + 0.012, salmonMat, 64);
    const roofGeo = new THREE.RingGeometry(TOWER_R - 0.5, TOWER_R + 14, 48, 1, Math.PI / 2 - TOWER_ARC / 2, TOWER_ARC);
    roofGeo.rotateX(-Math.PI / 2);
    const towerRoof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: '#8f7a74', roughness: 0.9 }));
    towerRoof.position.set(0, TOWER_TOP + 1.1, HYATT_CZ);
    this.canalGroup.add(towerRoof);
    for (const sign of [-1, 1]) {
      const phi = sign * TOWER_ARC * 0.5;
      const p = this.crescentPoint(TOWER_R + 7, phi);
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.8, towerH + 1.1, 14), salmonMat);
      end.position.set(p.x, TOWER_BASE + (towerH + 1.1) / 2, p.z);
      end.rotation.y = Math.PI - phi;
      this.canalGroup.add(end);
    }

    // Central service core with stacked horizontal louvers, stepping above the roofline
    const louverTex = createLouverTexture();
    louverTex.repeat.set(2, 14);
    const louverMat = new THREE.MeshStandardMaterial({ map: louverTex, roughness: 0.6, metalness: 0.2 });
    const corePhi = -0.07;
    const coreP = this.crescentPoint(TOWER_R - 1.4, corePhi);
    const coreH = towerH + 4.5;
    const core = new THREE.Mesh(new THREE.BoxGeometry(5.6, coreH, 3.2), louverMat);
    core.position.set(coreP.x, TOWER_BASE + coreH / 2, coreP.z);
    core.rotation.y = -corePhi;
    this.canalGroup.add(core);
    const coreTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 2.4), salmonMat);
    coreTop.position.set(coreP.x, TOWER_BASE + coreH + 1.2, coreP.z);
    coreTop.rotation.y = -corePhi;
    this.canalGroup.add(coreTop);

    // --- 7. Canal Aqua Panorama projection skin wrapping the podium facade (projection-mapped)
    const panoGeo = new THREE.PlaneGeometry(46, 18.2, 120, 1);
    const pPos = panoGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const ax = Math.abs(x);
      const columnClear = ax <= 4.2 ? 1 : ax >= 5.4 ? 0 : 1 - (ax - 4.2) / 1.2;
      pPos.setZ(i, this.facadeFrontZ(x) + 0.35 + columnClear * 0.95);
    }
    pPos.needsUpdate = true;
    panoGeo.computeVertexNormals();
    this.panoramaMat = new THREE.MeshBasicMaterial({
      map: this.panorama.texture,
      transparent: true,
      opacity: 0.36,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    this.panoramaMesh = new THREE.Mesh(panoGeo, this.panoramaMat);
    this.panoramaMesh.position.set(0, 10.6, 0);
    this.panoramaMesh.name = 'AquaPanoramaProjectionWall';
    this.canalGroup.add(this.panoramaMesh);
  }

  private buildJerdeCanyonWings(): void {
    // Authentic Canal City Hakata crimson-terracotta, dark teal, and ochre canyon palette
    const tierPalette = [
      { base: '#b83c32', accent: '#df6450', cove: '#ffbe6b' }, // B1F Crimson-Terracotta
      { base: '#214d57', accent: '#488896', cove: '#ffd080' }, // 1F Dark Teal Band
      { base: '#c44638', accent: '#e5725a', cove: '#ffca78' }, // 2F Vibrant Red Terracotta
      { base: '#cf8e3b', accent: '#f3c46e', cove: '#ffb961' }, // 3F Warm Ochre
      { base: '#2a5663', accent: '#5ca3b5', cove: '#73e2f5' }, // 4F Canal Teal Accent
    ];

    const tierMaterials = tierPalette.map((p) => {
      const tex = createStuccoTexture(p.base, p.accent);
      tex.repeat.set(5, 1);
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.08,
      });
    });

    const ivyTex = createStuccoTexture('#2b5c2f', '#5ea64e');
    ivyTex.repeat.set(6, 1);
    const ivyMat = new THREE.MeshStandardMaterial({
      map: ivyTex,
      roughness: 0.9,
      metalness: 0.02,
    });

    const glassBalustradeMat = new THREE.MeshPhysicalMaterial({
      color: '#9ee4fa',
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.15,
    });

    const storefrontGlowColors = ['#ffcf8c', '#ffe2ad', '#ffd09c', '#a8e4ff', '#ffe0a8'];

    // Left (-X) & Right (+X) sweeping curved amphitheater balconies framing the canal
    // Placed cleanly at radius >= 19.2m around (0,0,4) so all camera views stay unobstructed and framed.
    for (const side of [-1, 1]) {
      const wingGroup = new THREE.Group();

      for (let t = 0; t < 5; t++) {
        const y = 1.8 + t * 3.85;
        const innerR = 19.2 + t * 0.9; // terraced canyon opening wider as it climbs!
        const outerR = innerR + 3.2;

        // Arc spans from North-side (-Z) around the East/West side to South-East/South-West (+Z)
        const arcLen = Math.PI * 0.62;
        const thetaStart = side === 1 ? Math.PI * 0.16 : Math.PI * 1.22;

        // Curved slab floor + front fascia
        const fasciaGeo = new THREE.CylinderGeometry(
          innerR,
          innerR + 0.15,
          1.25,
          28,
          1,
          true,
          thetaStart,
          arcLen
        );
        fasciaGeo.scale(-1, 1, 1);
        const fascia = new THREE.Mesh(fasciaGeo, tierMaterials[t]);
        fascia.position.set(0, y, 4.0);
        wingGroup.add(fascia);

        // Iconic Canal City lush ivy-draped curved planter terraces on alternating levels (1F & 3F)
        if (t === 1 || t === 3) {
          const ivyGeo = new THREE.CylinderGeometry(
            innerR - 0.12,
            innerR - 0.05,
            0.95,
            24,
            1,
            true,
            thetaStart + 0.08,
            arcLen * 0.42
          );
          ivyGeo.scale(-1, 1, 1);
          const ivyBand = new THREE.Mesh(ivyGeo, ivyMat);
          ivyBand.position.set(0, y + 0.15, 4.0);
          wingGroup.add(ivyBand);
        }

        // Recessed curved backdrop wall behind each balcony
        const backdropGeo = new THREE.CylinderGeometry(
          outerR,
          outerR,
          3.6,
          28,
          1,
          true,
          thetaStart,
          arcLen
        );
        backdropGeo.scale(-1, 1, 1);

        const storeMat = new THREE.MeshStandardMaterial({
          color: '#1b1d26',
          emissive: storefrontGlowColors[t],
          emissiveIntensity: 0.48,
          roughness: 0.4,
        });
        this.storefrontMats.push(storeMat);

        const backdrop = new THREE.Mesh(backdropGeo, storeMat);
        backdrop.position.set(0, y + 2.35, 4.0);
        wingGroup.add(backdrop);

        // Glass safety railing along each balcony edge
        const railGeo = new THREE.CylinderGeometry(
          innerR + 0.15,
          innerR + 0.15,
          1.0,
          28,
          1,
          true,
          thetaStart,
          arcLen
        );
        railGeo.scale(-1, 1, 1);
        const rail = new THREE.Mesh(railGeo, glassBalustradeMat);
        rail.position.set(0, y + 1.12, 4.0);
        wingGroup.add(rail);

        // Warm cove LED strip underneath each balcony curve
        const coveMat = new THREE.MeshBasicMaterial({ color: tierPalette[t].cove });
        this.coveStripMats.push(coveMat);
        const coveGeo = new THREE.CylinderGeometry(
          innerR + 0.08,
          innerR + 0.08,
          0.12,
          28,
          1,
          true,
          thetaStart,
          arcLen
        );
        coveGeo.scale(-1, 1, 1);
        const cove = new THREE.Mesh(coveGeo, coveMat);
        cove.position.set(0, y - 0.58, 4.0);
        wingGroup.add(cove);
      }

      // Vertical architectural ribs breaking up the canyon curve
      const ribAngles = side === 1 ? [0.22, 0.48, 0.74] : [1.28, 1.54, 1.78];
      for (const aFrac of ribAngles) {
        const ang = aFrac * Math.PI;
        const r = 20.0;
        const rx = Math.sin(ang) * r;
        const rz = Math.cos(ang) * r + 4.0;
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 22, 2.2), tierMaterials[0]);
        col.position.set(rx, 11, rz);
        col.lookAt(0, 11, 4.0);
        wingGroup.add(col);
      }

      this.canalGroup.add(wingGroup);
    }
  }

  private buildSkyBridgesAndSunSphere(): void {
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#cf9342',
      roughness: 0.42,
      metalness: 0.68,
    });
    const bridgeDeckMat = new THREE.MeshStandardMaterial({
      color: '#2d3340',
      roughness: 0.65,
      metalness: 0.3,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#9ce7ff',
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
    });

    // Two pedestrian sky-bridges crossing the canal at x = -17.8 and x = +17.8
    for (const bx of [-17.8, 17.8]) {
      const bridge = new THREE.Group();
      bridge.position.set(bx, 8.8, 0);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 22.5), bridgeDeckMat);
      bridge.add(deck);

      // Curved structural steel arch ribs along bridge sides
      for (const sideX of [-1.55, 1.55]) {
        const archCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sideX, -0.4, -11.2),
          new THREE.Vector3(sideX, 1.6, -5.5),
          new THREE.Vector3(sideX, 2.3, 0),
          new THREE.Vector3(sideX, 1.6, 5.5),
          new THREE.Vector3(sideX, -0.4, 11.2),
        ]);
        const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.18, 8, false), steelMat);
        bridge.add(archMesh);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 22.4), glassMat);
        rail.position.set(sideX, 0.72, 0);
        bridge.add(rail);
      }

      // Signature crimson-amber skybridge soffit lighting
      const underStripMat = new THREE.MeshBasicMaterial({ color: '#ff6648' });
      this.coveStripMats.push(underStripMat);
      const underStrip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 21.8), underStripMat);
      underStrip.position.y = -0.26;
      bridge.add(underStrip);

      this.canalGroup.add(bridge);
    }

    // Overhead Lighting Truss spanning the atrium
    const trussMat = new THREE.MeshStandardMaterial({
      color: '#1b202b',
      roughness: 0.5,
      metalness: 0.8,
    });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(36, 0.55, 0.65), trussMat);
    truss.position.set(0, 22.8, -2.5);
    this.canalGroup.add(truss);
  }

  private buildBalconyCrowd(): void {
    const audience = buildRealisticAudience();
    this.canalGroup.add(audience.group);
    this.audienceDispose = audience.dispose;
  }

  private buildMovingBeams(): void {
    const beamConeGeo = new THREE.ConeGeometry(2.5, 25, 24, 1, true);
    // Shift cone so apex is at origin (0,0,0) and opens downward along -Y
    beamConeGeo.translate(0, -12.5, 0);

    const beamX = [-15, -10.5, -6, -2, 2, 6, 10.5, 15];
    for (let i = 0; i < beamX.length; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(beamX[i], 22.6, -2.5);

      const coneMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#38d4e8') },
          uOpacity: { value: 0.04 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            // vUv.y = 1 near apex, 0 at bottom opening
            float distFade = pow(max(vUv.y, 0.0001), 1.45) * smoothstep(0.0, 0.22, vUv.y);
            float edge = pow(max(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0001), 1.5);
            float alpha = distFade * edge * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });

      const cone = new THREE.Mesh(beamConeGeo, coneMat);
      pivot.add(cone);
      this.canalGroup.add(pivot);

      this.movingBeams.push({
        pivot,
        coneMat,
        baseYaw: (i - 3.5) * -0.08,
        basePitch: 0.14,
        phase: i * 0.78,
      });
    }
  }

  setVenue(venue: VenueId): void {
    this.venue = venue;
    const isCanal = venue === 'canal-city';
    const isShatin = venue === 'shatin-ntp';
    const isTungChung = venue === 'tung-chung';
    const isTatTung = venue === 'tat-tung';
    const isNeyagawa = venue === 'neyagawa';
    const isOgimachi = venue === 'ogimachi';
    this.canalGroup.visible = isCanal;
    this.shatinScene.group.visible = isShatin;
    this.tungChungScene.group.visible = isTungChung;
    this.tatTungScene.group.visible = isTatTung;
    this.neyagawaScene.group.visible = isNeyagawa;
    this.ogimachiScene.group.visible = isOgimachi;
    this.waterSurface.mesh.visible = !isTatTung && !isNeyagawa && !isOgimachi;

    if (isCanal) {
      this.waterSurface.mesh.position.set(0, 0, 0);
      this.waterSurface.mesh.scale.set(1, 1, 1);
      this.waterSurface.setOpacityScale(1.0);
    } else if (isShatin) {
      // Scale glossy Sky Mirror water sheet to fit strictly inside the 32m × 13m Sha Tin splash plaza
      this.waterSurface.mesh.position.set(0, 0.015, -0.5);
      this.waterSurface.mesh.scale.set(0.335, 1, 0.5);
      this.waterSurface.setOpacityScale(1.0);
    } else if (isTungChung) {
      // Thin glossy wet sheen fitted strictly inside the 19.2m × 14.4m (16×12 tile) Kinetica grid
      this.waterSurface.mesh.position.set(0, 0.012, 0);
      this.waterSurface.mesh.scale.set(0.2, 1, 0.554);
      this.waterSurface.setOpacityScale(0.26);
    }

    this.applyTimeOfDay(this.dayFactor);
  }

  getVenue(): VenueId {
    return this.venue;
  }

  setTimeOfDay(tod: TimeOfDay, immediate = false): void {
    this.timeOfDay = tod;
    this.targetDayFactor = tod === 'night' ? 0 : tod === 'dusk' ? 0.5 : 1.0;
    if (immediate) {
      this.dayFactor = this.targetDayFactor;
      this.applyTimeOfDay(this.dayFactor);
    }
  }

  getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  getDayFactor(): number {
    return this.dayFactor;
  }

  private applyTimeOfDay(df: number): void {
    const n = this.skyColors.night;
    const d = this.skyColors.dusk;
    const day = this.skyColors.day;

    const zenith = new THREE.Color();
    const horizon = new THREE.Color();
    const fogCol = new THREE.Color();
    const sunCol = new THREE.Color();
    const dirCol = new THREE.Color();
    const hSky = new THREE.Color();
    const hGround = new THREE.Color();

    if (df <= 0.5) {
      const t = df * 2;
      zenith.lerpColors(n.zenith, d.zenith, t);
      horizon.lerpColors(n.horizon, d.horizon, t);
      fogCol.lerpColors(n.fog, d.fog, t);
      sunCol.lerpColors(n.sun, d.sun, t);
      dirCol.lerpColors(n.dir, d.dir, t);
      hSky.lerpColors(n.hemiSky, d.hemiSky, t);
      hGround.lerpColors(n.hemiGround, d.hemiGround, t);
    } else {
      const t = (df - 0.5) * 2;
      zenith.lerpColors(d.zenith, day.zenith, t);
      horizon.lerpColors(d.horizon, day.horizon, t);
      fogCol.lerpColors(d.fog, day.fog, t);
      sunCol.lerpColors(d.sun, day.sun, t);
      dirCol.lerpColors(d.dir, day.dir, t);
      hSky.lerpColors(d.hemiSky, day.hemiSky, t);
      hGround.lerpColors(d.hemiGround, day.hemiGround, t);
    }

    (this.skyMat.uniforms.uZenith.value as THREE.Color).copy(zenith);
    (this.skyMat.uniforms.uHorizon.value as THREE.Color).copy(horizon);
    (this.skyMat.uniforms.uSunCol.value as THREE.Color).copy(sunCol);
    this.skyMat.uniforms.uDayFactor.value = df;
    this.skyMat.uniforms.uStarIntensity.value = Math.max(0, 1 - df * 2.2);

    this.scene.fog = new THREE.FogExp2(fogCol.getHex(), THREE.MathUtils.lerp(0.0085, 0.0045, df));
    this.hemiLight.color.copy(hSky);
    this.hemiLight.groundColor.copy(hGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.68, 1.04, df);

    this.dirLight.color.copy(dirCol);
    this.dirLight.intensity = THREE.MathUtils.lerp(0.95, 1.78, df);
    this.dirLight.position.set(16, THREE.MathUtils.lerp(36, 52, df), THREE.MathUtils.lerp(22, 18, df));
    (this.skyMat.uniforms.uSunDir.value as THREE.Vector3).copy(this.dirLight.position).normalize();

    this.fillLight.color.copy(hSky);
    this.fillLight.intensity = THREE.MathUtils.lerp(0.22, 0.36, df);

    if (this.envMaps) {
      const targetEnv =
        df > 0.68 ? this.envMaps.day : df > 0.28 ? this.envMaps.dusk : this.envMaps.night;
      if (this.scene.environment !== targetEnv) {
        this.scene.environment = targetEnv;
      }
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.45, 0.85, df);
    }

    this.stageFillLight.intensity = THREE.MathUtils.lerp(2.8, 0.55, df);

    // Storefront glow & cove lights dim gracefully in daylight
    const storeEmissive = THREE.MathUtils.lerp(0.58, 0.12, df);
    for (const m of this.storefrontMats) {
      m.emissiveIntensity = storeEmissive;
    }
    // Grand Hyatt podium / tower lit windows glow at night and switch off in daylight
    for (const g of this.facadeGlowMats) {
      g.mat.emissiveIntensity = THREE.MathUtils.lerp(g.night, g.day, df);
    }

    // Projection mapping wall stays soft at night/dusk and subtle on glass during day
    this.panoramaMat.opacity = THREE.MathUtils.lerp(0.36, 0.14, df);

    this.shatinScene.applyDayFactor(df);
    this.tungChungScene.applyDayFactor(df);
    this.tatTungScene.applyDayFactor(df);
    this.neyagawaScene.applyDayFactor(df);
    this.ogimachiScene.applyDayFactor(df);
    this.waterSurface.setEnvironment(df, horizon, zenith, sunCol);
  }

  update(
    dt: number,
    time: number,
    beatPhase: number,
    energy: AudioEnergy,
    palette: PaletteSpec,
    combo: number,
    hype: number,
    totalFlow: number,
    activeJets: ReadonlyArray<{ x: number; z: number; height: number }> = []
  ): void {
    // Smoothly interpolate dayFactor on time-of-day switch
    if (Math.abs(this.dayFactor - this.targetDayFactor) > 0.002) {
      this.dayFactor = THREE.MathUtils.lerp(this.dayFactor, this.targetDayFactor, Math.min(1, dt * 4.5));
      this.applyTimeOfDay(this.dayFactor);
    }

    this.skyMat.uniforms.uTime.value = time;
    this.waterSurface.update(time);

    if (this.venue === 'shatin-ntp') {
      this.panoramaMesh.visible = false;
      this.tempColor.set(palette.colors[0]).multiplyScalar(0.35);
      this.waterSurface.setPanoramaTint(this.tempColor);
      this.basinGlowLight.color.set(palette.accent);
      this.basinGlowLight.intensity =
        (0.85 + totalFlow * 1.8 + energy.bass * 1.0) * (1 - this.dayFactor * 0.78);
      this.shatinScene.update(dt, time, energy, palette, totalFlow);
      return;
    }

    if (this.venue === 'tung-chung') {
      this.panoramaMesh.visible = false;
      this.tempColor.set(palette.colors[0]).multiplyScalar(0.28 * (1 - this.dayFactor * 0.65));
      this.waterSurface.setPanoramaTint(this.tempColor);
      this.basinGlowLight.color.set(palette.accent);
      this.basinGlowLight.intensity =
        (0.75 + totalFlow * 1.7 + energy.bass * 0.9) * (1 - this.dayFactor * 0.8);
      this.tungChungScene.update(dt, time, energy, palette, totalFlow, activeJets);
      return;
    }

    if (this.venue === 'tat-tung') {
      this.panoramaMesh.visible = false;
      this.basinGlowLight.color.set(palette.accent);
      this.basinGlowLight.intensity = (0.45 + totalFlow * 0.9) * (1 - this.dayFactor * 0.85);
      this.tatTungScene.update(dt, time, energy, palette, totalFlow);
      return;
    }

    if (this.venue === 'neyagawa') {
      this.panoramaMesh.visible = false;
      this.basinGlowLight.color.set(palette.accent);
      this.basinGlowLight.intensity = (0.55 + totalFlow * 1.4) * (1 - this.dayFactor * 0.85);
      this.neyagawaScene.update(dt, time, energy, palette, totalFlow, activeJets);
      return;
    }

    if (this.venue === 'ogimachi') {
      this.panoramaMesh.visible = false;
      this.basinGlowLight.color.set(palette.accent);
      this.basinGlowLight.intensity = (0.85 + totalFlow * 1.9) * (1 - this.dayFactor * 0.82);
      this.ogimachiScene.update(dt, time, energy, palette, totalFlow, activeJets);
      return;
    }

    const panoOn = this.panorama.getTheme() !== 'off';
    this.panoramaMesh.visible = panoOn;
    if (panoOn) {
      this.panorama.update(dt, time, beatPhase, energy, palette.colors, combo, hype);
      this.tempColor.set(palette.colors[0]).multiplyScalar(0.55);
    } else {
      this.tempColor.set('#0c1724');
    }
    this.waterSurface.setPanoramaTint(this.tempColor);

    this.basinGlowLight.color.set(palette.accent);
    this.basinGlowLight.intensity =
      (1.2 + totalFlow * 2.4 + energy.bass * 1.4) * (1 - this.dayFactor * 0.72);

    // Gentle, dimmed moving-head beams so backdrop stays easy on the eyes
    const beamVisibility = Math.max(0.02, 1 - this.dayFactor * 0.92);
    for (let i = 0; i < this.movingBeams.length; i++) {
      const b = this.movingBeams[i];
      const swing = Math.sin(time * 0.22 + b.phase) * 0.11;
      const tilt = b.basePitch + Math.cos(time * 0.18 + b.phase * 1.3) * 0.07;
      b.pivot.rotation.set(tilt, 0, b.baseYaw + swing);
      const c = palette.colors[i % 3];
      (b.coneMat.uniforms.uColor.value as THREE.Color).set(c);
      b.coneMat.uniforms.uOpacity.value =
        (0.025 + energy.bass * 0.018 + totalFlow * 0.024) * beamVisibility * (panoOn ? 1.0 : 0.45);
    }
  }

  getTungChungCrowdStats() {
    return this.tungChungScene.getCrowdStats();
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.waterSurface.setOptics(reflectTex, reflectMatrix);
    this.ogimachiScene.setOptics(reflectTex, reflectMatrix);
    this.neyagawaScene.setOptics(reflectTex, reflectMatrix);
  }

  getWaterPlaneY(): number {
    if (this.venue === 'tat-tung') return 0.62;
    if (this.venue === 'neyagawa') return -0.04;
    if (this.venue === 'ogimachi') return 0.01;
    return 0.0;
  }

  getOpticsHiddenMeshes(): THREE.Object3D[] {
    return [
      this.waterSurface.mesh,
      ...this.ogimachiScene.getReflectHiddenObjects(),
      ...this.neyagawaScene.getReflectHiddenObjects(),
    ];
  }

  dispose(): void {
    this.waterSurface.dispose();
    this.panorama.texture.dispose();
    this.shatinScene.dispose();
    this.tungChungScene.dispose();
    this.tatTungScene.dispose();
    this.neyagawaScene.dispose();
    this.ogimachiScene.dispose();
    this.envMaps?.dispose();
    this.audienceDispose?.();
  }
}
