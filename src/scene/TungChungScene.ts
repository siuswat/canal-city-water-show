import * as THREE from 'three';
import { AudioEnergy, PaletteSpec } from '../types/fountain';
import { ActiveJetPoint, TungChungCrowd, TungChungCrowdStats } from './TungChungCrowd';
import {
  createCitygateGlassTexture,
  createCitygateSignTexture,
  createHkTowerFacadeTexture,
  createMtrLogoTexture,
  createTungChungPaverTexture,
} from './textures';

/**
 * 3D environment for Tung Chung Citygate Outlets — Kinetica Interactive Fountain Square.
 * Modeled from reference footage:
 *   - Kinetica daytime patterns (facing MTR & Lantau): https://www.youtube.com/watch?v=gT8Xei-r9yQ
 *   - Interactive daytime plaza (facing Citygate Outlets): https://www.youtube.com/watch?v=NnC_j9b2c8Q
 *   - 19:00 Night Musical Show (striped wing & signage): https://www.youtube.com/watch?v=oDubpntwN_A
 */
export class TungChungScene {
  readonly group = new THREE.Group();

  private wetPlazaMat!: THREE.MeshStandardMaterial;
  private dryPlazaMat!: THREE.MeshStandardMaterial;
  private mallGlassMat!: THREE.MeshStandardMaterial;
  private mallInteriorMat!: THREE.MeshBasicMaterial;
  private signMat!: THREE.MeshStandardMaterial;
  private mtrLogoMat!: THREE.MeshStandardMaterial;
  private lampGlobeMat!: THREE.MeshStandardMaterial;
  private mountainMats: { mat: THREE.MeshStandardMaterial; dayColor: THREE.Color; nightColor: THREE.Color }[] = [];
  private towerMats: { mat: THREE.MeshStandardMaterial; dayMap: THREE.Texture; nightMap: THREE.Texture }[] = [];
  private accentWashLight!: THREE.PointLight;
  private colonnadeLight!: THREE.PointLight;
  private readonly crowd = new TungChungCrowd();
  private disposables: { dispose: () => void }[] = [];

  private dayFactor = 1;

  constructor() {
    this.group.visible = false;

    this.buildDryDeckAndPlaza();
    this.buildCitygateOutletsMall();
    this.buildTungChungMtrStation();
    this.buildCrescentAndEstateTowers();
    this.buildLantauMountains();
    this.buildLandscapingAndLights();
    this.group.add(this.crowd.group);

    this.applyDayFactor(1);
  }

  private trackDisposable<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildDryDeckAndPlaza(): void {
    // Exact 16 × 12 grid of 1.2m × 1.2m square granite pavers (19.2m × 14.4m)
    const tileSize = 1.2;
    const cols = 16;
    const rows = 12;
    const wetW = cols * tileSize; // 19.2m (x ∈ [-9.6, +9.6])
    const wetD = rows * tileSize; // 14.4m (z ∈ [-7.2, +7.2])
    const halfW = wetW * 0.5;
    const halfD = wetD * 0.5;

    // 1. Wet Kinetica dry-deck splash zone (top at y = -0.075, safely below WaterSurface troughs)
    const wetTex = this.trackDisposable(createTungChungPaverTexture(cols / 4, rows / 4));
    this.wetPlazaMat = new THREE.MeshStandardMaterial({
      map: wetTex,
      color: '#aeb8b2',
      roughness: 0.14,
      metalness: 0.18,
    });
    const wetDeck = new THREE.Mesh(new THREE.BoxGeometry(wetW, 0.12, wetD), this.wetPlazaMat);
    wetDeck.position.set(0, -0.135, 0);
    this.group.add(wetDeck);

    // Crisp recessed dark grout seams marking every 1.2m square paver corner (y = -0.073)
    const groutMat = new THREE.MeshStandardMaterial({
      color: '#202624',
      roughness: 0.82,
      metalness: 0.08,
    });
    const groutVGeo = this.trackDisposable(new THREE.PlaneGeometry(0.032, wetD));
    groutVGeo.rotateX(-Math.PI / 2);
    for (let c = 0; c <= cols; c++) {
      const seam = new THREE.Mesh(groutVGeo, groutMat);
      seam.position.set(-halfW + c * tileSize, -0.073, 0);
      this.group.add(seam);
    }
    const groutHGeo = this.trackDisposable(new THREE.PlaneGeometry(wetW, 0.032));
    groutHGeo.rotateX(-Math.PI / 2);
    for (let r = 0; r <= rows; r++) {
      const seam = new THREE.Mesh(groutHGeo, groutMat);
      seam.position.set(0, -0.073, -halfD + r * tileSize);
      this.group.add(seam);
    }

    // Flush dark stainless linear drain slits framing the wet square (zero curb = walkable plaza)
    const drainMat = new THREE.MeshStandardMaterial({
      color: '#343b3e',
      roughness: 0.36,
      metalness: 0.8,
    });
    for (const dx of [-halfW - 0.02, halfW + 0.02]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, wetD + 0.16), drainMat);
      slit.position.set(dx, -0.022, 0);
      this.group.add(slit);
    }
    for (const dz of [-halfD - 0.02, halfD + 0.02]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(wetW + 0.16, 0.014, 0.14), drainMat);
      slit.position.set(0, -0.022, dz);
      this.group.add(slit);
    }

    // 2. Surrounding dry plaza deck lowered beneath water troughs directly under the splash square
    const dryTex = this.trackDisposable(createTungChungPaverTexture(18, 16));
    this.dryPlazaMat = new THREE.MeshStandardMaterial({
      map: dryTex,
      color: '#c2c9c4',
      roughness: 0.56,
      metalness: 0.06,
    });
    const baseSubDeck = new THREE.Mesh(new THREE.BoxGeometry(84, 0.4, 72), this.dryPlazaMat);
    baseSubDeck.position.set(0, -0.34, -4);
    this.group.add(baseSubDeck);

    // Dry flush perimeter walkways outside x = ±9.6 and z = ±7.2 (top y = -0.025)
    const leftWalk = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.18, 72), this.dryPlazaMat);
    leftWalk.position.set(-25.85, -0.115, -4);
    this.group.add(leftWalk);

    const rightWalk = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.18, 72), this.dryPlazaMat);
    rightWalk.position.set(25.85, -0.115, -4);
    this.group.add(rightWalk);

    const northWalk = new THREE.Mesh(new THREE.BoxGeometry(wetW + 0.2, 0.18, 32.8), this.dryPlazaMat);
    northWalk.position.set(0, -0.115, -23.65);
    this.group.add(northWalk);

    const southWalk = new THREE.Mesh(new THREE.BoxGeometry(wetW + 0.2, 0.18, 24.8), this.dryPlazaMat);
    southWalk.position.set(0, -0.115, 19.65);
    this.group.add(southWalk);

    // 3. Four pairs of iconic brushed stainless-steel circular access covers centered on outer dry border tiles
    const hatchMat = new THREE.MeshStandardMaterial({
      color: '#b4bcc2',
      roughness: 0.28,
      metalness: 0.86,
    });
    const hatchRingMat = new THREE.MeshStandardMaterial({
      color: '#484f54',
      roughness: 0.42,
      metalness: 0.72,
    });
    const hatchGeo = this.trackDisposable(new THREE.CylinderGeometry(0.42, 0.42, 0.014, 28));
    const ringGeo = this.trackDisposable(new THREE.RingGeometry(0.41, 0.46, 28));
    const hatchCoords: ReadonlyArray<[number, number]> = [
      [-7.8, 7.8],
      [-6.6, 7.8],
      [6.6, 7.8],
      [7.8, 7.8],
      [-7.8, -7.8],
      [-6.6, -7.8],
      [6.6, -7.8],
      [7.8, -7.8],
    ];
    for (const [hx, hz] of hatchCoords) {
      const plate = new THREE.Mesh(hatchGeo, hatchMat);
      plate.position.set(hx, -0.015, hz);
      this.group.add(plate);

      const seam = new THREE.Mesh(ringGeo, hatchRingMat);
      seam.rotation.x = -Math.PI / 2;
      seam.position.set(hx, -0.007, hz);
      this.group.add(seam);
    }
  }

  private buildCitygateOutletsMall(): void {
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#c6cbc8',
      roughness: 0.62,
      metalness: 0.08,
    });
    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: '#2d3438',
      roughness: 0.4,
      metalness: 0.62,
    });
    const colMat = new THREE.MeshStandardMaterial({
      color: '#dde2e0',
      roughness: 0.45,
      metalness: 0.14,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#a8b0b4',
      roughness: 0.36,
      metalness: 0.56,
    });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: '#88c8ec',
      emissive: '#3a78a8',
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.1,
    });

    const glassTex = this.trackDisposable(createCitygateGlassTexture());
    glassTex.repeat.set(2.4, 1.2);
    this.mallGlassMat = new THREE.MeshStandardMaterial({
      map: glassTex,
      color: '#d4e8df',
      roughness: 0.18,
      metalness: 0.55,
      emissive: '#1e3c32',
      emissiveIntensity: 0.15,
    });

    this.mallInteriorMat = new THREE.MeshBasicMaterial({
      color: '#ffe4b0',
    });

    // Recessed warm ground & mezzanine storefront core on left (-X)
    const mallCore = new THREE.Mesh(new THREE.BoxGeometry(10.0, 7.6, 26.5), concreteMat);
    mallCore.position.set(-22.5, 3.8, -0.5);
    this.group.add(mallCore);

    const interiorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 23.5), this.mallInteriorMat);
    interiorGlow.position.set(-17.4, 2.8, -0.5);
    this.group.add(interiorGlow);

    // Dark ground storefront transom bars
    for (let z = -10.5; z <= 9.5; z += 4.0) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.0, 0.7), concreteMat);
      pier.position.set(-17.1, 3.0, z);
      this.group.add(pier);
    }
    const mezzBand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 25.0), darkFrameMat);
    mezzBand.position.set(-17.1, 4.05, -0.5);
    this.group.add(mezzBand);

    // Subtle golden-yellow double-arch fast-food signage accent clearly visible beneath canopy (NnC_j9b2c8Q)
    const goldArchMat = new THREE.MeshStandardMaterial({
      color: '#ffcb05',
      emissive: '#ffaa00',
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.3,
    });
    const archBackingMat = new THREE.MeshStandardMaterial({
      color: '#2c1f1e',
      roughness: 0.5,
    });
    const archBacking = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 1.85), archBackingMat);
    archBacking.position.set(-16.95, 3.05, 1.5);
    this.group.add(archBacking);
    const archGeo = this.trackDisposable(new THREE.TorusGeometry(0.32, 0.085, 8, 16, Math.PI));
    for (const az of [1.18, 1.82]) {
      const arch = new THREE.Mesh(archGeo, goldArchMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(-16.82, 2.75, az);
      this.group.add(arch);
    }

    // Overhanging pale mint-green glass curtain-wall wing above colonnade
    const glassWing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 11.4, 18.0), this.mallGlassMat);
    glassWing.position.set(-20.4, 11.4, 2.2);
    this.group.add(glassWing);

    const glassWingTrim = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.48, 18.4), darkFrameMat);
    glassWingTrim.position.set(-20.4, 5.75, 2.2);
    this.group.add(glassWingTrim);
    const glassWingRoof = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.65, 18.4), concreteMat);
    glassWingRoof.position.set(-20.4, 17.3, 2.2);
    this.group.add(glassWingRoof);

    // Outdoor glass-framed escalator bay tucked cleanly flush alongside the front mall facade
    const escFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.5, 4.2), darkFrameMat);
    escFrame.position.set(-18.2, 2.25, 11.6);
    this.group.add(escFrame);
    const escGlass = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.8, 3.4), this.mallGlassMat);
    escGlass.position.set(-18.2, 2.15, 11.6);
    this.group.add(escGlass);

    // Covered pedestrian colonnade along x = -14.6 (cylindrical white columns + flat cantilevered canopy)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.36, 26.8), canopyMat);
    canopy.position.set(-15.5, 4.95, -0.8);
    this.group.add(canopy);
    const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 26.8), darkFrameMat);
    canopyFascia.position.set(-13.32, 4.95, -0.8);
    this.group.add(canopyFascia);

    const colGeo = this.trackDisposable(new THREE.CylinderGeometry(0.28, 0.3, 4.95, 16));
    const bannerGeo = this.trackDisposable(new THREE.BoxGeometry(0.08, 1.85, 0.72));
    for (let i = 0; i < 6; i++) {
      const cz = -12.0 + i * 4.6;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(-14.2, 2.47, cz);
      this.group.add(col);

      // Vertical light-blue promotional banners hanging along left colonnade columns
      if (i % 2 === 0 || i === 5) {
        const banner = new THREE.Mesh(bannerGeo, bannerMat);
        banner.position.set(-13.86, 3.35, cz + 0.35);
        this.group.add(banner);
      }
    }

    // Newer striped grey/white/warm-ochre Citygate extension wing (back-left, visible in oDubpntwN_A)
    const extGroup = new THREE.Group();
    extGroup.position.set(-13.8, 0, -15.4);
    extGroup.rotation.y = 0.22;

    const extBody = new THREE.Mesh(new THREE.BoxGeometry(11.8, 13.8, 8.8), concreteMat);
    extBody.position.set(0, 6.9, 0);
    extGroup.add(extBody);

    const stripeWhite = new THREE.MeshStandardMaterial({ color: '#e6eaec', roughness: 0.48 });
    const stripeGrey = new THREE.MeshStandardMaterial({ color: '#6b747c', roughness: 0.5 });
    const stripeOchre = new THREE.MeshStandardMaterial({ color: '#d49a38', roughness: 0.42 });
    for (let i = 0; i < 5; i++) {
      const bandMat = i % 3 === 0 ? stripeOchre : i % 2 === 0 ? stripeWhite : stripeGrey;
      const band = new THREE.Mesh(new THREE.BoxGeometry(12.05, 0.62, 9.05), bandMat);
      band.position.set(0, 5.4 + i * 1.45, 0);
      extGroup.add(band);
    }

    // Illuminated rooftop "citygate outlets 東薈城名店倉" signage
    const signTex = this.trackDisposable(createCitygateSignTexture());
    this.signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.22,
      roughness: 0.3,
      metalness: 0.25,
    });
    const signFront = new THREE.Mesh(new THREE.BoxGeometry(10.0, 1.7, 0.32), this.signMat);
    signFront.position.set(0.35, 12.6, 4.52);
    extGroup.add(signFront);

    // Side-facing sign so it reads from the Balcony camera too
    const signSide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.75, 8.4), this.signMat);
    signSide.position.set(6.02, 12.6, 0);
    extGroup.add(signSide);

    this.group.add(extGroup);

    // Sleek Novotel Citygate / One Citygate backdrop tower rising behind left mall wing
    const novotelDay = this.trackDisposable(createHkTowerFacadeTexture('#9eaab5', '#687684', 0));
    const novotelNight = this.trackDisposable(createHkTowerFacadeTexture('#2b3440', '#1c242e', 0.42));
    const novotelMat = new THREE.MeshStandardMaterial({
      map: novotelDay,
      roughness: 0.46,
      metalness: 0.22,
      emissive: '#1e2836',
      emissiveIntensity: 0.0,
    });
    this.towerMats.push({ mat: novotelMat, dayMap: novotelDay, nightMap: novotelNight });

    const novotel = new THREE.Mesh(new THREE.BoxGeometry(13.5, 36.0, 12.0), novotelMat);
    novotel.position.set(-28.5, 18.0, -8.0);
    this.group.add(novotel);

    const novotelCrown = new THREE.Mesh(new THREE.BoxGeometry(14.0, 1.4, 12.5), darkFrameMat);
    novotelCrown.position.set(-28.5, 36.4, -8.0);
    this.group.add(novotelCrown);
  }

  private buildTungChungMtrStation(): void {
    const mtrGroup = new THREE.Group();
    mtrGroup.position.set(-1.5, 0, -21.0);

    const panelMat = new THREE.MeshStandardMaterial({
      color: '#cfd3d6',
      roughness: 0.58,
      metalness: 0.12,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#343a40',
      roughness: 0.42,
      metalness: 0.65,
    });

    // Concrete-panel station monolith
    const stationBox = new THREE.Mesh(new THREE.BoxGeometry(12.4, 11.2, 8.2), panelMat);
    stationBox.position.set(0, 5.6, 0);
    mtrGroup.add(stationBox);

    // Architectural expansion joints & rooftop mechanical screen
    const mechScreen = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.8, 6.2), darkMetalMat);
    mechScreen.position.set(0, 12.0, -0.4);
    mtrGroup.add(mechScreen);

    // Prominent circular burgundy-red MTR roundel mounted high facing the fountain (+Z)
    const mtrTex = this.trackDisposable(createMtrLogoTexture());
    this.mtrLogoMat = new THREE.MeshStandardMaterial({
      map: mtrTex,
      emissiveMap: mtrTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.08,
      roughness: 0.34,
      metalness: 0.15,
    });
    const logoPlate = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), this.mtrLogoMat);
    logoPlate.position.set(0, 7.6, 4.14);
    mtrGroup.add(logoPlate);

    // Covered Exit B/C ground-level entrance canopy & recessed dark doorway
    const exitCanopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 3.2), darkMetalMat);
    exitCanopy.position.set(0, 3.9, 5.4);
    mtrGroup.add(exitCanopy);

    const doorMat = new THREE.MeshBasicMaterial({ color: '#1b2026' });
    const doorway = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 0.3), doorMat);
    doorway.position.set(0, 1.6, 4.08);
    mtrGroup.add(doorway);

    // Subtle glowing concourse transom inside doorway
    const concourseGlow = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.48, 0.34),
      new THREE.MeshBasicMaterial({ color: '#e6eff5' })
    );
    concourseGlow.position.set(0, 3.05, 4.09);
    mtrGroup.add(concourseGlow);

    this.group.add(mtrGroup);
  }

  private buildCrescentAndEstateTowers(): void {
    // 1. Tung Chung Crescent (center-back): elevated podium deck supported on MASSIVE cylindrical columns (gT8Xei-r9yQ!)
    const crescentGroup = new THREE.Group();
    crescentGroup.position.set(12.2, 0, -31.5);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#c4c7c9',
      roughness: 0.65,
      metalness: 0.08,
    });

    const podiumDeck = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.2, 11.5), concreteMat);
    podiumDeck.position.set(0, 9.1, 0);
    crescentGroup.add(podiumDeck);

    // Massive cylindrical structural columns supporting the elevated podium
    const bigColGeo = this.trackDisposable(new THREE.CylinderGeometry(1.15, 1.25, 8.2, 20));
    for (const cx of [-5.2, 0, 5.2]) {
      for (const cz of [-3.2, 3.2]) {
        const col = new THREE.Mesh(bigColGeo, concreteMat);
        col.position.set(cx, 4.1, cz);
        crescentGroup.add(col);
      }
    }

    // Tall modern residential towers rising above Tung Chung Crescent podium
    const crescentDay = this.trackDisposable(createHkTowerFacadeTexture('#d0cec8', '#989a9e', 0));
    const crescentNight = this.trackDisposable(createHkTowerFacadeTexture('#363a42', '#22262e', 0.48));
    const crescentMat = new THREE.MeshStandardMaterial({
      map: crescentDay,
      roughness: 0.56,
      metalness: 0.14,
      emissive: '#282622',
      emissiveIntensity: 0.0,
    });
    this.towerMats.push({ mat: crescentMat, dayMap: crescentDay, nightMap: crescentNight });

    const towerA = new THREE.Mesh(new THREE.BoxGeometry(9.2, 36.0, 7.6), crescentMat);
    towerA.position.set(-2.6, 28.2, 0);
    crescentGroup.add(towerA);

    const towerB = new THREE.Mesh(new THREE.BoxGeometry(6.8, 32.0, 7.2), crescentMat);
    towerB.position.set(4.8, 26.2, -1.2);
    crescentGroup.add(towerB);

    this.group.add(crescentGroup);

    // 2. Fu Tung Estate light-cream high-rises behind MTR station & left skyline
    const estateSpecs: ReadonlyArray<[number, number, number, number, number, string, string]> = [
      [-10.8, -38.0, 9.6, 42.0, 8.4, '#d8d2c6', '#9d9589'],
      [-1.0, -42.5, 9.0, 38.0, 8.2, '#cfd3d0', '#8d9490'],
      [-21.5, -33.0, 10.2, 36.0, 8.6, '#d6cfc2', '#9b9387'],
      [34.0, -46.0, 7.8, 28.0, 7.4, '#c8cdd0', '#8c9498'],
      [43.5, -49.0, 7.6, 30.5, 7.2, '#cfd0ca', '#92948d'],
    ];

    for (const [tx, tz, tw, th, td, dayHex, trimHex] of estateSpecs) {
      const dayTex = this.trackDisposable(createHkTowerFacadeTexture(dayHex, trimHex, 0));
      const nightTex = this.trackDisposable(createHkTowerFacadeTexture('#343840', '#20242c', 0.44));
      dayTex.repeat.set(1, Math.max(1.5, th / 20));
      nightTex.repeat.set(1, Math.max(1.5, th / 20));

      const tMat = new THREE.MeshStandardMaterial({
        map: dayTex,
        roughness: 0.62,
        metalness: 0.1,
        emissive: '#22201c',
        emissiveIntensity: 0.0,
      });
      this.towerMats.push({ mat: tMat, dayMap: dayTex, nightMap: nightTex });

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), tMat);
      mesh.position.set(tx, th * 0.5, tz);
      this.group.add(mesh);
    }

    // Low plaza hoarding / pavilion wall along far right edge (matching gT8Xei-r9yQ right side)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#d8dcde', roughness: 0.62 });
    const rightPavilion = new THREE.Mesh(new THREE.BoxGeometry(12.0, 3.8, 5.2), wallMat);
    rightPavilion.position.set(22.5, 1.9, -12.8);
    rightPavilion.rotation.y = -0.18;
    this.group.add(rightPavilion);
  }

  private buildLantauMountains(): void {
    // Layered green hillside foothills + distant Lantau Peak / Nei Lak Shan ridges (far right & back-right)
    const peakConfigs: ReadonlyArray<[number, number, number, number, number, string, string]> = [
      [30.0, -56.0, 26.0, 18.0, 18.0, '#4f6b56', '#10181a'],
      [48.0, -64.0, 32.0, 28.0, 22.0, '#5a7666', '#0e161a'],
      [64.0, -48.0, 26.0, 22.0, 22.0, '#4c6752', '#0f171a'],
      [22.0, -46.0, 18.0, 11.5, 14.0, '#466149', '#111a18'],
      [58.0, -30.0, 20.0, 13.5, 22.0, '#4d6850', '#111a18'],
    ];

    for (const [px, pz, rx, h, rz, dayHex, nightHex] of peakConfigs) {
      const geo = this.trackDisposable(new THREE.ConeGeometry(1, h, 7));
      const dayColor = new THREE.Color(dayHex);
      const nightColor = new THREE.Color(nightHex);
      const mat = new THREE.MeshStandardMaterial({
        color: dayColor.clone(),
        roughness: 0.92,
        metalness: 0.02,
      });
      this.mountainMats.push({ mat, dayColor, nightColor });

      const ridge = new THREE.Mesh(geo, mat);
      ridge.scale.set(rx, 1, rz);
      ridge.position.set(px, h * 0.45 - 0.5, pz);
      ridge.rotation.y = px * 0.13;
      this.group.add(ridge);
    }
  }

  private buildLandscapingAndLights(): void {
    // Royal Palm trees lining the MTR plaza edge & far-right Citygate promenade
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7e7668', roughness: 0.88 });
    const crownMat = new THREE.MeshStandardMaterial({ color: '#3b6d40', roughness: 0.72 });
    const benchMat = new THREE.MeshStandardMaterial({ color: '#8f9694', roughness: 0.62 });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#384048', roughness: 0.4, metalness: 0.7 });

    this.lampGlobeMat = new THREE.MeshStandardMaterial({
      color: '#f2f6f8',
      emissive: '#ffe4a8',
      emissiveIntensity: 0.1,
      roughness: 0.25,
    });

    const palmCoords: ReadonlyArray<[number, number, number]> = [
      [-9.8, -14.0, 8.6],
      [-5.6, -14.4, 9.2],
      [7.8, -14.6, 8.8],
      [12.4, -14.2, 7.6],
      [16.2, -10.0, 8.4],
      [-12.5, 11.4, 8.0],
      [14.2, 11.2, 8.2],
    ];

    const trunkGeo = this.trackDisposable(new THREE.CylinderGeometry(0.18, 0.28, 1, 10));
    const frondGeo = this.trackDisposable(new THREE.ConeGeometry(0.55, 3.1, 4));
    for (const [px, pz, h] of palmCoords) {
      const palm = new THREE.Group();
      palm.position.set(px, 0, pz);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.scale.set(1, h, 1);
      trunk.position.y = h * 0.5;
      palm.add(trunk);

      for (let f = 0; f < 7; f++) {
        const ang = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(frondGeo, crownMat);
        frond.scale.set(1, 1, 0.22);
        frond.position.set(Math.cos(ang) * 1.15, h - 0.15, Math.sin(ang) * 1.15);
        frond.rotation.z = -Math.PI * 0.36;
        frond.rotation.y = -ang;
        palm.add(frond);
      }
      this.group.add(palm);
    }

    // Low granite plaza bench ledges along perimeter
    const benches: ReadonlyArray<[number, number, number, number]> = [
      [11.8, 0.3, -11.2, 4.6],
      [11.8, 0.3, 10.6, 4.4],
      [-11.8, 0.3, 10.6, 3.8],
    ];
    for (const [bx, by, bz, bw] of benches) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.6, 0.78), benchMat);
      bench.position.set(bx, by, bz);
      this.group.add(bench);
    }

    // Modern pedestrian lamp poles with soft warm-white night globes
    const lampCoords: ReadonlyArray<[number, number]> = [
      [-11.6, -10.8],
      [11.6, -10.8],
      [13.8, 1.5],
      [13.8, 9.2],
      [-11.6, 9.2],
    ];
    const poleGeo = this.trackDisposable(new THREE.CylinderGeometry(0.06, 0.08, 4.8, 10));
    const globeGeo = this.trackDisposable(new THREE.SphereGeometry(0.22, 12, 10));
    for (const [lx, lz] of lampCoords) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(lx, 2.4, lz);
      this.group.add(pole);

      const globe = new THREE.Mesh(globeGeo, this.lampGlobeMat);
      globe.position.set(lx, 4.88, lz);
      this.group.add(globe);
    }

    // Plaza fill lights (active at night/dusk, dim gently in daylight)
    this.accentWashLight = new THREE.PointLight('#00c8ff', 1.4, 34, 1.35);
    this.accentWashLight.position.set(0, 3.2, 0);
    this.group.add(this.accentWashLight);

    this.colonnadeLight = new THREE.PointLight('#ffdfaa', 1.2, 28, 1.4);
    this.colonnadeLight.position.set(-14.2, 4.2, 0);
    this.group.add(this.colonnadeLight);
  }

  applyDayFactor(df: number): void {
    this.dayFactor = df;
    const nightAmt = 1 - df;

    this.wetPlazaMat.roughness = THREE.MathUtils.lerp(0.12, 0.17, df);
    this.wetPlazaMat.color.set(df > 0.55 ? '#adb7b1' : '#64706c');
    this.dryPlazaMat.color.set(df > 0.55 ? '#c4cbc6' : '#687074');

    this.mallGlassMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 0.08, df);
    this.mallInteriorMat.color.set(df > 0.6 ? '#dfe8e4' : '#ffe2a6');
    this.signMat.emissiveIntensity = THREE.MathUtils.lerp(1.15, 0.16, df);
    this.mtrLogoMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 0.04, df);
    this.lampGlobeMat.emissiveIntensity = THREE.MathUtils.lerp(1.35, 0.05, df);

    for (const tm of this.towerMats) {
      const targetMap = df > 0.45 ? tm.dayMap : tm.nightMap;
      if (tm.mat.map !== targetMap) {
        tm.mat.map = targetMap;
        tm.mat.needsUpdate = true;
      }
      tm.mat.emissiveIntensity = df > 0.45 ? 0 : THREE.MathUtils.lerp(0.52, 0.15, df / 0.45);
    }

    for (const m of this.mountainMats) {
      m.mat.color.lerpColors(m.nightColor, m.dayColor, df);
    }

    this.colonnadeLight.intensity = 2.6 * nightAmt + 0.15;
    this.accentWashLight.intensity = 0.8 * nightAmt;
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
    this.accentWashLight.color.set(palette.accent);
    this.accentWashLight.intensity =
      (0.85 + totalFlow * 2.1 + energy.bass * 1.1) * (0.18 + nightAmt * 0.82);
    this.crowd.update(dt, time, activeJets, totalFlow);
  }

  getCrowdStats(): TungChungCrowdStats {
    return this.crowd.getStats();
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.crowd.dispose();
  }
}
