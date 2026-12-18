import * as THREE from 'three';
import { AudioEnergy, PaletteSpec, TimeOfDay } from '../types/fountain';
import {
  AquaPanoramaRenderer,
  createGlassFacadeTexture,
  createStageDeckTexture,
  createStuccoTexture,
} from './textures';
import { WaterSurface } from './WaterSurface';

interface SpectatorEntry {
  basePos: THREE.Vector3;
  facingAngle: number;
  phase: number;
  scaleY: number;
}

interface MovingBeam {
  pivot: THREE.Group;
  coneMat: THREE.ShaderMaterial;
  baseYaw: number;
  basePitch: number;
  phase: number;
}

export class CanalCityEnvironment {
  readonly group = new THREE.Group();
  readonly waterSurface = new WaterSurface();
  readonly panorama = new AquaPanoramaRenderer();

  private readonly scene: THREE.Scene;
  private skyMat!: THREE.ShaderMaterial;
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private stageFillLight!: THREE.PointLight;
  private basinGlowLight!: THREE.PointLight;
  private sunSphereMat!: THREE.MeshStandardMaterial;
  private panoramaMesh!: THREE.Mesh;
  private panoramaMat!: THREE.MeshBasicMaterial;

  private storefrontMats: THREE.MeshStandardMaterial[] = [];
  private coveStripMats: THREE.MeshBasicMaterial[] = [];
  private movingBeams: MovingBeam[] = [];

  private spectatorMesh!: THREE.InstancedMesh;
  private lightstickMesh!: THREE.InstancedMesh;
  private spectators: SpectatorEntry[] = [];
  private readonly dummy = new THREE.Object3D();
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

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scene.add(this.group);

    this.buildSkyAndLighting();
    this.buildCanalBasinAndStage();
    this.buildGrandHyattAndPanorama();
    this.buildJerdeCanyonWings();
    this.buildSkyBridgesAndSunSphere();
    this.buildBalconyCrowd();
    this.buildMovingBeams();

    this.group.add(this.waterSurface.mesh);
    this.setTimeOfDay('night', true);
  }

  private buildSkyAndLighting(): void {
    // Sky dome with smooth horizon gradient & subtle twinkling stars at night
    const skyGeo = new THREE.SphereGeometry(140, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: this.skyColors.night.zenith.clone() },
        uHorizon: { value: this.skyColors.night.horizon.clone() },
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
        uniform float uStarIntensity;
        uniform float uTime;
        varying vec3 vDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          float h = clamp(vDir.y * 0.9 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.68));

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
    this.group.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight('#2d4b7a', '#2b1812', 0.85);
    this.group.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#7ca8ff', 1.15);
    this.dirLight.position.set(16, 36, 22);
    this.group.add(this.dirLight);

    // Warm architectural fill from Sun Plaza stage & basin center LED bounce
    this.stageFillLight = new THREE.PointLight('#ffbf78', 1.8, 42, 1.4);
    this.stageFillLight.position.set(0, 6.5, 13);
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
    this.group.add(basinFloor);

    // Basin perimeter walls (North wall at z = -11.5, South promenade wall at z = +11.2)
    const wallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.72,
      metalness: 0.1,
    });

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(96, 2.1, 1.2), wallMat);
    northWall.position.set(0, -0.05, -11.8);
    this.group.add(northWall);

    // South promenade deck (B1F viewing terrace along +Z)
    const promenadeMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.65,
      metalness: 0.18,
    });
    const southDeck = new THREE.Mesh(new THREE.BoxGeometry(96, 1.5, 9.0), promenadeMat);
    southDeck.position.set(0, -0.1, 15.6);
    this.group.add(southDeck);

    // East & West canal quays
    const eastQuay = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 24), promenadeMat);
    eastQuay.position.set(36, -0.15, 0);
    this.group.add(eastQuay);

    const westQuay = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 24), promenadeMat);
    westQuay.position.set(-36, -0.15, 0);
    this.group.add(westQuay);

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

    this.group.add(stageGroup);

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
      this.group.add(glassPanel);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.12), railMetalMat);
      topBar.position.set(centerX, 1.56, 11.15);
      this.group.add(topBar);
    }
  }

  private buildGrandHyattAndPanorama(): void {
    const glassTex = createGlassFacadeTexture();
    glassTex.repeat.set(3, 2);
    const terracottaTex = createStuccoTexture('#b84f34', '#df7d56');
    terracottaTex.repeat.set(3, 2);
    const ochreTex = createStuccoTexture('#cf8e3c', '#f0bf6c');
    ochreTex.repeat.set(3, 2);

    const glassMat = new THREE.MeshStandardMaterial({
      map: glassTex,
      roughness: 0.28,
      metalness: 0.72,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.75,
      metalness: 0.05,
    });
    const ochreMat = new THREE.MeshStandardMaterial({
      map: ochreTex,
      roughness: 0.74,
      metalness: 0.06,
    });

    // Sweeping Grand Hyatt central curved glass wall (behind the Aqua Panorama screen)
    const wallRadius = 58;
    const wallArc = 0.88; // ~51m chord
    const centralGlassGeo = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      27,
      36,
      1,
      true,
      Math.PI - wallArc / 2,
      wallArc
    );
    // Flip normals inward so interior cylinder faces +Z toward Sun Plaza
    centralGlassGeo.scale(-1, 1, 1);
    const centralWall = new THREE.Mesh(centralGlassGeo, glassMat);
    centralWall.position.set(0, 13.5, 45.2);
    this.group.add(centralWall);

    // The 2,500-inch Canal Aqua Panorama Projection Surface (curved 50m x 17.8m screen)
    const panoArc = 0.84;
    const panoRadius = 57.2;
    const panoGeo = new THREE.CylinderGeometry(
      panoRadius,
      panoRadius,
      18.2,
      40,
      1,
      true,
      Math.PI - panoArc / 2,
      panoArc
    );
    panoGeo.scale(-1, 1, 1);
    this.panoramaMat = new THREE.MeshBasicMaterial({
      map: this.panorama.texture,
      transparent: true,
      opacity: 0.78,
      blending: THREE.NormalBlending,
    });
    this.panoramaMesh = new THREE.Mesh(panoGeo, this.panoramaMat);
    this.panoramaMesh.position.set(0, 10.6, 45.2);
    this.panoramaMesh.name = 'AquaPanoramaProjectionWall';
    this.group.add(this.panoramaMesh);

    // Frame trim & roof cornice above Grand Hyatt glass curtain
    const corniceGeo = new THREE.CylinderGeometry(
      wallRadius - 0.5,
      wallRadius - 0.5,
      2.2,
      36,
      1,
      true,
      Math.PI - wallArc / 2 - 0.05,
      wallArc + 0.1
    );
    corniceGeo.scale(-1, 1, 1);
    const cornice = new THREE.Mesh(corniceGeo, ochreMat);
    cornice.position.set(0, 27.6, 45.2);
    this.group.add(cornice);

    // Flanking Grand Hyatt / Center Walk stepped hotel wing towers on left & right of projection wall
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 30, 10), terracottaMat);
      tower.position.set(side * 28.5, 14.5, -13.5);
      tower.rotation.y = side * -0.22;
      this.group.add(tower);

      // Lit hotel window facade overlay facing the canal
      const winPanel = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 24), glassMat);
      winPanel.position.set(side * 28.5 + (side === 1 ? -1.1 : 1.1), 15.0, -8.3);
      winPanel.rotation.y = side * -0.22;
      this.group.add(winPanel);

      // Warm hotel roof band
      const cap = new THREE.Mesh(new THREE.BoxGeometry(14.8, 1.8, 10.8), ochreMat);
      cap.position.set(side * 28.5, 29.5, -13.5);
      cap.rotation.y = side * -0.22;
      this.group.add(cap);
    }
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

      this.group.add(wingGroup);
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

      this.group.add(bridge);
    }

    // Iconic Overhead Sun Plaza Sphere & Celestial Bronze Rings
    const sunGroup = new THREE.Group();
    sunGroup.position.set(0, 24.5, -1.0);

    this.sunSphereMat = new THREE.MeshStandardMaterial({
      color: '#ffcf73',
      emissive: '#ff9d3b',
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.2,
    });
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 24), this.sunSphereMat);
    sunGroup.add(sunBall);

    const ringMat = new THREE.MeshStandardMaterial({
      color: '#d8a24a',
      roughness: 0.3,
      metalness: 0.85,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.11, 10, 48), ringMat);
    ring1.rotation.set(0.55, 0.3, 0);
    sunGroup.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.08, 10, 48), ringMat);
    ring2.rotation.set(-0.6, -0.4, 0.35);
    sunGroup.add(ring2);

    this.group.add(sunGroup);

    // Overhead Lighting Truss spanning the atrium
    const trussMat = new THREE.MeshStandardMaterial({
      color: '#1b202b',
      roughness: 0.5,
      metalness: 0.8,
    });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(36, 0.55, 0.65), trussMat);
    truss.position.set(0, 22.8, -2.5);
    this.group.add(truss);
  }

  private buildBalconyCrowd(): void {
    // 220 spectators along B1F canal promenade + 1F/2F curved balconies
    const positions: { pos: THREE.Vector3; angle: number }[] = [];

    // B1F waterfront spectators along left/right of Sun Plaza stage
    for (let i = 0; i < 64; i++) {
      const side = i < 32 ? -1 : 1;
      const idx = i % 32;
      const x = side * (7.2 + idx * 0.52);
      const z = 11.7 + (i % 3) * 0.45;
      positions.push({
        pos: new THREE.Vector3(x, 0.65, z),
        angle: Math.atan2(-x, -z),
      });
    }

    // 1F, 2F, 3F curved amphitheater balcony spectators
    for (let tier = 0; tier < 3; tier++) {
      const y = 2.45 + tier * 3.85;
      const r = 18.8 + tier * 0.9;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 26; k++) {
          const frac = 0.2 + (k / 25) * 0.54;
          const ang = (side === 1 ? frac : Math.PI + frac) * Math.PI;
          const x = Math.sin(ang) * r;
          const z = Math.cos(ang) * r + 4.0;
          positions.push({
            pos: new THREE.Vector3(x, y, z),
            angle: Math.atan2(-x, -z),
          });
        }
      }
    }

    this.spectators = positions.map((p, idx) => ({
      basePos: p.pos,
      facingAngle: p.angle,
      phase: idx * 0.43,
      scaleY: 0.88 + (idx % 5) * 0.06,
    }));

    const personGeo = new THREE.CapsuleGeometry(0.2, 0.72, 4, 8);
    const personMat = new THREE.MeshStandardMaterial({
      color: '#19202d',
      roughness: 0.8,
      metalness: 0.1,
    });
    this.spectatorMesh = new THREE.InstancedMesh(personGeo, personMat, this.spectators.length);
    this.spectatorMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.spectatorMesh);

    const stickGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6);
    const stickMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.lightstickMesh = new THREE.InstancedMesh(stickGeo, stickMat, this.spectators.length);
    this.lightstickMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.spectators.length; i++) {
      this.lightstickMesh.setColorAt(i, new THREE.Color('#38d4e8'));
    }
    this.group.add(this.lightstickMesh);
  }

  private buildMovingBeams(): void {
    const beamConeGeo = new THREE.ConeGeometry(4.2, 27, 24, 1, true);
    // Shift cone so apex is at origin (0,0,0) and opens downward along -Y
    beamConeGeo.translate(0, -13.5, 0);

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
          uOpacity: { value: 0.2 },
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
      this.group.add(pivot);

      this.movingBeams.push({
        pivot,
        coneMat,
        baseYaw: (i - 3.5) * -0.08,
        basePitch: 0.14,
        phase: i * 0.78,
      });
    }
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
    this.skyMat.uniforms.uStarIntensity.value = Math.max(0, 1 - df * 2.2);

    this.scene.fog = new THREE.FogExp2(fogCol.getHex(), THREE.MathUtils.lerp(0.0085, 0.0045, df));
    this.hemiLight.color.copy(hSky);
    this.hemiLight.groundColor.copy(hGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.72, 1.35, df);

    this.dirLight.color.copy(dirCol);
    this.dirLight.intensity = THREE.MathUtils.lerp(0.95, 1.95, df);
    this.dirLight.position.set(16, THREE.MathUtils.lerp(36, 52, df), THREE.MathUtils.lerp(22, 18, df));

    this.stageFillLight.intensity = THREE.MathUtils.lerp(1.9, 0.45, df);
    this.sunSphereMat.emissiveIntensity = THREE.MathUtils.lerp(1.5, 0.55, df);

    // Storefront glow & cove lights dim gracefully in daylight
    const storeEmissive = THREE.MathUtils.lerp(0.58, 0.12, df);
    for (const m of this.storefrontMats) {
      m.emissiveIntensity = storeEmissive;
    }

    // Projection mapping wall stays crisp at night/dusk and subtle on glass during day
    this.panoramaMat.opacity = THREE.MathUtils.lerp(0.76, 0.34, df);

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
    totalFlow: number
  ): void {
    // Smoothly interpolate dayFactor on time-of-day switch
    if (Math.abs(this.dayFactor - this.targetDayFactor) > 0.002) {
      this.dayFactor = THREE.MathUtils.lerp(this.dayFactor, this.targetDayFactor, Math.min(1, dt * 4.5));
      this.applyTimeOfDay(this.dayFactor);
    }

    this.skyMat.uniforms.uTime.value = time;
    this.waterSurface.update(time);

    this.panorama.update(dt, time, beatPhase, energy, palette.colors, combo, hype);
    this.tempColor.set(palette.colors[0]);
    this.waterSurface.setPanoramaTint(this.tempColor);

    this.basinGlowLight.color.set(palette.accent);
    this.basinGlowLight.intensity =
      (1.2 + totalFlow * 2.4 + energy.bass * 1.4) * (1 - this.dayFactor * 0.72);

    // Moving-head beams sweep in sync with music & fountain energy
    const beamVisibility = Math.max(0.02, 1 - this.dayFactor * 0.92);
    for (let i = 0; i < this.movingBeams.length; i++) {
      const b = this.movingBeams[i];
      const swing = Math.sin(time * 0.95 + b.phase) * (0.28 + hype * 0.16);
      const tilt = b.basePitch + Math.cos(time * 0.75 + b.phase * 1.3) * 0.22;
      b.pivot.rotation.set(tilt, 0, b.baseYaw + swing);
      const c = palette.colors[i % 3];
      (b.coneMat.uniforms.uColor.value as THREE.Color).set(c);
      b.coneMat.uniforms.uOpacity.value =
        (0.11 + energy.bass * 0.12 + totalFlow * 0.09) * beamVisibility;
    }

    // Animate spectators & synchronized glowing lightsticks
    const bounceAmp = 0.03 + hype * 0.11 + energy.bass * 0.05;
    const stickVis = 1 - this.dayFactor * 0.65;
    for (let i = 0; i < this.spectators.length; i++) {
      const s = this.spectators[i];
      const hop = Math.max(0, Math.sin(time * 5.2 + s.phase + beatPhase * Math.PI * 2)) * bounceAmp;

      this.dummy.position.set(s.basePos.x, s.basePos.y + 0.56 + hop * 0.45, s.basePos.z);
      this.dummy.rotation.set(0, s.facingAngle, 0);
      this.dummy.scale.set(1, s.scaleY, 1);
      this.dummy.updateMatrix();
      this.spectatorMesh.setMatrixAt(i, this.dummy.matrix);

      // Raised lightstick waving in time to beat
      const waveX = Math.sin(time * 4.5 + s.phase) * 0.22;
      const stickLift = 1.05 + hop * 1.45;
      this.dummy.position.set(
        s.basePos.x + Math.cos(s.facingAngle) * 0.28,
        s.basePos.y + stickLift,
        s.basePos.z - Math.sin(s.facingAngle) * 0.28
      );
      this.dummy.rotation.set(0.25, s.facingAngle, waveX);
      this.dummy.scale.setScalar(stickVis > 0.25 ? 0.9 + hype * 0.35 : 0.001);
      this.dummy.updateMatrix();
      this.lightstickMesh.setMatrixAt(i, this.dummy.matrix);

      const stickColor = palette.colors[i % 3];
      this.tempColor.set(stickColor);
      if (combo >= 15 && i % 7 === Math.floor(time * 8) % 7) {
        this.tempColor.set('#ffffff'); // camera flash / sparkle on high combo
      }
      this.lightstickMesh.setColorAt(i, this.tempColor);
    }
    this.spectatorMesh.instanceMatrix.needsUpdate = true;
    this.lightstickMesh.instanceMatrix.needsUpdate = true;
    if (this.lightstickMesh.instanceColor) {
      this.lightstickMesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.waterSurface.dispose();
    this.panorama.texture.dispose();
  }
}
