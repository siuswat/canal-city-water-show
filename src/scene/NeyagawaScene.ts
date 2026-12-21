import * as THREE from 'three';
import { AudioEnergy, PaletteSpec } from '../types/fountain';
import { FoliageSystem } from './FoliageBuilder';
import { GrassField } from './GrassField';
import { ActiveJetPoint, NeyagawaCrowd, NeyagawaCrowdStats } from './NeyagawaCrowd';
import { createNeyagawaBrickTexture, createNeyagawaPlazaTexture } from './textures';

/**
 * 3D environment for Osaka Neyagawa Park Fountain Plaza (大阪の寝屋川公園).
 * Modeled from reference footage: https://www.youtube.com/watch?v=x2fC9wnwchI&t=7s
 *   - Flush circular terracotta brick splash pad (R = 11.5m) with crisp yellow boundary ring
 *   - Recessed circular slotted trench drain grate (R = 8.4m)
 *   - 48 flush square stone deck plates at R = 9.95m (24 alternating arch-nozzle plates) + 12 inner plates
 *   - Central galvanized vertical-picket circular guardrail (R = 1.85m) enclosing big center geysers
 *   - Curved brick retaining wall + railing, curved metal pergola, terraced grass steps,
 *     stepped tan-brick wading water channel (水路), twin-pylon clock tower, white food truck,
 *     summer broadleaf & conifer trees, and distant red-and-white lattice tower.
 */
export class NeyagawaScene {
  readonly group = new THREE.Group();

  private splashPadMat!: THREE.MeshStandardMaterial;
  private plazaMat!: THREE.MeshStandardMaterial;
  private channelWaterMat!: THREE.ShaderMaterial;
  private wetCausticMat!: THREE.ShaderMaterial;
  private readonly reflectMeshes: THREE.Object3D[] = [];
  private lampGlobeMat!: THREE.MeshStandardMaterial;
  private washLight!: THREE.PointLight;
  private readonly foliage = new FoliageSystem();
  private readonly grassField = new GrassField();
  private readonly crowd = new NeyagawaCrowd();
  private disposables: { dispose: () => void }[] = [];
  private dayFactor = 1;

  constructor() {
    this.group.visible = false;

    this.buildSplashPadAndPlaza();
    this.buildCentralGuardrailAndManifold();
    this.buildCurvedBrickRetainingWall();
    this.buildArchedPergola();
    this.buildTerracedLawnSteps();
    this.buildWadingChannelAndClockTower();
    this.buildFoodTruckAndLamps();
    this.buildParkTreesAndSkyline();
    this.group.add(this.grassField.mesh);
    this.group.add(this.crowd.group);

    this.applyDayFactor(1);
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildSplashPadAndPlaza(): void {
    // Surrounding interlocking grayish-tan concrete plaza (top y = -0.025)
    const plazaTex = this.track(createNeyagawaPlazaTexture(20, 20));
    this.plazaMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      color: '#d4ccc2',
      roughness: 0.72,
      metalness: 0.04,
    });
    const outerPlaza = new THREE.Mesh(
      this.track(new THREE.RingGeometry(11.48, 52, 72)),
      this.plazaMat
    );
    outerPlaza.rotation.x = -Math.PI / 2;
    outerPlaza.position.y = -0.025;
    this.group.add(outerPlaza);

    // Underlying soil/plaza sub-deck so zero gaps show at edges
    const baseSub = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(112, 0.3, 112)),
      new THREE.MeshStandardMaterial({ color: '#4d6f45', roughness: 0.94 })
    );
    baseSub.position.set(0, -0.22, 0);
    this.group.add(baseSub);

    // Flush circular terracotta brick splash pad (R = 11.5m, top y = -0.045, glossy wet)
    const brickTex = this.track(createNeyagawaBrickTexture(10, 10));
    this.splashPadMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      color: '#b8766a',
      roughness: 0.16,
      metalness: 0.18,
    });
    const splashDisk = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(11.52, 11.52, 0.08, 72)),
      this.splashPadMat
    );
    splashDisk.position.y = -0.085;
    this.group.add(splashDisk);

    // Crisp bright yellow circular boundary stripe (R = 11.5m)
    const yellowLineMat = new THREE.MeshStandardMaterial({
      color: '#f2cf38',
      roughness: 0.45,
      metalness: 0.06,
    });
    const yellowLine = new THREE.Mesh(
      this.track(new THREE.RingGeometry(11.34, 11.56, 72)),
      yellowLineMat
    );
    yellowLine.rotation.x = -Math.PI / 2;
    yellowLine.position.y = -0.021;
    this.group.add(yellowLine);

    // Recessed circular dark metal slotted trench drain grate (R = 8.4m)
    const drainMat = new THREE.MeshStandardMaterial({
      color: '#2a2e32',
      roughness: 0.42,
      metalness: 0.72,
    });
    const drainRing = new THREE.Mesh(
      this.track(new THREE.RingGeometry(8.18, 8.62, 64)),
      drainMat
    );
    drainRing.rotation.x = -Math.PI / 2;
    drainRing.position.y = -0.036;
    this.group.add(drainRing);

    // Dynamic wet-film planar reflection + Voronoi caustic & splash-ripple sheen across circular brick pad
    this.wetCausticMat = this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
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
          varying vec2 vPos;
          varying vec3 vWorldPos;
          varying vec4 vReflectUv;
          void main() {
            vPos = position.xy;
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
          varying vec2 vPos;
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
                o = 0.5 + 0.44 * sin(t + 6.2831 * o);
                vec2 r = g + o - f;
                float d = dot(r, r);
                if (d < m1) { m2 = m1; m1 = d; }
                else if (d < m2) { m2 = d; }
              }
            }
            return smoothstep(0.24, 0.0, sqrt(m2) - sqrt(m1));
          }

          void main() {
            float r = length(vPos);
            float edge = smoothstep(11.35, 10.6, r);
            float c1 = voronoiCaustic(vPos * 0.65 + vec2(uTime * 0.08, -uTime * 0.06), uTime * 1.6);
            float c2 = voronoiCaustic(vPos * 1.05 - vec2(uTime * 0.1, uTime * 0.07), uTime * 2.1);
            float caustic = pow(c1 * 0.6 + c2 * 0.5, 1.9);
            // Concentric splash ripples radiating outward as water flow increases
            float ripWave = sin(r * 4.2 - uTime * 5.2);
            float rip = pow(max(0.0, ripWave), 6.0) * smoothstep(1.8, 4.5, r) * smoothstep(10.8, 6.2, r);

            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(max(1.0 - max(V.y, 0.0), 0.0), 2.7);
            fresnel = clamp(fresnel * 0.8 + 0.18, 0.0, 1.0);

            vec3 reflCol = mix(vec3(0.2, 0.34, 0.52), vec3(0.75, 0.88, 0.99), uDayFactor);
            if (uHasReflect > 0.5 && vReflectUv.w > 0.001) {
              vec2 ruv = vReflectUv.xy / vReflectUv.w + normalize(vPos + 0.001) * ripWave * 0.014 * (0.2 + uFlow * 0.8);
              reflCol = texture2D(uReflectMap, clamp(ruv, 0.002, 0.998)).rgb;
            }

            vec3 causticCol = mix(vec3(0.48, 0.85, 1.0), vec3(0.95, 0.99, 1.0), 0.55);
            vec3 col = reflCol * (0.65 + fresnel * 0.35) + causticCol * (caustic * (0.22 + uFlow * 0.28) + rip * uFlow * 0.26);
            float filmAlpha = (0.12 + uFlow * 0.22) * fresnel + caustic * (0.1 + uFlow * 0.14) + rip * uFlow * 0.14;
            gl_FragColor = vec4(col, clamp(filmAlpha * edge * mix(0.65, 0.95, uDayFactor), 0.0, 0.62));
          }
        `,
      })
    );
    const wetSheen = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(11.38, 64)),
      this.wetCausticMat
    );
    wetSheen.rotation.x = -Math.PI / 2;
    wetSheen.position.y = -0.04;
    this.group.add(wetSheen);
    this.reflectMeshes.push(wetSheen);

    // Inner subtle slotted drain ring around central guardrail (R = 2.05m)
    const innerDrain = new THREE.Mesh(
      this.track(new THREE.RingGeometry(1.92, 2.18, 40)),
      drainMat
    );
    innerDrain.rotation.x = -Math.PI / 2;
    innerDrain.position.y = -0.036;
    this.group.add(innerDrain);

    // 48 flush light-gray square concrete deck plates around R = 9.95m
    // (alternating 24 outer-arch nozzle plates + 24 plain utility plates)
    const plateGeo = this.track(new THREE.BoxGeometry(0.76, 0.016, 0.76));
    const nozzleBoreGeo = this.track(new THREE.CylinderGeometry(0.085, 0.095, 0.022, 12));
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#c8c6c0',
      roughness: 0.56,
      metalness: 0.08,
    });
    const plateAltMat = new THREE.MeshStandardMaterial({
      color: '#b7b5af',
      roughness: 0.6,
      metalness: 0.08,
    });
    const boreMat = new THREE.MeshStandardMaterial({
      color: '#262b30',
      roughness: 0.32,
      metalness: 0.85,
    });

    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const isNozzle = i % 2 === 0;
      const px = Math.cos(ang) * 9.95;
      const pz = Math.sin(ang) * 9.95;
      const plate = new THREE.Mesh(plateGeo, isNozzle ? plateMat : plateAltMat);
      plate.position.set(px, -0.038, pz);
      plate.rotation.y = -ang;
      this.group.add(plate);

      if (isNozzle) {
        const bore = new THREE.Mesh(nozzleBoreGeo, boreMat);
        bore.position.set(px, -0.031, pz);
        this.group.add(bore);
      }
    }

    // 12 flush square inner spray-ring nozzle plates at R = 5.4m
    const innerPlateGeo = this.track(new THREE.BoxGeometry(0.56, 0.016, 0.56));
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const px = Math.cos(ang) * 5.4;
      const pz = Math.sin(ang) * 5.4;
      const plate = new THREE.Mesh(innerPlateGeo, plateMat);
      plate.position.set(px, -0.038, pz);
      plate.rotation.y = -ang;
      this.group.add(plate);

      const bore = new THREE.Mesh(nozzleBoreGeo, boreMat);
      bore.position.set(px, -0.031, pz);
      bore.scale.setScalar(0.8);
      this.group.add(bore);
    }
  }

  private buildCentralGuardrailAndManifold(): void {
    // Iconic central circular galvanized metal vertical-picket fence (R = 1.85m, height = 1.05m)
    const railMat = new THREE.MeshStandardMaterial({
      color: '#a8b0b6',
      roughness: 0.34,
      metalness: 0.78,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#343a40',
      roughness: 0.38,
      metalness: 0.82,
    });

    const fenceR = 1.85;
    const topRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(fenceR, 0.035, 10, 48)),
      railMat
    );
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 1.02;
    this.group.add(topRing);

    const midRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(fenceR, 0.024, 8, 48)),
      railMat
    );
    midRing.rotation.x = Math.PI / 2;
    midRing.position.y = 0.22;
    this.group.add(midRing);

    const picketGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 1.06, 8));
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const picket = new THREE.Mesh(picketGeo, railMat);
      picket.position.set(Math.cos(ang) * fenceR, 0.49, Math.sin(ang) * fenceR);
      this.group.add(picket);
    }

    // Center manifold nozzles (1 giant central + 6 crown ring nozzles inside fence)
    const mainNozzle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.14, 0.22, 0.34, 16)),
      darkMetalMat
    );
    mainNozzle.position.y = 0.12;
    this.group.add(mainNozzle);

    const subNozzleGeo = this.track(new THREE.CylinderGeometry(0.075, 0.11, 0.24, 12));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const sub = new THREE.Mesh(subNozzleGeo, darkMetalMat);
      sub.position.set(Math.cos(ang) * 0.9, 0.08, Math.sin(ang) * 0.9);
      this.group.add(sub);
    }

    // Center lighting wash (subtle in day, luminous at night/dusk)
    this.washLight = new THREE.PointLight('#5cd2ff', 1.2, 32, 1.35);
    this.washLight.position.set(0, 3.8, 0);
    this.group.add(this.washLight);
  }

  private buildCurvedBrickRetainingWall(): void {
    // Tall curved reddish-brown brick retaining wall flanking back-right (step_48_shot_1.png)
    const wallBrickTex = this.track(createNeyagawaBrickTexture(8, 2));
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallBrickTex,
      color: '#a86f60',
      roughness: 0.78,
      metalness: 0.04,
    });
    const copingMat = new THREE.MeshStandardMaterial({
      color: '#c9c2b8',
      roughness: 0.65,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: '#5c6662',
      roughness: 0.42,
      metalness: 0.72,
    });

    const segs = 14;
    const radius = 21.5;
    const segLen = 2.6;
    const postGeo = this.track(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6));
    for (let i = 0; i < segs; i++) {
      const ang = -0.35 + (i / (segs - 1)) * 1.1; // right/back-right arc
      const x = Math.cos(ang) * radius;
      const z = -Math.sin(ang) * radius;

      const block = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(1.1, 3.2, segLen)),
        wallMat
      );
      block.position.set(x, 1.55, z);
      block.rotation.y = ang;
      this.group.add(block);

      const cap = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(1.26, 0.18, segLen + 0.06)),
        copingMat
      );
      cap.position.set(x, 3.24, z);
      cap.rotation.y = ang;
      this.group.add(cap);

      const topRail = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.06, 0.06, segLen)),
        railMat
      );
      topRail.position.set(x, 4.18, z);
      topRail.rotation.y = ang;
      this.group.add(topRail);

      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(x, 3.7, z);
      this.group.add(post);
    }

    // Elevated green hillside mound tucked behind retaining wall
    const grassMat = new THREE.MeshStandardMaterial({ color: '#4c7342', roughness: 0.92 });
    const mound = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(14, 16, 10)),
      grassMat
    );
    mound.scale.set(1.2, 0.34, 0.8);
    mound.position.set(22, 0.8, -16);
    this.group.add(mound);
  }

  private buildArchedPergola(): void {
    // Long curving dark-metal pergola/trellis arcade along far north perimeter (step_37_shot_5.png)
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#313a36',
      roughness: 0.45,
      metalness: 0.68,
    });

    const posts = 9;
    const R = 17.6;
    const postGeo = this.track(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 10));
    const ribGeo = this.track(new THREE.BoxGeometry(0.12, 0.18, 2.8));

    for (let i = 0; i < posts; i++) {
      const ang = Math.PI * 0.56 + (i / (posts - 1)) * (Math.PI * 0.34);
      const px = Math.cos(ang) * R;
      const pz = -Math.sin(ang) * R;

      const postOuter = new THREE.Mesh(postGeo, metalMat);
      postOuter.position.set(px, 1.88, pz);
      this.group.add(postOuter);

      const postInner = new THREE.Mesh(postGeo, metalMat);
      postInner.position.set(Math.cos(ang) * (R - 2.4), 1.88, -Math.sin(ang) * (R - 2.4));
      this.group.add(postInner);

      const rib = new THREE.Mesh(ribGeo, metalMat);
      rib.position.set(Math.cos(ang) * (R - 1.2), 3.82, -Math.sin(ang) * (R - 1.2));
      rib.rotation.y = Math.PI * 0.5 - ang;
      this.group.add(rib);

      if (i < posts - 1) {
        const nextAng = Math.PI * 0.56 + ((i + 1) / (posts - 1)) * (Math.PI * 0.34);
        const midAng = (ang + nextAng) * 0.5;
        const beam = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(2.6, 0.22, 0.18)),
          metalMat
        );
        beam.position.set(Math.cos(midAng) * (R - 1.2), 3.9, -Math.sin(midAng) * (R - 1.2));
        beam.rotation.y = Math.PI * 0.5 - midAng;
        this.group.add(beam);

        const vine = this.foliage.createVineCluster(2.6, 2.5, 500 + i * 31);
        vine.position.set(Math.cos(midAng) * (R - 1.2), 4.02, -Math.sin(midAng) * (R - 1.2));
        vine.rotation.y = Math.PI * 0.5 - midAng;
        this.group.add(vine);
      }
    }
  }

  private buildTerracedLawnSteps(): void {
    // 4 tiers of concrete-edged grass amphitheater steps on the front-right slope
    const grassMat = new THREE.MeshStandardMaterial({ color: '#5b8a4b', roughness: 0.92 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#cbc6be', roughness: 0.72 });

    const group = new THREE.Group();
    group.position.set(17.5, 0, 5.5);
    group.rotation.y = -0.58;

    for (let t = 0; t < 4; t++) {
      const y = t * 0.52 + 0.26;
      const z = t * 1.45;
      const step = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(11.5, 0.52, 1.5)),
        grassMat
      );
      step.position.set(0, y, z);
      group.add(step);

      const riser = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(11.55, 0.16, 0.18)),
        concreteMat
      );
      riser.position.set(0, y + 0.18, z - 0.72);
      group.add(riser);
    }

    // Elevated walkway railing atop the lawn terrace
    const railMat = new THREE.MeshStandardMaterial({ color: '#39463e', roughness: 0.48, metalness: 0.6 });
    const topBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(11.6, 0.08, 0.08)),
      railMat
    );
    topBar.position.set(0, 3.05, 5.2);
    group.add(topBar);
    this.group.add(group);
  }

  private buildWadingChannelAndClockTower(): void {
    // Adjacent stepped tan-brick wading water channel (水路) & iconic Twin-Pylon Clock Tower (step_37_shot_2.png)
    const chGroup = new THREE.Group();
    chGroup.position.set(-18.2, 0, -2.5);
    chGroup.rotation.y = 0.28;

    const tanBrickTex = this.track(createNeyagawaBrickTexture(4, 12));
    const tanBrickMat = new THREE.MeshStandardMaterial({
      map: tanBrickTex,
      color: '#cfa97c',
      roughness: 0.68,
    });
    const copingMat = new THREE.MeshStandardMaterial({
      color: '#d8b78c',
      roughness: 0.55,
    });
    this.channelWaterMat = this.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uDayFactor: { value: 1.0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vWorld;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uDayFactor;
          varying vec2 vUv;
          varying vec3 vWorld;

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
            vec2 p = vec2(vUv.x * 3.0, vUv.y * 16.0 - uTime * 0.72);
            float c1 = voronoiCaustic(p, uTime * 1.6);
            float c2 = voronoiCaustic(p * 1.55 + vec2(0.04, -uTime * 0.35), uTime * 2.2);
            float caustic = pow(c1 * 0.65 + c2 * 0.45, 1.6);
            vec3 V = normalize(cameraPosition - vWorld);
            float fresnel = pow(max(1.0 - max(V.y, 0.0), 0.001), 3.0);
            vec3 baseDay = mix(vec3(0.42, 0.72, 0.78), vec3(0.62, 0.85, 0.96), fresnel);
            vec3 baseNight = mix(vec3(0.04, 0.12, 0.18), vec3(0.12, 0.24, 0.34), fresnel);
            vec3 col = mix(baseNight, baseDay, uDayFactor);
            col += vec3(0.88, 0.97, 1.0) * caustic * mix(0.25, 0.68, uDayFactor);
            gl_FragColor = vec4(col, mix(0.68, 0.82, uDayFactor));
          }
        `,
      })
    );

    // Long shallow stepped wading trough (length 22m, width 3.8m)
    const bed = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(3.8, 0.16, 22.0)),
      tanBrickMat
    );
    bed.position.set(0, 0.04, -5.0);
    chGroup.add(bed);

    const waterSheet = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(3.3, 21.4, 8, 32)),
      this.channelWaterMat
    );
    waterSheet.rotation.x = -Math.PI / 2;
    waterSheet.position.set(0, 0.25, -5.0);
    chGroup.add(waterSheet);

    // Side low tan brick walls with rounded bullnose coping
    const wallGeo = this.track(new THREE.BoxGeometry(0.32, 0.48, 22.0));
    const capGeo = this.track(new THREE.CylinderGeometry(0.19, 0.19, 22.0, 10));
    capGeo.rotateX(Math.PI / 2);
    for (const sx of [-1.95, 1.95]) {
      const wall = new THREE.Mesh(wallGeo, tanBrickMat);
      wall.position.set(sx, 0.22, -5.0);
      chGroup.add(wall);

      const cap = new THREE.Mesh(capGeo, copingMat);
      cap.position.set(sx, 0.48, -5.0);
      chGroup.add(cap);
    }

    // Twin-Pylon Clock Tower rising at the north end of the wading channel
    const pylonMat = new THREE.MeshStandardMaterial({
      color: '#9aa4aa',
      roughness: 0.36,
      metalness: 0.58,
    });
    const pylonGeo = this.track(new THREE.BoxGeometry(1.1, 10.6, 0.9));

    const leftPylon = new THREE.Mesh(pylonGeo, pylonMat);
    leftPylon.position.set(-1.35, 5.1, -17.5);
    leftPylon.rotation.z = -0.11;
    chGroup.add(leftPylon);

    const rightPylon = new THREE.Mesh(pylonGeo, pylonMat);
    rightPylon.position.set(1.35, 5.1, -17.5);
    rightPylon.rotation.z = 0.11;
    chGroup.add(rightPylon);

    // Iconic round white clock face mounted near the apex between the twin pylons
    const clockRingMat = new THREE.MeshStandardMaterial({ color: '#3b4248', roughness: 0.4, metalness: 0.7 });
    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: '#f7f9fa',
      emissive: '#ffffff',
      emissiveIntensity: 0.16,
      roughness: 0.3,
    });
    const bezel = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 24)),
      clockRingMat
    );
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(0, 8.2, -17.45);
    chGroup.add(bezel);

    const face = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.82, 0.82, 0.32, 24)),
      clockFaceMat
    );
    face.rotation.x = Math.PI / 2;
    face.position.set(0, 8.2, -17.45);
    chGroup.add(face);

    // Clock hands
    const handMat = new THREE.MeshBasicMaterial({ color: '#1b2024' });
    const hourHand = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.08, 0.45, 0.04)), handMat);
    hourHand.position.set(-0.08, 8.32, -17.26);
    hourHand.rotation.z = 0.5;
    chGroup.add(hourHand);

    const minHand = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.06, 0.62, 0.04)), handMat);
    minHand.position.set(0.14, 8.4, -17.26);
    minHand.rotation.z = -0.65;
    chGroup.add(minHand);

    this.group.add(chGroup);
  }

  private buildFoodTruckAndLamps(): void {
    // White park food truck (キッチンカー) parked on far-right plaza edge (step_48_shot_1.png)
    const truck = new THREE.Group();
    truck.position.set(16.0, 0, -4.2);
    truck.rotation.y = -0.78;

    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f2f3f0', roughness: 0.42, metalness: 0.14 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#d44438', roughness: 0.5 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#262c30', roughness: 0.62 });

    const body = new THREE.Mesh(this.track(new THREE.BoxGeometry(4.4, 2.55, 2.05)), whiteMat);
    body.position.set(0, 1.72, 0);
    truck.add(body);

    const hatch = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.3, 0.1, 1.05)), whiteMat);
    hatch.position.set(-0.3, 2.52, 1.48);
    hatch.rotation.x = 0.25;
    truck.add(hatch);

    const windowOpening = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.15, 0.95, 0.12)), darkMat);
    windowOpening.position.set(-0.3, 1.98, 1.0);
    truck.add(windowOpening);

    const stripe = new THREE.Mesh(this.track(new THREE.BoxGeometry(4.44, 0.22, 2.09)), redMat);
    stripe.position.set(0, 0.95, 0);
    truck.add(stripe);

    const wheelGeo = this.track(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16));
    wheelGeo.rotateX(Math.PI / 2);
    for (const [wx, wz] of [
      [-1.35, 0.96],
      [-1.35, -0.96],
      [1.35, 0.96],
      [1.35, -0.96],
    ]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.42, wz);
      truck.add(w);
    }

    // Small red-and-white standing banner flag beside food truck
    const pole = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 6)), darkMat);
    pole.position.set(-2.65, 1.3, 1.25);
    truck.add(pole);
    const flag = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.55, 1.5, 0.04)), redMat);
    flag.position.set(-2.38, 1.85, 1.25);
    truck.add(flag);

    this.group.add(truck);

    // Classic dark-green park lamp posts ringing the outer plaza
    const poleMat = new THREE.MeshStandardMaterial({ color: '#2b4034', roughness: 0.45, metalness: 0.55 });
    this.lampGlobeMat = new THREE.MeshStandardMaterial({
      color: '#f5f6f0',
      emissive: '#ffe4a8',
      emissiveIntensity: 0.08,
      roughness: 0.28,
    });
    const lampCoords: ReadonlyArray<[number, number]> = [
      [-12.8, 7.6],
      [12.8, 7.8],
      [13.4, -10.5],
      [-11.8, -12.8],
      [2.8, -14.8],
    ];
    const lampPoleGeo = this.track(new THREE.CylinderGeometry(0.065, 0.095, 4.4, 8));
    const globeGeo = this.track(new THREE.SphereGeometry(0.24, 12, 10));
    for (const [lx, lz] of lampCoords) {
      const pole = new THREE.Mesh(lampPoleGeo, poleMat);
      pole.position.set(lx, 2.2, lz);
      this.group.add(pole);

      const globe = new THREE.Mesh(globeGeo, this.lampGlobeMat);
      globe.position.set(lx, 4.5, lz);
      this.group.add(globe);
    }
  }

  private buildParkTreesAndSkyline(): void {
    // Detailed multi-layered broadleaf park trees with alpha-cutout dappled canopies + wind sway
    const trees: ReadonlyArray<[number, number, number, number]> = [
      [-23, -15, 7.5, 4.2],
      [-19, -22, 8.2, 4.6],
      [-10, -23, 8.0, 4.8],
      [-1, -24, 7.8, 4.5],
      [8, -23, 8.6, 5.0],
      [16, -21, 9.2, 4.8],
      [23, -14, 9.5, 4.9],
      [26, -5, 8.4, 4.3],
      [25, 4, 7.6, 3.8],
      [-25, -4, 7.8, 4.2],
      [-23, 6, 7.2, 3.8],
      [-13, -29, 9.8, 5.4],
      [4, -30, 10.2, 5.6],
      [19, -28, 10.5, 5.5],
    ];
    trees.forEach(([tx, tz, h, rad], idx) => {
      this.group.add(this.foliage.createBroadleafTree(tx, tz, h, rad, 1000 + idx * 73));
    });

    // Two prominent tiered conifers on the far north-center horizon (step_37_shot_5.png)
    for (const [px, pz, s] of [
      [11.5, -26.5, 1.0],
      [15.2, -28.0, 0.86],
    ]) {
      this.group.add(this.foliage.createConiferTree(px, pz, 13.5 * s, 3.0 * s));
    }

    // Distant red-and-white lattice transmission tower peeking above the north trees
    const towerRed = new THREE.MeshBasicMaterial({ color: '#cf4c42' });
    const towerWhite = new THREE.MeshBasicMaterial({ color: '#ebeef0' });
    const towerBaseX = -5.5;
    const towerBaseZ = -46;
    for (let s = 0; s < 7; s++) {
      const w = Math.max(0.65, 2.2 - s * 0.26);
      const seg = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(w, 4.2, w)),
        s % 2 === 0 ? towerRed : towerWhite
      );
      seg.position.set(towerBaseX, 2.1 + s * 4.2, towerBaseZ);
      this.group.add(seg);
    }
  }

  setOptics(reflectTex: THREE.Texture, reflectMatrix: THREE.Matrix4): void {
    this.wetCausticMat.uniforms.uReflectMap.value = reflectTex;
    this.wetCausticMat.uniforms.uReflectMatrix.value = reflectMatrix;
    this.wetCausticMat.uniforms.uHasReflect.value = 1.0;
  }

  getReflectHiddenObjects(): THREE.Object3D[] {
    return this.reflectMeshes;
  }

  applyDayFactor(df: number): void {
    this.dayFactor = df;
    this.splashPadMat.color.set(df > 0.5 ? '#b8766a' : '#6c4842');
    this.splashPadMat.roughness = THREE.MathUtils.lerp(0.12, 0.17, df);
    this.plazaMat.color.set(df > 0.5 ? '#d4ccc2' : '#74706b');
    this.channelWaterMat.uniforms.uDayFactor.value = df;
    this.wetCausticMat.uniforms.uDayFactor.value = df;
    this.grassField.setDayFactor(df);
    this.lampGlobeMat.emissiveIntensity = THREE.MathUtils.lerp(1.4, 0.06, df);
    this.washLight.intensity = (1 - df) * 1.4;
  }

  update(
    dt: number,
    time: number,
    energy: AudioEnergy,
    palette: PaletteSpec,
    totalFlow: number,
    activeJets: ReadonlyArray<ActiveJetPoint> = []
  ): void {
    const nightAmt = 1 - this.dayFactor;
    this.washLight.color.set(palette.accent);
    this.washLight.intensity =
      (0.75 + totalFlow * 2.2 + energy.bass * 0.8) * (0.08 + nightAmt * 0.92);
    this.channelWaterMat.uniforms.uTime.value = time;
    this.wetCausticMat.uniforms.uTime.value = time;
    this.wetCausticMat.uniforms.uFlow.value = totalFlow;
    this.foliage.update(time);
    this.grassField.update(time);
    this.crowd.update(dt, time, activeJets, totalFlow);
  }

  getCrowdStats(): NeyagawaCrowdStats {
    return this.crowd.getStats();
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.foliage.dispose();
    this.grassField.dispose();
    this.crowd.dispose();
  }
}
