import * as THREE from 'three';
import { AudioEnergy, ProjectionTheme } from '../types/fountain';

/**
 * Generates procedural Jon Jerde stucco / warm sandstone facade textures
 * with subtle horizontal stratification and stone mineral grain so surfaces
 * never appear flat or plastic.
 */
export function createStuccoTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal architectural stratification bands
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(255, 245, 225, 0.06)' : 'rgba(20, 12, 8, 0.08)';
    ctx.fillRect(0, y, 256, 3);
  }

  // Warm accent wash bands
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.05)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.03)');
  grad.addColorStop(1, 'rgba(255,240,210,0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Mineral stucco speckle (deterministic pseudo-random)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 2.5;
    ctx.fillStyle = rand() > 0.5 ? accentHex : 'rgba(18, 14, 10, 0.22)';
    ctx.globalAlpha = 0.08 + rand() * 0.12;
    ctx.fillRect(x, y, w, 1.5);
  }
  ctx.globalAlpha = 1;

  // Subtle vertical expansion joint seams
  ctx.fillStyle = 'rgba(20, 12, 8, 0.16)';
  ctx.fillRect(64, 0, 2, 256);
  ctx.fillRect(192, 0, 2, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dark granite & warm timber curved decking texture for Sun Plaza Stage and walkways.
 */
export function createStageDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252831';
  ctx.fillRect(0, 0, 512, 512);

  // Radial paving / tile joint grid
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x, 0, 2, 512);
  }

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(255,245,220,0.05)' : 'rgba(8,10,16,0.18)';
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Architectural glass curtain-wall texture for Grand Hyatt Fukuoka backdrop.
 */
export function createGlassFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#101826');
  grad.addColorStop(0.5, '#162234');
  grad.addColorStop(1, '#0d1420');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle lit hotel interior rooms behind glass
  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const cols = 16;
  const rows = 16;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand();
      if (lit > 0.68) {
        ctx.fillStyle = lit > 0.88 ? 'rgba(255, 208, 138, 0.24)' : 'rgba(130, 195, 235, 0.12)';
        ctx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
      }
    }
  }

  // Mullion grid lines
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 3;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, 512);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(512, r * ch);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 128x128 lacy aerated water-spray cluster texture (mist wisp + foam tufts + 24 crisp micro-droplets).
 */
export function createWaterDropletTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // 1. Faint off-center airy mist wisp (keeps clusters cohesive without creating solid white balls)
  const mistGrad = ctx.createRadialGradient(64, 64, 2, 64, 64, 42);
  mistGrad.addColorStop(0, 'rgba(240, 250, 255, 0.22)');
  mistGrad.addColorStop(0.5, 'rgba(220, 245, 255, 0.08)');
  mistGrad.addColorStop(1, 'rgba(200, 238, 255, 0.0)');
  ctx.fillStyle = mistGrad;
  ctx.beginPath();
  ctx.arc(64, 64, 42, 0, Math.PI * 2);
  ctx.fill();

  let seed = 82917;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 2. 6 soft tiny frothy foam tufts scattered within 4..28px of center
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.7;
    const dist = 4 + rand() * 24;
    const cx = 64 + Math.cos(ang) * dist;
    const cy = 64 + Math.sin(ang) * dist;
    const rad = 6 + rand() * 6;
    const tuftGrad = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad);
    tuftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    tuftGrad.addColorStop(0.6, 'rgba(235, 249, 255, 0.14)');
    tuftGrad.addColorStop(1, 'rgba(210, 242, 255, 0.0)');
    ctx.fillStyle = tuftGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 24 crisp glistening micro-droplets scattered organically within 4..52px (elongated scaleY=1.25)
  for (let i = 0; i < 24; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 4 + Math.sqrt(rand()) * 48;
    const cx = 64 + Math.cos(ang) * dist;
    const cy = 64 + Math.sin(ang) * dist;
    const rad = 1.4 + rand() * 2.4;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1.25);
    const dropGrad = ctx.createRadialGradient(0, 0, 0.2, 0, 0, rad);
    dropGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    dropGrad.addColorStop(0.55, 'rgba(230, 248, 255, 0.55)');
    dropGrad.addColorStop(1, 'rgba(200, 238, 255, 0.0)');
    ctx.fillStyle = dropGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface PulseRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

/**
 * Live 2,500-inch Canal Aqua Panorama 3D projection mapping renderer.
 * Draws onto a 1024x512 canvas and uploads to Three.js CanvasTexture (~30fps).
 */
export class AquaPanoramaRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;

  private theme: ProjectionTheme = 'hakata';
  private bursts: BurstParticle[] = [];
  private rings: PulseRing[] = [];
  private bannerTitle = '';
  private bannerSubtitle = '';
  private bannerTimer = 0;
  private accumTime = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.renderFrame(0, 0, { bass: 0.2, mid: 0.2, high: 0.1, overall: 0.2, bassOnset: false }, ['#38d4e8', '#f0ba59', '#e5784f'], 0, 0.35);
  }

  setTheme(theme: ProjectionTheme): void {
    this.theme = theme;
  }

  getTheme(): ProjectionTheme {
    return this.theme;
  }

  setBanner(title: string, subtitle = '', duration = 3.2): void {
    this.bannerTitle = title;
    this.bannerSubtitle = subtitle;
    this.bannerTimer = duration;
  }

  triggerBurst(normX: number, colorHex: string, strength = 1): void {
    if (this.theme === 'off') return;
    const cx = Math.max(0.08, Math.min(0.92, normX)) * 1024;
    const cy = 220 + (Math.random() - 0.5) * 90;

    this.rings.push({
      x: cx,
      y: cy,
      radius: 12,
      maxRadius: 75 + strength * 50,
      color: colorHex,
      life: 0,
      maxLife: 1.15,
    });

    const count = Math.min(8, Math.floor(4 + strength * 4));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 32 + Math.random() * (55 * strength);
      this.bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5,
        color: colorHex,
        size: 1.5 + Math.random() * 1.4,
      });
    }

    if (this.bursts.length > 64) {
      this.bursts.splice(0, this.bursts.length - 64);
    }
    if (this.rings.length > 8) {
      this.rings.splice(0, this.rings.length - 8);
    }
  }

  update(
    dt: number,
    time: number,
    beatPhase: number,
    energy: AudioEnergy,
    paletteColors: [string, string, string],
    _combo: number,
    _hype: number
  ): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const p = this.bursts[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 45 * dt;
      p.vx *= 0.985;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      r.radius = 12 + (r.maxRadius - 12) * (1 - Math.pow(1 - t, 3));
    }

    this.accumTime += dt;
    if (this.accumTime < 1 / 20) return;
    this.accumTime = 0;

    this.renderFrame(time, beatPhase, energy, paletteColors, 0, 0);
    this.texture.needsUpdate = true;
  }

  private renderFrame(
    time: number,
    beatPhase: number,
    energy: AudioEnergy,
    paletteColors: [string, string, string],
    _combo: number,
    _hype: number
  ): void {
    const ctx = this.ctx;
    const w = 1024;
    const h = 512;

    if (this.theme === 'off') {
      ctx.fillStyle = '#070b12';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const [c1, c2, c3] = paletteColors;
    const pulse = Math.pow(1 - beatPhase, 2) * (0.14 + energy.bass * 0.22);

    // Restful deep midnight architectural gradient wash
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (this.theme === 'cyber') {
      bg.addColorStop(0, '#060c17');
      bg.addColorStop(0.58, '#0b1628');
      bg.addColorStop(1, '#100f1c');
    } else if (this.theme === 'aurora') {
      bg.addColorStop(0, '#050c15');
      bg.addColorStop(0.6, '#091a26');
      bg.addColorStop(1, '#07111c');
    } else if (this.theme === 'fireworks') {
      bg.addColorStop(0, '#060912');
      bg.addColorStop(0.7, '#0e1422');
      bg.addColorStop(1, '#120f1a');
    } else {
      // hakata
      bg.addColorStop(0, '#09101c');
      bg.addColorStop(0.55, '#121726');
      bg.addColorStop(1, '#181316');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Very subtle glass mullion grid matching Grand Hyatt facade
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (this.theme === 'cyber') {
      this.drawCyberTheme(ctx, w, h, time, pulse, c1, c2, c3);
    } else if (this.theme === 'aurora') {
      this.drawAuroraTheme(ctx, w, h, time, pulse, c1, c2, c3);
    } else if (this.theme === 'fireworks') {
      this.drawFireworksTheme(ctx, w, h, time, pulse, c1, c2, c3);
    } else {
      this.drawHakataTheme(ctx, w, h, time, pulse, c1, c2, c3);
    }

    // Soft ripples & fading motes from fountain impacts (no harsh additive flash)
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const r of this.rings) {
      const alpha = Math.max(0, 1 - r.life / r.maxLife) * 0.22;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.bursts) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.28;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sleek, low-glare top toast bar for show section titles
    if (this.bannerTimer > 0 && this.bannerTitle) {
      const fade = Math.min(0.82, this.bannerTimer * 1.1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(6, 10, 18, 0.52)';
      ctx.fillRect(220, 26, w - 440, 64);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(220, 26, w - 440, 64);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f2fc';
      ctx.font = '600 22px "Outfit", sans-serif';
      ctx.fillText(this.bannerTitle, w / 2, 54);

      if (this.bannerSubtitle) {
        ctx.fillStyle = c1;
        ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(this.bannerSubtitle, w / 2, 76);
      }
      ctx.restore();
    }
  }

  private drawHakataTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    pulse: number,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // Soft warm radial ambient wash
    const sunR = 140 + pulse * 18;
    const sunGrad = ctx.createRadialGradient(w / 2, h * 0.48, 20, w / 2, h * 0.48, sunR * 2.1);
    sunGrad.addColorStop(0, c2);
    sunGrad.addColorStop(0.45, c3);
    sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.48, sunR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Two very slow, gently drifting Hakata silk wave ribbons
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      ctx.strokeStyle = layer === 0 ? c1 : c2;
      ctx.lineWidth = 2.5 + layer;
      ctx.globalAlpha = 0.14;
      for (let x = 0; x <= w; x += 24) {
        const y =
          h * (0.48 + layer * 0.1) +
          Math.sin(x * 0.008 + time * (0.28 + layer * 0.06) + layer) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCyberTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    pulse: number,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // Soft dark-indigo horizon ambient glow
    const horizon = h * 0.56;
    const horizGrad = ctx.createLinearGradient(0, horizon - 110, 0, h);
    horizGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    horizGrad.addColorStop(0.5, c1);
    horizGrad.addColorStop(1, c3);
    ctx.globalAlpha = 0.13 + pulse * 0.04;
    ctx.fillStyle = horizGrad;
    ctx.fillRect(0, horizon - 110, w, h - (horizon - 110));

    // Two slow gently breathing concentric halos (zero fast chevrons or treadmill scrolling)
    for (let k = 0; k < 2; k++) {
      const breathe = 0.5 + 0.5 * Math.sin(time * 0.18 + k * 1.5);
      const rad = 115 + k * 75 + breathe * 18;
      ctx.strokeStyle = k === 0 ? c2 : c1;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.09 + (1 - breathe) * 0.03;
      ctx.beginPath();
      ctx.arc(w / 2, horizon - 28, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle static horizontal architectural horizon accents
    ctx.strokeStyle = c1;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.1;
    for (const frac of [0.58, 0.72, 0.86]) {
      const y = h * frac;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, y);
      ctx.lineTo(w * 0.88, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawAuroraTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    pulse: number,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    const colors = [c1, c2, c3];
    for (let band = 0; band < 2; band++) {
      const grad = ctx.createLinearGradient(0, 70, 0, h - 70);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.5, colors[band]);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.11 + pulse * 0.02;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.65);
      for (let x = 0; x <= w; x += 32) {
        const y =
          h * (0.34 + band * 0.11) +
          Math.sin(x * 0.006 + time * (0.16 + band * 0.04) + band * 1.4) * 32;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.78);
      ctx.closePath();
      ctx.fill();
    }

    // 20 dim gently shimmering stars
    ctx.fillStyle = '#d8e8f8';
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 137 + 41) % (w - 40)) + 20;
      const sy = ((i * 73 + 29) % (h * 0.62)) + 24;
      ctx.globalAlpha = 0.08 + 0.1 * Math.abs(Math.sin(time * 0.38 + i * 0.9));
      ctx.beginPath();
      ctx.arc(sx, sy, 1.3 + (i % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFireworksTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    _pulse: number,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // 3 slow expanding soft pastel bokeh halos instead of busy bright starbursts
    const centers = [0.24, 0.5, 0.76];
    const cols = [c1, c2, c3];
    for (let idx = 0; idx < centers.length; idx++) {
      const phase = (time * 0.15 + idx * 0.33) % 1;
      const cx = w * centers[idx];
      const cy = h * (0.4 + (idx % 2) * 0.09);
      const r = 42 + phase * 95;
      const alpha = (1 - phase) * 0.16;

      const halo = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
      halo.addColorStop(0, 'rgba(0, 0, 0, 0)');
      halo.addColorStop(0.75, cols[idx]);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.globalAlpha = alpha;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = cols[idx];
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
