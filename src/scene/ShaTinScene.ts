import * as THREE from 'three';
import { AudioEnergy, PaletteSpec } from '../types/fountain';
import { createGranitePlazaTexture, createHkTowerFacadeTexture } from './textures';

/**
 * 3D environment for Sha Tin New Town Plaza — 7/F NTP Sky Garden Christmas Fountain.
 * Modeled from reference footage:
 *   - Night Christmas show: https://www.youtube.com/watch?v=Y2dOh1hac-A
 *   - Daytime non-music hours: https://www.youtube.com/watch?v=eL1Zm_wVnSs
 */
export class ShaTinScene {
  readonly group = new THREE.Group();

  private ledOutlineMats: THREE.MeshStandardMaterial[] = [];
  private bulbMat!: THREE.MeshStandardMaterial;
  private fairyLightMat!: THREE.MeshBasicMaterial;
  private mallGlassMat!: THREE.MeshPhysicalMaterial;
  private mallInteriorMat!: THREE.MeshBasicMaterial;
  private plazaSplashMat!: THREE.MeshStandardMaterial;
  private promenadeMat!: THREE.MeshStandardMaterial;
  private metalFrameMat!: THREE.MeshStandardMaterial;
  private treeOrnamentMat!: THREE.MeshStandardMaterial;
  private treeStarMat!: THREE.MeshStandardMaterial;
  private towerMats: { mat: THREE.MeshStandardMaterial; dayMap: THREE.Texture; nightMap: THREE.Texture }[] = [];
  private accentWashLight!: THREE.PointLight;
  private gantryGlowLight!: THREE.PointLight;
  private disposables: { dispose: () => void }[] = [];

  private dayFactor = 0;

  constructor() {
    this.group.visible = false;

    this.metalFrameMat = new THREE.MeshStandardMaterial({
      color: '#c9b089',
      roughness: 0.34,
      metalness: 0.68,
    });

    this.buildSkyGardenDeckAndBenches();
    this.buildMallGlassBarrelVault();
    this.buildVictorianConservatory();
    this.buildOverheadTrussGantry();
    this.buildChristmasDecorAndLandscaping();
    this.buildShaTinHighRises();
    this.buildAccentLights();

    this.applyDayFactor(0);
  }

  private trackLedMat(color = '#f0d8a8', emissive = '#ffd480'): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.42,
    });
    this.ledOutlineMats.push(m);
    return m;
  }

  private buildSkyGardenDeckAndBenches(): void {
    // 1. Main wet "Sky Mirror" dry-deck splash plaza (32m × 13m, centered at (0, -0.15, -0.5), top y = -0.09 below wave troughs)
    const splashTex = createGranitePlazaTexture(8, 3.2);
    this.disposables.push(splashTex);
    this.plazaSplashMat = new THREE.MeshStandardMaterial({
      map: splashTex,
      color: '#c8cfd8',
      roughness: 0.14,
      metalness: 0.22,
    });
    const splashDeck = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.12, 13.0), this.plazaSplashMat);
    splashDeck.position.set(0, -0.15, -0.5);
    this.group.add(splashDeck);

    // Recessed stainless linear drain grates across the splash plaza
    const drainMat = new THREE.MeshStandardMaterial({
      color: '#5a636e',
      roughness: 0.35,
      metalness: 0.85,
    });
    for (const dz of [-4.6, -1.8, 1.0, 3.6]) {
      const grate = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.015, 0.16), drainMat);
      grate.position.set(0, -0.082, dz);
      this.group.add(grate);
    }

    // Subtle dark recessed curb framing the splash mirror perimeter
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#464d56',
      roughness: 0.42,
      metalness: 0.35,
    });
    const curbFront = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.04, 0.22), curbMat);
    curbFront.position.set(0, -0.02, 6.08);
    this.group.add(curbFront);
    const curbBack = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.04, 0.22), curbMat);
    curbBack.position.set(0, -0.02, -7.08);
    this.group.add(curbBack);
    for (const cx of [-16.1, 16.1]) {
      const curbSide = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 13.4), curbMat);
      curbSide.position.set(cx, -0.02, -0.5);
      this.group.add(curbSide);
    }

    // 2. Surrounding dry rooftop granite promenade lowered well beneath splash wave troughs (top y = -0.14)
    const promTex = createGranitePlazaTexture(14, 10);
    this.disposables.push(promTex);
    this.promenadeMat = new THREE.MeshStandardMaterial({
      map: promTex,
      color: '#aeb5be',
      roughness: 0.46,
      metalness: 0.08,
    });
    const promDeck = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 40), this.promenadeMat);
    promDeck.position.set(0, -0.34, 1.5);
    this.group.add(promDeck);

    // Raised dry walkways flanking the wet splash zone so deck looks crisp & recessed
    const leftWalk = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.16, 13.6), this.promenadeMat);
    leftWalk.position.set(-22.9, -0.07, -0.5);
    this.group.add(leftWalk);
    const rightWalk = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.16, 13.6), this.promenadeMat);
    rightWalk.position.set(22.9, -0.07, -0.5);
    this.group.add(rightWalk);

    // 2b. Three iconic warm-amber LED-lit foreground granite steps (seen in every frame of RzxyaZ2vcBA)
    const stepLedMat = this.trackLedMat('#ffe09c', '#ffc860');
    const stepConfigs: ReadonlyArray<[number, number, number]> = [
      [6.15, -0.07, 0.72],
      [6.85, -0.21, 0.72],
      [7.55, -0.35, 0.72],
    ];
    for (const [sz, sy, sd] of stepConfigs) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(33.2, 0.14, sd), this.promenadeMat);
      tread.position.set(0, sy, sz);
      this.group.add(tread);
      // Recessed warm-amber under-tread LED strip
      const led = new THREE.Mesh(new THREE.BoxGeometry(32.8, 0.035, 0.06), stepLedMat);
      led.position.set(0, sy - 0.045, sz + sd * 0.5 + 0.01);
      this.group.add(led);
    }
    const lowerTerrace = new THREE.Mesh(new THREE.BoxGeometry(58, 0.2, 16), this.promenadeMat);
    lowerTerrace.position.set(0, -0.52, 15.6);
    this.group.add(lowerTerrace);

    // 3. Glass balustrade railings along left/right & far edges of 7/F Sky Garden
    const glassRailMat = new THREE.MeshPhysicalMaterial({
      color: '#b4d8e8',
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      metalness: 0.1,
    });
    const railCapMat = new THREE.MeshStandardMaterial({
      color: '#8e98a4',
      roughness: 0.3,
      metalness: 0.85,
    });
    for (const rx of [-22.5, 22.5]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 26), glassRailMat);
      panel.position.set(rx, 0.56, 2.5);
      this.group.add(panel);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 26), railCapMat);
      cap.position.set(rx, 1.16, 2.5);
      this.group.add(cap);
    }
    const leftEdgeRail = new THREE.Mesh(new THREE.BoxGeometry(10, 1.15, 0.08), glassRailMat);
    leftEdgeRail.position.set(-18.5, 0.56, -7.2);
    this.group.add(leftEdgeRail);
    const leftEdgeCap = new THREE.Mesh(new THREE.BoxGeometry(10, 0.08, 0.12), railCapMat);
    leftEdgeCap.position.set(-18.5, 1.16, -7.2);
    this.group.add(leftEdgeCap);

    // 4. Four slatted wood-and-steel rooftop park benches in foreground (seen in Y2dOh1hac-A)
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.62 });
    const benchSteelMat = new THREE.MeshStandardMaterial({
      color: '#343b45',
      roughness: 0.4,
      metalness: 0.8,
    });
    for (const bx of [-7.5, -2.5, 2.5, 7.5]) {
      const bench = new THREE.Group();
      bench.position.set(bx, -0.42, 9.2);
      // 4 slatted seat planks
      for (let s = 0; s < 4; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.13), benchWoodMat);
        slat.position.set(0, 0.46, -0.22 + s * 0.15);
        bench.add(slat);
      }
      // Subtle angled backrest
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.06), benchWoodMat);
      back.position.set(0, 0.72, 0.28);
      back.rotation.x = -0.22;
      bench.add(back);
      // Steel legs
      for (const lx of [-1.05, 1.05]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.58), benchSteelMat);
        leg.position.set(lx, 0.23, 0.02);
        bench.add(leg);
      }
      this.group.add(bench);
    }
  }

  private buildMallGlassBarrelVault(): void {
    // Curved blue-green curtain-wall barrel vault of New Town Plaza Phase 1 (z = -7.8 curving back to -18, rising to y = 21m)
    const vaultWidth = 52;
    const vaultRadius = 19.2;
    const arcGeo = new THREE.CylinderGeometry(
      vaultRadius,
      vaultRadius,
      vaultWidth,
      28,
      6,
      true,
      0,
      Math.PI * 0.48
    );
    // Orient cylinder along X axis so curved arch rises from z = -7.8 up & back toward z = -22
    arcGeo.rotateZ(Math.PI / 2);

    this.mallGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#4f7e8e',
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    const vaultMesh = new THREE.Mesh(arcGeo, this.mallGlassMat);
    vaultMesh.position.set(0, 2.2, -26.8);
    vaultMesh.rotation.x = 0.02;
    this.group.add(vaultMesh);

    // Subtle dark backing slab so mall feels enclosed at night
    const backWallMat = new THREE.MeshStandardMaterial({
      color: '#1b2630',
      roughness: 0.8,
      metalness: 0.15,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(52, 19, 1.2), backWallMat);
    backWall.position.set(0, 9.5, -19.2);
    this.group.add(backWall);

    // Warm interior mall floor/ceiling light strips visible behind the glass at night
    this.mallInteriorMat = new THREE.MeshBasicMaterial({
      color: '#ffe0a8',
      transparent: true,
      opacity: 0.28,
    });
    for (const ly of [3.2, 7.6, 12.0, 16.0]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(44, 0.32, 0.3), this.mallInteriorMat);
      strip.position.set(0, ly, -12.8 - (ly - 3.2) * 0.28);
      this.group.add(strip);
    }

    // Dark charcoal structural steel arch ribs & horizontal transoms across the vault
    const mullionMat = new THREE.MeshStandardMaterial({
      color: '#1f262e',
      roughness: 0.48,
      metalness: 0.72,
    });
    const numRibs = 15;
    for (let i = 0; i < numRibs; i++) {
      const x = THREE.MathUtils.lerp(-vaultWidth * 0.48, vaultWidth * 0.48, i / (numRibs - 1));
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const a = (s / 12) * Math.PI * 0.48;
        pts.push(
          new THREE.Vector3(
            x,
            2.2 + Math.cos(a) * (vaultRadius + 0.08),
            -26.8 + Math.sin(a) * (vaultRadius + 0.08)
          )
        );
      }
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.14, 6, false),
        mullionMat
      );
      this.group.add(rib);
    }
    // Lower vertical glass curtain base (y = 0..2.8 at z = -7.6)
    const lowerGlass = new THREE.Mesh(new THREE.BoxGeometry(vaultWidth, 2.8, 0.25), this.mallGlassMat);
    lowerGlass.position.set(0, 1.4, -7.6);
    this.group.add(lowerGlass);

    // Horizontal steel transoms
    for (let s = 0; s <= 6; s++) {
      const a = (s / 6) * Math.PI * 0.48;
      const ty = 2.2 + Math.cos(a) * (vaultRadius + 0.12);
      const tz = -26.8 + Math.sin(a) * (vaultRadius + 0.12);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(vaultWidth, 0.18, 0.18), mullionMat);
      bar.position.set(0, ty, tz);
      this.group.add(bar);
    }
  }

  private buildVictorianConservatory(): void {
    const facadeZ = -6.0;
    const ledMat = this.trackLedMat('#f5dfa8', '#ffd888');
    const softLedMat = this.trackLedMat('#e6c993', '#ffc86e');
    const consGroup = new THREE.Group();
    consGroup.position.set(0, 0, facadeZ);

    // 11 Arched lancet bays spanning x = -14.5..+14.5 (y = 0..5.2)
    const numBays = 11;
    const totalW = 28.6;
    const bayW = totalW / numBays;
    const bayH = 5.2;

    // Continuous top & wainscot horizontal rails
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.5, 0.22, 0.28), ledMat);
    railTop.position.set(0, bayH, 0);
    consGroup.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.3, 0.14, 0.22), softLedMat);
    railMid.position.set(0, 1.45, 0);
    consGroup.add(railMid);
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.5, 0.16, 0.26), this.metalFrameMat);
    railBase.position.set(0, 0.08, 0);
    consGroup.add(railBase);

    for (let i = 0; i <= numBays; i++) {
      const px = -totalW / 2 + i * bayW;
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, bayH, 0.26), ledMat);
      pilaster.position.set(px, bayH / 2, 0);
      consGroup.add(pilaster);
    }

    for (let b = 0; b < numBays; b++) {
      const cx = -totalW / 2 + (b + 0.5) * bayW;
      const isCenter = b === 5;
      const archR = bayW * 0.41;
      const archSpringY = isCenter ? 3.9 : 3.25;

      // Semicircular arch frame + glowing LED outline
      const archGeo = new THREE.TorusGeometry(archR, 0.075, 8, 22, Math.PI);
      const arch = new THREE.Mesh(archGeo, ledMat);
      arch.position.set(cx, archSpringY, 0.04);
      consGroup.add(arch);

      // Vertical inner arch jambs
      for (const sx of [-1, 1]) {
        const jamb = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, archSpringY - 1.45, 0.1),
          softLedMat
        );
        jamb.position.set(cx + sx * archR, (archSpringY + 1.45) / 2, 0.04);
        consGroup.add(jamb);
      }

      // Inner radiating arch ribs / mullions
      for (const mx of [-0.36, 0, 0.36]) {
        const mul = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, archSpringY - 1.5, 0.06),
          this.metalFrameMat
        );
        mul.position.set(cx + mx * bayW * 0.65, (archSpringY + 1.5) / 2, 0.02);
        consGroup.add(mul);
      }

      // Signature four-pointed star / diamond tracery inside alternate wide bays
      if (b % 2 === 1) {
        const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), ledMat);
        diamond.scale.set(0.85, 1.35, 0.18);
        diamond.position.set(cx, archSpringY + 0.08, 0.06);
        consGroup.add(diamond);

        const lowerDia = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), softLedMat);
        lowerDia.scale.set(0.8, 1.25, 0.16);
        lowerDia.position.set(cx, 2.45, 0.06);
        consGroup.add(lowerDia);
      } else {
        // Wainscot rectangular panel accent
        const panel = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.68, 0.9, 0.08), softLedMat);
        panel.position.set(cx, 0.72, 0.05);
        consGroup.add(panel);
      }

      // Decorative marquee knob lights along upper arch ring
      if (b % 2 === 0) {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), ledMat);
        fin.position.set(cx, bayH + 0.18, 0.06);
        consGroup.add(fin);
      }
    }

    // Two stepped curved glasshouse roof wings flanking the central cupola
    const buildRoofWing = (xStart: number, xEnd: number, baseY: number, height: number, depth: number) => {
      const w = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;
      // Front eaves rail
      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.16), ledMat);
      frontRail.position.set(cx, baseY + height, -depth * 0.48);
      consGroup.add(frontRail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.12), softLedMat);
      midRail.position.set(cx, baseY + height * 0.55, -depth * 0.25);
      consGroup.add(midRail);

      const ribs = Math.max(4, Math.round(w / 1.8));
      for (let i = 0; i <= ribs; i++) {
        const rx = THREE.MathUtils.lerp(xStart, xEnd, i / ribs);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(rx, baseY, 0),
          new THREE.Vector3(rx, baseY + height * 0.98, -depth * 0.18),
          new THREE.Vector3(rx, baseY + height, -depth * 0.65)
        );
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.055, 6, false), ledMat);
        consGroup.add(tube);
      }
    };

    // Lower wing (y = 5.2..8.1) & Upper stepped wing (y = 8.1..10.2)
    buildRoofWing(-14.3, -2.5, 5.2, 2.5, 1.8);
    buildRoofWing(2.5, 14.3, 5.2, 2.5, 1.8);
    buildRoofWing(-11.2, -2.4, 7.6, 2.1, 1.6);
    buildRoofWing(2.4, 11.2, 7.6, 2.1, 1.6);

    // Central Victorian Conservatory Cupola / Dome (x = 0, rising to y = 14.4)
    const cupola = new THREE.Group();
    cupola.position.set(0, 5.2, -0.1);

    // Grand pedimented drum base
    for (const sx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.9, 0.26), ledMat);
      col.position.set(sx, 2.45, 0.1);
      cupola.add(col);
    }
    const cupolaCornice = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 2.6), ledMat);
    cupolaCornice.position.set(0, 4.9, -0.8);
    cupola.add(cupolaCornice);

    // Central triangular gable pediment
    const gableLeft = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.22), ledMat);
    gableLeft.position.set(-1.18, 3.8, 0.22);
    gableLeft.rotation.z = 0.66;
    cupola.add(gableLeft);
    const gableRight = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.22), ledMat);
    gableRight.position.set(1.18, 3.8, 0.22);
    gableRight.rotation.z = -0.66;
    cupola.add(gableRight);

    // Ribbed semicircular dome (r = 2.45) rising from y = 4.9 to y = 8.4 (+5.2 = 13.6m)
    const domeR = 2.45;
    for (let k = 0; k < 8; k++) {
      const yaw = (k / 8) * Math.PI;
      const arcPts: THREE.Vector3[] = [];
      for (let s = 0; s <= 16; s++) {
        const phi = (s / 16) * Math.PI;
        arcPts.push(
          new THREE.Vector3(
            Math.cos(phi) * domeR * Math.cos(yaw),
            4.9 + Math.sin(phi) * 3.55,
            -0.8 + Math.cos(phi) * domeR * Math.sin(yaw)
          )
        );
      }
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 20, 0.065, 6, false),
        ledMat
      );
      cupola.add(rib);
    }
    // Horizontal dome rings
    for (const ry of [5.95, 7.1]) {
      const frac = (ry - 4.9) / 3.55;
      const rr = Math.sqrt(Math.max(0.05, 1 - frac * frac)) * domeR;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.05, 8, 28), softLedMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, ry, -0.8);
      cupola.add(ring);
    }
    // Golden cupola finial spire reaching y = 14.4
    const finialBase = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), ledMat);
    finialBase.position.set(0, 8.6, -0.8);
    cupola.add(finialBase);
    const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 8), ledMat);
    finialSpire.position.set(0, 9.1, -0.8);
    cupola.add(finialSpire);

    consGroup.add(cupola);
    this.group.add(consGroup);
  }

  private buildOverheadTrussGantry(): void {
    // Truss spans diagonally from conservatory right-center (3.5, 6.2, -5.8) out to pillar at (13.8, 0, 3.8)
    const pStart = new THREE.Vector3(3.5, 6.2, -5.8);
    const pEnd = new THREE.Vector3(13.8, 6.2, 3.8);
    const spanVec = pEnd.clone().sub(pStart);
    const spanLen = spanVec.length();
    const mid = pStart.clone().add(pEnd).multiplyScalar(0.5);
    const yaw = Math.atan2(spanVec.x, spanVec.z);

    // 1. Stately Champagne-Gold Architectural Portal Pillar at (13.8, 0, 3.8)
    const pillar = new THREE.Group();
    pillar.position.set(pEnd.x, 0, pEnd.z);
    const pLedMat = this.trackLedMat('#efe0bc', '#ffd884');
    const colBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 6.9, 1.15), this.metalFrameMat);
    colBody.position.y = 3.45;
    pillar.add(colBody);
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), this.metalFrameMat);
    colBase.position.y = 0.275;
    pillar.add(colBase);
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.4, 1.55), pLedMat);
    colCap.position.y = 6.9;
    pillar.add(colCap);
    for (const sx of [-0.59, 0.59]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 6.4, 0.08), pLedMat);
      strip.position.set(sx, 3.45, 0.59);
      pillar.add(strip);
      const stripBack = strip.clone();
      stripBack.position.z = -0.59;
      pillar.add(stripBack);
    }
    this.group.add(pillar);

    // 2. Triangular / Box steel overhead truss beam
    const truss = new THREE.Group();
    truss.position.copy(mid);
    truss.rotation.y = yaw;

    const beamW = 0.62;
    const beamH = 0.82;
    for (const sx of [-beamW / 2, beamW / 2]) {
      for (const sy of [-beamH / 2, beamH / 2]) {
        const chord = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, spanLen), this.metalFrameMat);
        chord.position.set(sx, sy, 0);
        truss.add(chord);
      }
    }
    // Diagonal truss struts along both sides
    const segs = 12;
    const segLen = spanLen / segs;
    for (let i = 0; i < segs; i++) {
      const z0 = -spanLen / 2 + i * segLen;
      const diagLen = Math.hypot(segLen, beamH);
      const angle = Math.atan2(beamH, segLen);
      for (const sx of [-beamW / 2, beamW / 2]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, diagLen), this.metalFrameMat);
        strut.position.set(sx, 0, z0 + segLen / 2);
        strut.rotation.x = i % 2 === 0 ? angle : -angle;
        truss.add(strut);
      }
    }

    // Glowing Edison marquee bulbs along both bottom chords of the truss
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff4d6',
      emissive: '#ffd580',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const bulbsPerSide = 22;
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, this.bulbMat, bulbsPerSide * 2);
    const dummy = new THREE.Object3D();
    let bi = 0;
    for (const sx of [-beamW / 2, beamW / 2]) {
      for (let i = 0; i < bulbsPerSide; i++) {
        const z = THREE.MathUtils.lerp(-spanLen * 0.48, spanLen * 0.48, i / (bulbsPerSide - 1));
        dummy.position.set(sx, -beamH / 2 - 0.08, z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bulbMesh.setMatrixAt(bi++, dummy.matrix);
      }
    }
    bulbMesh.instanceMatrix.needsUpdate = true;
    truss.add(bulbMesh);
    this.group.add(truss);

    // 3. Cascading warm-white fairy light canopy draping from conservatory dome down to the truss gantry
    this.fairyLightMat = new THREE.MeshBasicMaterial({
      color: '#ffe9b8',
      transparent: true,
      opacity: 0.92,
    });
    const fairyPoints: THREE.Vector3[] = [];
    // Diagonal canopy from dome (0, 13.0, -6.5) down to gantry span
    const strands = 9;
    for (let s = 0; s < strands; s++) {
      const f = s / (strands - 1);
      const anchorEnd = pStart.clone().lerp(pEnd, f);
      const anchorStart = new THREE.Vector3(0.4 + f * 1.4, 13.0 - f * 1.1, -6.6);
      const dots = 12;
      for (let d = 1; d < dots; d++) {
        const t = d / dots;
        const p = anchorStart.clone().lerp(anchorEnd, t);
        p.y -= Math.sin(t * Math.PI) * 0.75; // natural gentle sag
        fairyPoints.push(p);
      }
    }
    // Hanging sparkle curtain beneath the truss
    for (let s = 0; s < 16; s++) {
      const f = s / 15;
      const top = pStart.clone().lerp(pEnd, f);
      const dropLen = 0.55 + ((s * 37) % 10) * 0.09;
      for (let d = 0; d < 4; d++) {
        fairyPoints.push(new THREE.Vector3(top.x, top.y - 0.55 - (d / 3) * dropLen, top.z));
      }
    }
    const fGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const fairyMesh = new THREE.InstancedMesh(fGeo, this.fairyLightMat, fairyPoints.length);
    for (let i = 0; i < fairyPoints.length; i++) {
      dummy.position.copy(fairyPoints[i]);
      dummy.scale.setScalar(0.85 + ((i * 19) % 5) * 0.12);
      dummy.updateMatrix();
      fairyMesh.setMatrixAt(i, dummy.matrix);
    }
    fairyMesh.instanceMatrix.needsUpdate = true;
    this.group.add(fairyMesh);
  }

  private buildChristmasDecorAndLandscaping(): void {
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#1f4d32', roughness: 0.78 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#19452c', roughness: 0.82 });
    const urnMat = new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.45 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3a2c', roughness: 0.88 });

    this.treeOrnamentMat = new THREE.MeshStandardMaterial({
      color: '#ffd166',
      emissive: '#ffb845',
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.7,
    });
    this.treeStarMat = new THREE.MeshStandardMaterial({
      color: '#fff1b8',
      emissive: '#ffd25a',
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.5,
    });

    // 1. Decorated Christmas trees in classical white urn planters
    const treePositions: ReadonlyArray<[number, number, number]> = [
      [-15.4, 0, -4.6],
      [15.4, 0, -4.6],
      [-17.8, 0, 1.4],
    ];
    for (const [tx, ty, tz] of treePositions) {
      const tree = new THREE.Group();
      tree.position.set(tx, ty, tz);
      // Classical white urn
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.36, 0.95, 12), urnMat);
      urn.position.y = 0.475;
      tree.add(urn);
      // Layered pine cones
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.05 - tier * 0.22, 1.35 - tier * 0.14, 12),
          pineMat
        );
        cone.position.y = 1.45 + tier * 0.78;
        tree.add(cone);
      }
      // Golden top star
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.treeStarMat);
      star.position.y = 3.62;
      tree.add(star);
      // Warm ornament lights
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2 + tierOffset(k);
        const h = 1.2 + (k % 5) * 0.42;
        const r = THREE.MathUtils.lerp(0.88, 0.28, (h - 1.2) / 2.0);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), this.treeOrnamentMat);
        orb.position.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
        tree.add(orb);
      }
      this.group.add(tree);
    }

    // 2. Giant metallic mirror Christmas baubles / ornaments (left Sky Garden terrace, seen in eL1Zm_wVnSs)
    const goldMirrorMat = new THREE.MeshStandardMaterial({
      color: '#d8b468',
      roughness: 0.12,
      metalness: 0.95,
    });
    const champagneMat = new THREE.MeshStandardMaterial({
      color: '#e6d4b2',
      roughness: 0.14,
      metalness: 0.92,
    });
    const silverMirrorMat = new THREE.MeshStandardMaterial({
      color: '#d2dae2',
      roughness: 0.1,
      metalness: 0.96,
    });
    const baubles: ReadonlyArray<[number, number, number, THREE.Material]> = [
      [-16.2, 0.65, -2.5, goldMirrorMat],
      [-14.9, 0.48, -1.6, silverMirrorMat],
      [-17.1, 0.44, -1.2, champagneMat],
      [-15.6, 0.36, -3.5, champagneMat],
    ];
    for (const [bx, r, bz, mat] of baubles) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), mat);
      s.position.set(bx, r - 0.02, bz);
      this.group.add(s);
    }

    // 3. Rooftop planter trees & shrubs flanking left and far-right edges
    const planterMat = new THREE.MeshStandardMaterial({ color: '#697078', roughness: 0.72 });
    const leftPlanter = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 11.5), planterMat);
    leftPlanter.position.set(-19.5, 0.25, -1.5);
    this.group.add(leftPlanter);

    for (const [px, pz, scale] of [
      [-19.2, -5.2, 1.35],
      [-19.8, -1.4, 1.15],
      [-19.0, 2.2, 1.0],
      [18.8, -2.2, 1.2],
      [19.6, 2.4, 1.05],
    ]) {
      const t = new THREE.Group();
      t.position.set(px, 0.5, pz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 2.2 * scale, 8), trunkMat);
      trunk.position.y = 1.1 * scale;
      t.add(trunk);
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * scale, 1), foliageMat);
      crown1.position.set(0, 2.6 * scale, 0);
      crown1.scale.set(1.1, 0.85, 1.1);
      t.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 * scale, 1), foliageMat);
      crown2.position.set(0.45 * scale, 3.1 * scale, -0.3 * scale);
      t.add(crown2);
      this.group.add(t);
    }
  }

  private buildShaTinHighRises(): void {
    // Sha Tin residential towers rising behind 7/F Sky Garden (seen in eL1Zm_wVnSs)
    const specs: ReadonlyArray<{
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      base: string;
      trim: string;
    }> = [
      { x: -27, z: -26, w: 12, d: 10, h: 46, base: '#baa48a', trim: '#8a7660' },
      { x: -38, z: -34, w: 11, d: 9, h: 52, base: '#d2cec6', trim: '#a09a92' },
      { x: 30, z: -28, w: 13, d: 10, h: 48, base: '#b0aba2', trim: '#7e7972' },
      { x: 18, z: -38, w: 14, d: 9, h: 42, base: '#c4b29c', trim: '#92806c' },
    ];

    for (const sp of specs) {
      const dayMap = createHkTowerFacadeTexture(sp.base, sp.trim, 0);
      const nightMap = createHkTowerFacadeTexture(sp.base, sp.trim, 0.24);
      this.disposables.push(dayMap, nightMap);

      const mat = new THREE.MeshStandardMaterial({
        map: nightMap,
        emissiveMap: nightMap,
        emissive: new THREE.Color('#ffdca4'),
        emissiveIntensity: 0.42,
        roughness: 0.78,
        metalness: 0.08,
      });
      this.towerMats.push({ mat, dayMap, nightMap });

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, sp.d), mat);
      mesh.position.set(sp.x, sp.h / 2 - 4, sp.z);
      this.group.add(mesh);

      // Rooftop mechanical penthouse
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(sp.w * 0.58, 2.2, sp.d * 0.55),
        new THREE.MeshStandardMaterial({ color: '#6b6760', roughness: 0.85 })
      );
      cap.position.set(sp.x, sp.h - 2.9, sp.z);
      this.group.add(cap);
    }
  }

  private buildAccentLights(): void {
    this.accentWashLight = new THREE.PointLight('#ffdca0', 2.4, 34, 1.4);
    this.accentWashLight.position.set(0, 7.5, -2.5);
    this.group.add(this.accentWashLight);

    this.gantryGlowLight = new THREE.PointLight('#ffd480', 1.5, 22, 1.5);
    this.gantryGlowLight.position.set(8.5, 5.4, -0.8);
    this.group.add(this.gantryGlowLight);
  }

  applyDayFactor(df: number): void {
    this.dayFactor = df;
    const ledIntensity = THREE.MathUtils.lerp(0.85, 0.14, df);
    for (const m of this.ledOutlineMats) {
      m.emissiveIntensity = ledIntensity;
      m.metalness = THREE.MathUtils.lerp(0.35, 0.78, df);
    }

    this.bulbMat.emissiveIntensity = THREE.MathUtils.lerp(1.45, 0.22, df);
    this.fairyLightMat.opacity = THREE.MathUtils.lerp(0.92, 0.22, df);
    this.mallInteriorMat.opacity = THREE.MathUtils.lerp(0.32, 0.04, df);

    // Glass barrel vault shifts from dark reflective evening teal to bright sky-reflecting daytime blue-green
    this.mallGlassMat.color.lerpColors(
      new THREE.Color('#274350'),
      new THREE.Color('#6ca0b2'),
      df
    );
    this.mallGlassMat.opacity = THREE.MathUtils.lerp(0.88, 0.76, df);

    // Wet mirror granite deck looks sleek & glossy in both night and overcast daylight
    this.plazaSplashMat.color.lerpColors(
      new THREE.Color('#5a626e'),
      new THREE.Color('#cdd3dc'),
      df
    );
    this.plazaSplashMat.roughness = THREE.MathUtils.lerp(0.08, 0.18, df);
    this.promenadeMat.color.lerpColors(
      new THREE.Color('#68707c'),
      new THREE.Color('#b8c0ca'),
      df
    );

    this.treeOrnamentMat.emissiveIntensity = THREE.MathUtils.lerp(1.45, 0.15, df);
    this.treeStarMat.emissiveIntensity = THREE.MathUtils.lerp(2.1, 0.25, df);

    this.accentWashLight.intensity = THREE.MathUtils.lerp(2.5, 0.4, df);
    this.gantryGlowLight.intensity = THREE.MathUtils.lerp(1.6, 0.25, df);

    for (const tw of this.towerMats) {
      const targetMap = df > 0.55 ? tw.dayMap : tw.nightMap;
      if (tw.mat.map !== targetMap) {
        tw.mat.map = targetMap;
        tw.mat.emissiveMap = targetMap;
        tw.mat.needsUpdate = true;
      }
      tw.mat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 0.0, df);
    }
  }

  update(_dt: number, time: number, energy: AudioEnergy, palette: PaletteSpec, totalFlow: number): void {
    // Gentle twinkling on Edison bulbs & fairy light canopy at night
    const nightVis = Math.max(0.15, 1 - this.dayFactor * 0.85);
    const shimmer = 0.92 + 0.08 * Math.sin(time * 3.1) + energy.mid * 0.12;
    this.bulbMat.emissiveIntensity = (1.35 * shimmer + totalFlow * 0.25) * nightVis;
    this.fairyLightMat.opacity = Math.min(1, (0.86 + 0.1 * Math.sin(time * 2.4)) * nightVis);

    // Subtle colored fountain light bounce onto the champagne-gold conservatory arches
    if (totalFlow > 0.04 && this.dayFactor < 0.7) {
      this.accentWashLight.color
        .set('#ffd896')
        .lerp(new THREE.Color(palette.colors[0]), Math.min(0.48, totalFlow * 0.55));
      this.accentWashLight.intensity = (2.2 + totalFlow * 1.4 + energy.bass * 0.9) * nightVis;
    } else {
      this.accentWashLight.color.set('#ffd896');
      this.accentWashLight.intensity = THREE.MathUtils.lerp(2.5, 0.4, this.dayFactor);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

function tierOffset(k: number): number {
  return (k % 3) * 0.5;
}
