import * as THREE from 'three';
import { AudioEnergy, PaletteSpec } from '../types/fountain';
import {
  createHkTowerFacadeTexture,
  createReflectiveParkGlassTexture,
  createSandstoneAshlarTexture,
  createTerracottaTileTexture,
} from './textures';

/**
 * Shared convex front curve z(x) of the Tat Tung Road Garden raised sandstone reflecting basin
 * so the basin wall, coping blocks, tactile strips, water surface, and 6 front jets match exactly.
 */
export function tatTungFrontCurveZ(x: number): number {
  const t = THREE.MathUtils.clamp((x + 10.5) / 17.0, 0, 1); // x ∈ [-10.5, +6.5]
  return 2.15 + Math.sin(t * Math.PI) * 1.65;
}

/**
 * 3D environment for Tat Tung Road Garden (Tung Chung, near Ngong Ping Cable Car Station).
 * Built directly from the user's 3 uploaded Street View reference photos.
 */
export class TatTungScene {
  readonly group = new THREE.Group();

  private terraceMat!: THREE.MeshStandardMaterial;
  private sandstoneMat!: THREE.MeshStandardMaterial;
  private glassWallMat!: THREE.MeshStandardMaterial;
  private canopyMat!: THREE.MeshStandardMaterial;
  private lampLightMat!: THREE.MeshStandardMaterial;
  private towerMats: { mat: THREE.MeshStandardMaterial; dayMap: THREE.Texture; nightMap: THREE.Texture }[] = [];
  private hillMats: { mat: THREE.MeshStandardMaterial; dayColor: THREE.Color; nightColor: THREE.Color }[] = [];
  private pavilionLight!: THREE.PointLight;
  private alcoveLight!: THREE.PointLight;
  private disposables: { dispose: () => void }[] = [];

  private dayFactor = 1;

  constructor() {
    this.group.visible = false;

    this.buildTerracottaPromenade();
    this.buildCurvedSandstoneBasin();
    this.buildTerraceGlassAndAlcove();
    this.buildPavilionAndTensileRoof();
    this.buildParkAndSkyline();

    this.applyDayFactor(1);
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildTerracottaPromenade(): void {
    const tileTex = this.track(createTerracottaTileTexture(18, 16));
    this.terraceMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      color: '#d4b4a8',
      roughness: 0.62,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(86, 0.3, 74), this.terraceMat);
    ground.position.set(0, -0.15, -4);
    this.group.add(ground);

    // 4 parallel brushed-steel tactile paving strips curving alongside the front basin curb
    const tactileMat = new THREE.MeshStandardMaterial({
      color: '#aeb4b8',
      roughness: 0.34,
      metalness: 0.65,
    });
    const segs = 28;
    const stripGeo = this.track(new THREE.BoxGeometry(0.68, 0.012, 0.075));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const x0 = THREE.MathUtils.lerp(-10.6, 6.6, t0);
      const x1 = THREE.MathUtils.lerp(-10.6, 6.6, t1);
      const z0 = tatTungFrontCurveZ(x0);
      const z1 = tatTungFrontCurveZ(x1);
      const xm = (x0 + x1) * 0.5;
      const zm = (z0 + z1) * 0.5;
      const yaw = -Math.atan2(z1 - z0, x1 - x0);
      const nx = -Math.sin(yaw);
      const nz = Math.cos(yaw);

      for (let strip = 0; strip < 4; strip++) {
        const offset = 0.85 + strip * 0.16;
        const bar = new THREE.Mesh(stripGeo, tactileMat);
        bar.position.set(xm + nx * offset, 0.008, zm + nz * offset);
        bar.rotation.y = yaw;
        this.group.add(bar);
      }
    }
  }

  private buildCurvedSandstoneBasin(): void {
    const stoneTex = this.track(createSandstoneAshlarTexture(4, 1));
    this.sandstoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#dfd0bc',
      roughness: 0.58,
      metalness: 0.06,
    });

    const copingMat = new THREE.MeshStandardMaterial({
      color: '#c9b79e',
      roughness: 0.5,
      metalness: 0.08,
    });

    // Dark olive-slate submerged pool floor (y = 0.14)
    const basinFloorMat = new THREE.MeshStandardMaterial({
      color: '#2c342e',
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const floorShape = new THREE.Shape();
    floorShape.moveTo(-10.45, -6.75);
    floorShape.lineTo(-6.35, -6.75);
    floorShape.lineTo(-6.35, -0.35);
    floorShape.lineTo(6.45, -0.35);
    for (let i = 32; i >= 0; i--) {
      const x = THREE.MathUtils.lerp(-10.45, 6.45, i / 32);
      floorShape.lineTo(x, tatTungFrontCurveZ(x) - 0.08);
    }
    floorShape.closePath();

    const floorGeo = this.track(new THREE.ShapeGeometry(floorShape, 24));
    floorGeo.rotateX(Math.PI / 2); // Shape (x, y) -> world (x, 0, y)
    const basinFloor = new THREE.Mesh(floorGeo, basinFloorMat);
    basinFloor.position.y = 0.14;
    this.group.add(basinFloor);

    // Curved front sandstone curb wall (height 0.56m) + wide beveled coping blocks
    const segs = 32;
    const wallH = 0.56;
    for (let i = 0; i < segs; i++) {
      const x0 = THREE.MathUtils.lerp(-10.5, 6.5, i / segs);
      const x1 = THREE.MathUtils.lerp(-10.5, 6.5, (i + 1) / segs);
      const z0 = tatTungFrontCurveZ(x0);
      const z1 = tatTungFrontCurveZ(x1);
      const len = Math.hypot(x1 - x0, z1 - z0) + 0.06;
      const yaw = -Math.atan2(z1 - z0, x1 - x0);
      const xm = (x0 + x1) * 0.5;
      const zm = (z0 + z1) * 0.5;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, 0.34), this.sandstoneMat);
      wall.position.set(xm, wallH * 0.5, zm);
      wall.rotation.y = yaw;
      this.group.add(wall);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.08, 0.42), copingMat);
      cap.position.set(xm, wallH + 0.04, zm);
      cap.rotation.y = yaw;
      this.group.add(cap);
    }

    // Crisp right end curb at x = +6.5
    const rightLen = Math.abs(tatTungFrontCurveZ(6.5) - -0.45) + 0.32;
    const rightZ = (tatTungFrontCurveZ(6.5) + -0.45) * 0.5;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.34, wallH, rightLen), this.sandstoneMat);
    rightWall.position.set(6.5, wallH * 0.5, rightZ);
    this.group.add(rightWall);
    const rightCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, rightLen + 0.06), copingMat);
    rightCap.position.set(6.5, wallH + 0.04, rightZ);
    this.group.add(rightCap);

    // Left L-return outer sandstone curb at x = -10.5 (z = -6.8 .. +2.25)
    const leftLen = 9.05;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.34, wallH, leftLen), this.sandstoneMat);
    leftWall.position.set(-10.5, wallH * 0.5, -2.28);
    this.group.add(leftWall);
    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, leftLen + 0.08), copingMat);
    leftCap.position.set(-10.5, wallH + 0.04, -2.28);
    this.group.add(leftCap);

    // Back curb closing the left channel at z = -6.8 (x = -10.5 .. -6.2)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.45, wallH, 0.34), this.sandstoneMat);
    backWall.position.set(-8.35, wallH * 0.5, -6.8);
    this.group.add(backWall);
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.08, 0.42), copingMat);
    backCap.position.set(-8.35, wallH + 0.04, -6.8);
    this.group.add(backCap);

    // Submerged square granite nozzle plinths under the 6 front curved bubblers
    const plinthGeo = this.track(new THREE.BoxGeometry(0.46, 0.24, 0.46));
    for (let i = 0; i < 6; i++) {
      const fx = THREE.MathUtils.lerp(-8.2, 4.4, i / 5);
      const fz = tatTungFrontCurveZ(fx) - 1.15;
      const plinth = new THREE.Mesh(plinthGeo, copingMat);
      plinth.position.set(fx, 0.26, fz);
      this.group.add(plinth);
    }
  }

  private buildTerraceGlassAndAlcove(): void {
    const stoneLightMat = new THREE.MeshStandardMaterial({
      color: '#cfd2ce',
      roughness: 0.48,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#8e8475',
      roughness: 0.5,
      metalness: 0.14,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#bcc4ca',
      roughness: 0.26,
      metalness: 0.86,
    });

    // 1. Cantilevered light-grey stone viewing terrace bordered by the L-basin
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.56, 8.2), stoneLightMat);
    terrace.position.set(0.05, 0.28, -4.5);
    this.group.add(terrace);

    const terraceLip = new THREE.Mesh(new THREE.BoxGeometry(13.25, 0.12, 8.4), trimMat);
    terraceLip.position.set(0.05, 0.52, -4.5);
    this.group.add(terraceLip);

    // 2. Frameless clear tempered glass balustrade along front (z = -0.45) & left (x = -6.38) water edges
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#cfe2dc',
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#7ea398', transparent: true, opacity: 0.55 });

    // Front glass panels (7 bays across 12.8m)
    const frontCount = 7;
    const panelW = 12.7 / frontCount;
    for (let i = 0; i < frontCount; i++) {
      const px = -6.3 + panelW * (i + 0.5);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(panelW - 0.04, 1.04), glassMat);
      pane.position.set(px, 1.1, -0.45);
      this.group.add(pane);

      const topEdge = new THREE.Mesh(new THREE.BoxGeometry(panelW - 0.04, 0.025, 0.028), edgeMat);
      topEdge.position.set(px, 1.62, -0.45);
      this.group.add(topEdge);

      const spigot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), steelMat);
      spigot.position.set(px - panelW * 0.35, 0.64, -0.45);
      this.group.add(spigot);
    }

    // Left glass panels (3 bays along x = -6.38)
    for (let i = 0; i < 3; i++) {
      const pz = -1.35 - i * 1.65;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.04), glassMat);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(-6.38, 1.1, pz);
      this.group.add(pane);

      const topEdge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.025, 1.6), edgeMat);
      topEdge.position.set(-6.38, 1.62, pz);
      this.group.add(topEdge);
    }

    // 3. Upper rear sandstone alcove pond (x ∈ [-6.2, -1.2], z ∈ [-8.8, -5.3]) behind glass balustrade
    const alcoveFloorMat = new THREE.MeshStandardMaterial({ color: '#2b332d', roughness: 0.72 });
    const alcoveFloor = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.3, 3.4), alcoveFloorMat);
    alcoveFloor.position.set(-3.7, 0.44, -7.05);
    this.group.add(alcoveFloor);

    const alcoveFrontCurb = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 0.26), this.sandstoneMat);
    alcoveFrontCurb.position.set(-3.7, 0.62, -5.3);
    this.group.add(alcoveFrontCurb);
    const alcoveLeftCurb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 3.7), this.sandstoneMat);
    alcoveLeftCurb.position.set(-6.2, 0.62, -7.05);
    this.group.add(alcoveLeftCurb);
    const alcoveRightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 3.7), this.sandstoneMat);
    alcoveRightCurb.position.set(-1.2, 0.62, -7.05);
    this.group.add(alcoveRightCurb);

    // 4. Right-side accessible entry ramp & brushed stainless-steel handrails
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.44, 5.2), stoneLightMat);
    ramp.position.set(8.2, 0.22, -2.6);
    ramp.rotation.x = 0.08;
    this.group.add(ramp);

    const railPostGeo = this.track(new THREE.CylinderGeometry(0.032, 0.032, 0.96, 10));
    for (const rz of [0.1, -1.6, -3.4]) {
      const post = new THREE.Mesh(railPostGeo, steelMat);
      post.position.set(6.95, 0.62, rz);
      this.group.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 3.8, 10), steelMat);
    topRail.rotation.x = Math.PI / 2 - 0.08;
    topRail.position.set(6.95, 1.08, -1.65);
    this.group.add(topRail);
  }

  private buildPavilionAndTensileRoof(): void {
    const wallTex = this.track(createSandstoneAshlarTexture(3, 2));
    const pierMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      color: '#e0d1bc',
      roughness: 0.56,
      metalness: 0.06,
    });

    const louverMat = new THREE.MeshStandardMaterial({
      color: '#2d2d2a',
      roughness: 0.55,
      metalness: 0.35,
    });

    const glassTex = this.track(createReflectiveParkGlassTexture());
    this.glassWallMat = new THREE.MeshStandardMaterial({
      map: glassTex,
      color: '#dce8e4',
      roughness: 0.14,
      metalness: 0.62,
      emissive: '#1e2c26',
      emissiveIntensity: 0.08,
    });

    // 1. Left solid beige sandstone wing behind the alcove pond (with horizontal dark louver vent)
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(7.8, 5.2, 3.8), pierMat);
    leftWing.position.set(-4.8, 2.6, -10.7);
    this.group.add(leftWing);

    // Signature recessed horizontal dark louver vent above rear alcove pond
    const louverFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.22), louverMat);
    louverFrame.position.set(-4.0, 2.95, -8.78);
    this.group.add(louverFrame);

    // Dark recessed tall glass doorway connecting wing to pavilion hall
    const doorRecess = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.3, 0.5), new THREE.MeshBasicMaterial({ color: '#1b221f' }));
    doorRecess.position.set(-0.85, 2.65, -8.9);
    this.group.add(doorRecess);

    // 2. Main Pavilion Hall with tall dark reflective glass curtain wall framed by thick sandstone piers
    const hallBack = new THREE.Mesh(new THREE.BoxGeometry(9.2, 6.2, 5.8), pierMat);
    hallBack.position.set(3.8, 3.1, -11.5);
    this.group.add(hallBack);

    const glassCurtain = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.2), this.glassWallMat);
    glassCurtain.position.set(3.8, 3.2, -8.56);
    this.group.add(glassCurtain);

    // Thick sandstone piers framing the reflective glass facade
    for (const px of [-0.15, 7.75]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 6.4, 1.15), pierMat);
      pier.position.set(px, 3.2, -8.7);
      this.group.add(pier);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.72, 1.2), pierMat);
    header.position.set(3.8, 6.1, -8.7);
    this.group.add(header);

    // 3. Iconic White Sculptural Tensile Membrane Canopy Roof (conical catenary tent peak!)
    //    Translucent PTFE fabric glows warmly bright white underneath in daylight.
    this.canopyMat = new THREE.MeshStandardMaterial({
      color: '#f5f2ea',
      roughness: 0.52,
      metalness: 0.02,
      emissive: '#e6dfd0',
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    });

    const radSegs = 40;
    const ringSegs = 14;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const apexX = 3.2;
    const apexZ = -8.6;
    const apexY = 10.6;
    const eaveY = 6.85;
    const rx = 10.6;
    const rz = 6.8;

    for (let ir = 0; ir <= ringSegs; ir++) {
      const v = ir / ringSegs; // 0 = apex, 1 = outer scalloped eave
      for (let ia = 0; ia <= radSegs; ia++) {
        const u = ia / radSegs;
        const ang = u * Math.PI * 2;
        const scallop = 1.0 - 0.14 * Math.pow(Math.abs(Math.sin(ang * 2.0)), 1.6);
        const curR = v * scallop;
        const x = apexX + Math.cos(ang) * rx * curR;
        const z = apexZ + Math.sin(ang) * rz * curR;
        // Graceful concave catenary sag from mast peak down to taut steel outrigger tips
        const sag = Math.pow(1 - v, 2.35);
        const cornerLift = 0.55 * v * Math.abs(Math.cos(ang * 2.0));
        const y = eaveY + (apexY - eaveY) * sag + cornerLift;

        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const stride = radSegs + 1;
    for (let ir = 0; ir < ringSegs; ir++) {
      for (let ia = 0; ia < radSegs; ia++) {
        const a = ir * stride + ia;
        const b = a + 1;
        const c = (ir + 1) * stride + ia;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const tentGeo = this.track(new THREE.BufferGeometry());
    tentGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tentGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tentGeo.setIndex(indices);
    tentGeo.computeVertexNormals();

    const canopyMesh = new THREE.Mesh(tentGeo, this.canopyMat);
    this.group.add(canopyMesh);

    // Central stainless finial mast peak
    const steelMat = new THREE.MeshStandardMaterial({ color: '#d0d4d8', roughness: 0.28, metalness: 0.85 });
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.9, 12), steelMat);
    finial.position.set(apexX, apexY + 0.25, apexZ);
    this.group.add(finial);

    // Cantilevered white steel outrigger struts & tension cables anchoring canopy eaves to sandstone columns
    const cableMat = new THREE.MeshStandardMaterial({ color: '#b4bcc0', roughness: 0.35, metalness: 0.78 });
    const strutTargets: ReadonlyArray<[number, number, number, number, number, number]> = [
      [-5.6, 4.9, -8.9, -6.2, 7.1, -6.2],
      [-0.15, 5.4, -8.4, 0.2, 7.2, -2.5],
      [7.75, 5.4, -8.4, 7.9, 7.2, -2.5],
      [7.75, 5.4, -9.2, 12.6, 7.1, -8.2],
    ];
    for (const [x1, y1, z1, x2, y2, z2] of strutTargets) {
      const p1 = new THREE.Vector3(x1, y1, z1);
      const p2 = new THREE.Vector3(x2, y2, z2);
      const len = p1.distanceTo(p2);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, len, 10), cableMat);
      strut.position.copy(p1).add(p2).multiplyScalar(0.5);
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
      this.group.add(strut);
    }

    // Subtle pavilion lights (warm at dusk/night)
    this.pavilionLight = new THREE.PointLight('#ffe8be', 1.6, 26, 1.4);
    this.pavilionLight.position.set(3.4, 5.6, -4.8);
    this.group.add(this.pavilionLight);

    this.alcoveLight = new THREE.PointLight('#8be0cf', 0.9, 16, 1.5);
    this.alcoveLight.position.set(-3.7, 1.4, -7.0);
    this.group.add(this.alcoveLight);
  }

  private buildParkAndSkyline(): void {
    const hedgeMat = new THREE.MeshStandardMaterial({ color: '#3b6434', roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b6052', roughness: 0.88 });
    const palmMat = new THREE.MeshStandardMaterial({ color: '#3e6f3a', roughness: 0.72 });
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: '#c4c9cc', roughness: 0.38, metalness: 0.52 });

    this.lampLightMat = new THREE.MeshStandardMaterial({
      color: '#f8f2df',
      emissive: '#ffdf9e',
      emissiveIntensity: 0.08,
      roughness: 0.25,
    });

    // 1. Far-left beige utility pavilion & Ngong Ping 360 station canopy hint
    const utilBlock = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.8, 4.4), this.sandstoneMat);
    utilBlock.position.set(-15.5, 1.9, -11.5);
    this.group.add(utilBlock);

    const npRoof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 5.5), new THREE.MeshStandardMaterial({ color: '#d4be8e', roughness: 0.5 }));
    npRoof.position.set(-22.5, 5.2, -14.0);
    npRoof.rotation.z = 0.24;
    this.group.add(npRoof);

    // 2. Manicured green garden hedges flanking the left L-basin & behind glass
    const hedgeCoords: ReadonlyArray<[number, number, number, number, number]> = [
      [-11.8, 0.55, -2.5, 1.8, 7.6],
      [-8.4, 0.8, -8.2, 4.6, 2.2],
      [11.2, 0.65, -7.2, 3.6, 2.8],
      [12.5, 0.65, -1.8, 2.6, 4.2],
    ];
    for (const [hx, hy, hz, hw, hd] of hedgeCoords) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(hw, hy * 2, hd), hedgeMat);
      hedge.position.set(hx, hy, hz);
      this.group.add(hedge);
    }

    // 3. Slender pale-grey disc-top garden lamp posts (iconic in photo 1)
    const lampCoords: ReadonlyArray<[number, number]> = [
      [5.6, -1.6],
      [-11.4, -7.8],
      [11.4, -4.6],
    ];
    const poleGeo = this.track(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 12));
    const discGeo = this.track(new THREE.CylinderGeometry(0.75, 0.55, 0.16, 20));
    for (const [lx, lz] of lampCoords) {
      const pole = new THREE.Mesh(poleGeo, lampPoleMat);
      pole.position.set(lx, 2.9, lz);
      this.group.add(pole);

      const disc = new THREE.Mesh(discGeo, lampPoleMat);
      disc.position.set(lx, 5.82, lz);
      this.group.add(disc);

      const glow = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16)), this.lampLightMat);
      glow.position.set(lx, 5.71, lz);
      this.group.add(glow);
    }

    // 4. Royal palms & leafy park trees framing the garden
    const palmCoords: ReadonlyArray<[number, number, number]> = [
      [-10.2, -12.6, 8.8],
      [-12.2, -10.8, 7.6],
      [10.2, -10.2, 8.2],
      [13.4, -8.5, 7.4],
    ];
    const trunkGeo = this.track(new THREE.CylinderGeometry(0.16, 0.25, 1, 10));
    const frondGeo = this.track(new THREE.ConeGeometry(0.55, 3.2, 4));
    for (const [px, pz, h] of palmCoords) {
      const g = new THREE.Group();
      g.position.set(px, 0, pz);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.scale.set(1, h, 1);
      trunk.position.y = h * 0.5;
      g.add(trunk);
      for (let f = 0; f < 7; f++) {
        const ang = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(frondGeo, palmMat);
        frond.scale.set(1, 1, 0.22);
        frond.position.set(Math.cos(ang) * 1.15, h - 0.1, Math.sin(ang) * 1.15);
        frond.rotation.z = -Math.PI * 0.36;
        frond.rotation.y = -ang;
        g.add(frond);
      }
      this.group.add(g);
    }

    // Leafy park tree crowns in background
    const treeCoords: ReadonlyArray<[number, number, number]> = [
      [-16.5, -7.2, 2.2],
      [-14.2, -15.5, 2.6],
      [15.2, -13.5, 2.8],
      [18.2, -6.5, 2.4],
    ];
    for (const [tx, tz, r] of treeCoords) {
      const trunk = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.22, 0.3, 3.2, 8)), trunkMat);
      trunk.position.set(tx, 1.6, tz);
      this.group.add(trunk);

      const crown = new THREE.Mesh(this.track(new THREE.DodecahedronGeometry(r, 1)), hedgeMat);
      crown.position.set(tx, 4.1, tz);
      crown.scale.set(1.15, 0.85, 1.0);
      this.group.add(crown);
    }

    // 5. Distant Tung Chung residential towers & Novotel/Citygate backdrop
    const towers: ReadonlyArray<[number, number, number, number, number, string, string]> = [
      [-14.5, -36.0, 9.0, 32.0, 7.6, '#d0cec6', '#949894'],
      [-23.0, -39.0, 8.6, 36.0, 7.6, '#c8cec8', '#8a928e'],
      [12.5, -34.0, 10.5, 30.0, 8.2, '#b4bec4', '#7a8890'],
      [23.5, -38.0, 8.4, 34.0, 7.6, '#cfd1cb', '#90948e'],
    ];
    for (const [tx, tz, tw, th, td, dHex, tHex] of towers) {
      const dayTex = this.track(createHkTowerFacadeTexture(dHex, tHex, 0));
      const nightTex = this.track(createHkTowerFacadeTexture('#30363e', '#1e242c', 0.42));
      dayTex.repeat.set(1, Math.max(1.5, th / 18));
      nightTex.repeat.set(1, Math.max(1.5, th / 18));

      const mat = new THREE.MeshStandardMaterial({
        map: dayTex,
        roughness: 0.6,
        metalness: 0.1,
        emissive: '#22201c',
        emissiveIntensity: 0.0,
      });
      this.towerMats.push({ mat, dayMap: dayTex, nightMap: nightTex });

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), mat);
      mesh.position.set(tx, th * 0.5, tz);
      this.group.add(mesh);
    }

    // 6. Green Lantau foothills rising gently in far back-left
    const hills: ReadonlyArray<[number, number, number, number, number, string, string]> = [
      [-34.0, -48.0, 26.0, 15.0, 18.0, '#4f6d58', '#121b1a'],
      [-18.0, -56.0, 30.0, 19.0, 20.0, '#5a7766', '#101818'],
    ];
    for (const [hx, hz, rx, h, rz, dHex, nHex] of hills) {
      const dayColor = new THREE.Color(dHex);
      const nightColor = new THREE.Color(nHex);
      const mat = new THREE.MeshStandardMaterial({ color: dayColor.clone(), roughness: 0.92 });
      this.hillMats.push({ mat, dayColor, nightColor });
      const cone = new THREE.Mesh(this.track(new THREE.ConeGeometry(1, h, 7)), mat);
      cone.scale.set(rx, 1, rz);
      cone.position.set(hx, h * 0.45 - 0.5, hz);
      this.group.add(cone);
    }
  }

  applyDayFactor(df: number): void {
    this.dayFactor = df;
    const nightAmt = 1 - df;

    this.terraceMat.color.set(df > 0.5 ? '#d4b4a8' : '#5f4d46');
    this.sandstoneMat.color.set(df > 0.5 ? '#dfd0bc' : '#6c6256');
    this.glassWallMat.emissiveIntensity = THREE.MathUtils.lerp(0.42, 0.08, df);
    this.canopyMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 0.48, df);
    this.lampLightMat.emissiveIntensity = THREE.MathUtils.lerp(1.4, 0.05, df);

    for (const tm of this.towerMats) {
      const targetMap = df > 0.45 ? tm.dayMap : tm.nightMap;
      if (tm.mat.map !== targetMap) {
        tm.mat.map = targetMap;
        tm.mat.needsUpdate = true;
      }
      tm.mat.emissiveIntensity = df > 0.45 ? 0 : THREE.MathUtils.lerp(0.5, 0.14, df / 0.45);
    }

    for (const h of this.hillMats) {
      h.mat.color.lerpColors(h.nightColor, h.dayColor, df);
    }

    this.pavilionLight.intensity = 2.4 * nightAmt + 0.15;
    this.alcoveLight.intensity = 1.6 * nightAmt + 0.1;
  }

  update(_dt: number, _time: number, _energy: AudioEnergy, palette: PaletteSpec, totalFlow: number): void {
    const nightAmt = 1 - this.dayFactor;
    this.alcoveLight.color.set(palette.accent);
    this.alcoveLight.intensity = (0.85 + totalFlow * 1.4) * (0.12 + nightAmt * 0.88);
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
