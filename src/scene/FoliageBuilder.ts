import * as THREE from 'three';

interface SwayTarget {
  obj: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  amp: number;
  speed: number;
  phase: number;
}

function seededRand(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createLeafClusterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rand = seededRand(90210);

  // Draw organic layered cluster of 28 sunlit & shaded botanical leaves
  for (let i = 0; i < 28; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 68;
    const cx = size * 0.5 + Math.cos(ang) * dist;
    const cy = size * 0.5 + Math.sin(ang) * dist;
    const rx = 20 + rand() * 14;
    const ry = 36 + rand() * 20;
    const rot = ang + (rand() - 0.5) * 1.1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    const depth = i / 28;
    const r = Math.floor(42 + depth * 46 + rand() * 16);
    const g = Math.floor(86 + depth * 72 + rand() * 20);
    const b = Math.floor(38 + depth * 28 + rand() * 10);

    const grad = ctx.createLinearGradient(0, -ry, 0, ry);
    grad.addColorStop(0, `rgba(${Math.min(255, r + 26)},${Math.min(255, g + 30)},${b + 10},1)`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(1, `rgba(${Math.max(12, r - 18)},${Math.max(24, g - 26)},${Math.max(10, b - 12)},1)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.bezierCurveTo(rx * 1.15, -ry * 0.35, rx * 0.95, ry * 0.55, 0, ry);
    ctx.bezierCurveTo(-rx * 0.95, ry * 0.55, -rx * 1.15, -ry * 0.35, 0, -ry);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, r + 42)},${Math.min(255, g + 48)},${b + 20},0.42)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -ry * 0.8);
    ctx.lineTo(0, ry * 0.82);
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPalmFrondTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Tapered central rachis stem (bottom y = h -> tip y = 16)
  ctx.strokeStyle = '#4c7a38';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 18);
  ctx.stroke();

  // 28 pairs of arching feathery pinnate leaflets
  const pairs = 28;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 base -> 1 tip
    const y = h - 32 - t * (h - 58);
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 108 + 16 * (1 - t);
    const shade = 0.78 + 0.34 * t;

    for (const side of [-1, 1]) {
      const r = Math.floor(48 * shade + (i % 3) * 6);
      const g = Math.floor(108 * shade + (i % 2) * 12);
      const b = Math.floor(42 * shade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y);
      ctx.quadraticCurveTo(
        w * 0.5 + side * span * 0.55,
        y - 16 - (1 - t) * 10,
        w * 0.5 + side * span,
        y - 4 + t * -14
      );
      ctx.quadraticCurveTo(
        w * 0.5 + side * span * 0.52,
        y + 5,
        w * 0.5,
        y + 7
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBarkTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(4411);

  ctx.fillStyle = '#5c4b3c';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 60; i++) {
    const x = rand() * w;
    const vw = 2 + rand() * 5;
    const shade = rand() < 0.5 ? '#433529' : '#705c4a';
    ctx.fillStyle = shade;
    ctx.fillRect(x, 0, vw, h);
  }

  // Subtle horizontal bark rings (also adds realism on palm trunks)
  for (let y = 0; y < h; y += 14) {
    ctx.fillStyle = 'rgba(32,24,18,0.22)';
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createArchedFrondGeometry(length = 3.2, width = 1.45): THREE.BufferGeometry {
  const segs = 6;
  const geo = new THREE.PlaneGeometry(width, length, 2, segs);
  geo.translate(0, length * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length; // 0 base -> 1 tip
    // Natural royal palm upward arch tapering down into a gentle droop at the tip
    const zCurve = Math.sin(t * Math.PI * 0.78) * 1.45 + t * t * 0.75;
    const yCurve = t * 1.95 - t * t * 1.65;
    // Slight V-fold along frond centerline for sculptural 3D light catch
    const vFold = -Math.abs(x) * 0.14;
    pos.setXYZ(i, x, yCurve + vFold, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reusable procedural foliage builder creating lush, airy alpha-cutout broadleaf trees,
 * tiered conifers, curved Royal Palms with arching pinnate fronds, and organic pergola vines.
 */
export class FoliageSystem {
  private readonly leafTex: THREE.CanvasTexture;
  private readonly palmTex: THREE.CanvasTexture;
  private readonly barkTex: THREE.CanvasTexture;
  private readonly leafCardGeo: THREE.BufferGeometry;
  private readonly frondGeo: THREE.BufferGeometry;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly palmTrunkMat: THREE.MeshStandardMaterial;
  private readonly crownShaftMat: THREE.MeshStandardMaterial;
  private readonly leafMats: THREE.MeshStandardMaterial[];
  private readonly palmFrondMat: THREE.MeshStandardMaterial;
  private readonly coreCanopyMat: THREE.MeshStandardMaterial;
  private readonly coniferMats: THREE.MeshStandardMaterial[];
  private readonly swayTargets: SwayTarget[] = [];
  private readonly extraDisposables: { dispose: () => void }[] = [];

  constructor() {
    this.leafTex = createLeafClusterTexture();
    this.palmTex = createPalmFrondTexture();
    this.barkTex = createBarkTexture();

    this.leafCardGeo = new THREE.PlaneGeometry(1.0, 1.0);
    this.frondGeo = createArchedFrondGeometry(3.25, 1.55);

    this.barkMat = new THREE.MeshStandardMaterial({
      map: this.barkTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.palmTrunkMat = new THREE.MeshStandardMaterial({
      map: this.barkTex,
      color: '#a3998b',
      roughness: 0.88,
      metalness: 0.02,
    });
    this.crownShaftMat = new THREE.MeshStandardMaterial({
      color: '#4c7c3e',
      roughness: 0.65,
      metalness: 0.04,
    });
    this.coreCanopyMat = new THREE.MeshStandardMaterial({
      color: '#254524',
      roughness: 0.95,
      metalness: 0.0,
    });

    const tints = ['#629848', '#487d38', '#33612e', '#74a852'];
    this.leafMats = tints.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          map: this.leafTex,
          color: hex,
          alphaTest: 0.44,
          side: THREE.DoubleSide,
          roughness: 0.78,
          metalness: 0.02,
        })
    );

    this.palmFrondMat = new THREE.MeshStandardMaterial({
      map: this.palmTex,
      color: '#b8d8a8',
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.68,
      metalness: 0.03,
    });

    this.coniferMats = [
      new THREE.MeshStandardMaterial({ color: '#264a2b', roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: '#315c34', roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#3a6a3c', roughness: 0.86 }),
    ];
  }

  createBroadleafTree(x: number, z: number, height: number, radius: number, seed: number): THREE.Group {
    const rand = seededRand(seed);
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Tapered bark trunk
    const trunkH = height * 0.56;
    const trunkGeo = new THREE.CylinderGeometry(0.2 * (radius / 4), 0.36 * (radius / 4), trunkH, 9);
    this.extraDisposables.push(trunkGeo);
    const trunk = new THREE.Mesh(trunkGeo, this.barkMat);
    trunk.position.y = trunkH * 0.5;
    trunk.rotation.z = (rand() - 0.5) * 0.05;
    group.add(trunk);

    // 4 visible primary boughs branching into the canopy
    const branchGeo = new THREE.CylinderGeometry(0.08 * (radius / 4), 0.16 * (radius / 4), radius * 0.72, 6);
    this.extraDisposables.push(branchGeo);
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + rand() * 0.5;
      const br = new THREE.Mesh(branchGeo, this.barkMat);
      br.position.set(Math.cos(ang) * radius * 0.2, trunkH + radius * 0.12, Math.sin(ang) * radius * 0.2);
      br.rotation.z = -Math.cos(ang) * 0.62;
      br.rotation.x = Math.sin(ang) * 0.62;
      group.add(br);
    }

    // Swayable multi-layered foliage crown
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, height * 0.66, 0);

    // Compact dark inner volume gives authentic interior self-shadow depth
    const coreGeo = new THREE.DodecahedronGeometry(radius * 0.52, 1);
    this.extraDisposables.push(coreGeo);
    const core = new THREE.Mesh(coreGeo, this.coreCanopyMat);
    core.scale.set(1.0, 0.72, 0.94);
    crownGroup.add(core);

    // 32 overlapping alpha-cutout leaf-cluster cards catching sunlight at varied angles
    const cardCount = 32;
    for (let i = 0; i < cardCount; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / cardCount));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + rand() * 0.4;
      const dist = radius * (0.58 + rand() * 0.36);

      const cx = Math.sin(phi) * Math.cos(theta) * dist;
      const cy = Math.cos(phi) * dist * 0.72 + (rand() - 0.5) * 0.4;
      const cz = Math.sin(phi) * Math.sin(theta) * dist;

      // Top cards get sunlit olive-lime tint; lower cards get deeper forest green
      const matIdx = cy > radius * 0.22 ? (rand() < 0.5 ? 3 : 0) : cy < -radius * 0.18 ? 2 : 1;
      const card = new THREE.Mesh(this.leafCardGeo, this.leafMats[matIdx]);
      const cardScale = radius * (0.58 + rand() * 0.32);
      card.scale.setScalar(cardScale);
      card.position.set(cx, cy, cz);
      card.rotation.set(
        (rand() - 0.5) * 1.4,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 1.4
      );
      crownGroup.add(card);
    }

    group.add(crownGroup);
    this.swayTargets.push({
      obj: crownGroup,
      baseRotX: 0,
      baseRotZ: 0,
      amp: 0.018,
      speed: 0.9 + rand() * 0.4,
      phase: seed * 0.7,
    });
    return group;
  }

  createConiferTree(x: number, z: number, height: number, radius: number): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.3, height * 0.65, 8);
    this.extraDisposables.push(trunkGeo);
    const trunk = new THREE.Mesh(trunkGeo, this.barkMat);
    trunk.position.y = height * 0.32;
    group.add(trunk);

    const crownGroup = new THREE.Group();
    const tiers = 6;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const r = radius * (1.0 - frac * 0.72);
      const h = (height * 0.32) * (1.0 - frac * 0.22);
      const geo = new THREE.ConeGeometry(r, h, 9);
      this.extraDisposables.push(geo);
      const mesh = new THREE.Mesh(geo, this.coniferMats[t % this.coniferMats.length]);
      mesh.position.y = height * 0.22 + frac * (height * 0.68);
      mesh.rotation.y = t * 0.62;
      crownGroup.add(mesh);
    }
    group.add(crownGroup);

    this.swayTargets.push({
      obj: crownGroup,
      baseRotX: 0,
      baseRotZ: 0,
      amp: 0.014,
      speed: 0.78,
      phase: x * 0.31 + z * 0.19,
    });
    return group;
  }

  createRoyalPalm(x: number, z: number, height: number, seed: number): THREE.Group {
    const rand = seededRand(seed);
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Subtle organic curve along the palm trunk (5 stacked segments)
    const segs = 5;
    const curveX = (rand() - 0.5) * 0.55;
    const curveZ = (rand() - 0.5) * 0.55;
    const shaftH = height - 1.3;
    let topX = 0;
    let topZ = 0;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const x0 = Math.sin(t0 * Math.PI * 0.65) * curveX;
      const z0 = Math.sin(t0 * Math.PI * 0.65) * curveZ;
      const x1 = Math.sin(t1 * Math.PI * 0.65) * curveX;
      const z1 = Math.sin(t1 * Math.PI * 0.65) * curveZ;
      const rBot = 0.29 - t0 * 0.09;
      const rTop = 0.29 - t1 * 0.09;
      const segH = shaftH / segs + 0.06;
      const geo = new THREE.CylinderGeometry(rTop, rBot, segH, 10);
      this.extraDisposables.push(geo);
      const seg = new THREE.Mesh(geo, this.palmTrunkMat);
      seg.position.set((x0 + x1) * 0.5, (t0 + t1) * 0.5 * shaftH, (z0 + z1) * 0.5);
      seg.rotation.z = -(x1 - x0) / segH;
      seg.rotation.x = (z1 - z0) / segH;
      group.add(seg);
      topX = x1;
      topZ = z1;
    }

    // Smooth glossy green Royal Palm crownshaft
    const shaftGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.35, 10);
    this.extraDisposables.push(shaftGeo);
    const crownShaft = new THREE.Mesh(shaftGeo, this.crownShaftMat);
    crownShaft.position.set(topX, shaftH + 0.58, topZ);
    group.add(crownShaft);

    // 15 gracefully arching feathery pinnate fronds in 2 crown rings
    const crownGroup = new THREE.Group();
    crownGroup.position.set(topX, shaftH + 1.15, topZ);

    for (let f = 0; f < 15; f++) {
      const upper = f >= 9;
      const countInRing = upper ? 6 : 9;
      const localIdx = upper ? f - 9 : f;
      const ang = (localIdx / countInRing) * Math.PI * 2 + (upper ? 0.52 : 0) + rand() * 0.15;

      const pivot = new THREE.Group();
      pivot.rotation.y = ang;
      const frond = new THREE.Mesh(this.frondGeo, this.palmFrondMat);
      const fScale = upper ? 0.78 + rand() * 0.14 : 0.96 + rand() * 0.22;
      frond.scale.set(fScale, fScale, fScale);
      const basePitch = upper ? -0.35 : 0.16;
      frond.rotation.x = basePitch + (rand() - 0.5) * 0.12;
      pivot.add(frond);
      crownGroup.add(pivot);

      this.swayTargets.push({
        obj: frond,
        baseRotX: frond.rotation.x,
        baseRotZ: 0,
        amp: 0.045,
        speed: 1.3 + rand() * 0.45,
        phase: seed + f * 0.63,
      });
    }

    group.add(crownGroup);
    return group;
  }

  createVineCluster(width: number, depth: number, seed: number): THREE.Group {
    const rand = seededRand(seed);
    const group = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const card = new THREE.Mesh(this.leafCardGeo, this.leafMats[i % this.leafMats.length]);
      card.scale.set(width * (0.62 + rand() * 0.35), depth * (0.68 + rand() * 0.38), 1);
      card.position.set(
        (rand() - 0.5) * width * 0.55,
        (rand() - 0.5) * 0.28,
        (rand() - 0.5) * depth * 0.55
      );
      card.rotation.set(
        -Math.PI * 0.5 + (rand() - 0.5) * 0.55,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.45
      );
      group.add(card);
    }
    return group;
  }

  update(time: number): void {
    for (let i = 0; i < this.swayTargets.length; i++) {
      const t = this.swayTargets[i];
      t.obj.rotation.x = t.baseRotX + Math.sin(time * t.speed + t.phase) * t.amp;
      t.obj.rotation.z = t.baseRotZ + Math.cos(time * t.speed * 0.8 + t.phase * 1.3) * t.amp * 0.85;
    }
  }

  dispose(): void {
    this.leafTex.dispose();
    this.palmTex.dispose();
    this.barkTex.dispose();
    this.leafCardGeo.dispose();
    this.frondGeo.dispose();
    this.barkMat.dispose();
    this.palmTrunkMat.dispose();
    this.crownShaftMat.dispose();
    this.coreCanopyMat.dispose();
    this.palmFrondMat.dispose();
    for (const m of this.leafMats) m.dispose();
    for (const m of this.coniferMats) m.dispose();
    for (const d of this.extraDisposables) d.dispose();
  }
}
