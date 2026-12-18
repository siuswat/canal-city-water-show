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
 * Soft bright water droplet / aerated spray sprite texture (128x128).
 */
export function createWaterDropletTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(240, 252, 255, 0.88)');
  grad.addColorStop(0.62, 'rgba(190, 238, 255, 0.34)');
  grad.addColorStop(1, 'rgba(140, 210, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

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
    const cy = 220 + (Math.random() - 0.5) * 110;

    this.rings.push({
      x: cx,
      y: cy,
      radius: 12,
      maxRadius: 150 + strength * 120,
      color: colorHex,
      life: 0,
      maxLife: 0.85,
    });

    const count = Math.min(34, Math.floor(14 + strength * 18));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 95 + Math.random() * (220 * strength);
      this.bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        color: colorHex,
        size: 2.2 + Math.random() * 3.5,
      });
    }

    if (this.bursts.length > 260) {
      this.bursts.splice(0, this.bursts.length - 260);
    }
    if (this.rings.length > 20) {
      this.rings.splice(0, this.rings.length - 20);
    }
  }

  update(
    dt: number,
    time: number,
    beatPhase: number,
    energy: AudioEnergy,
    paletteColors: [string, string, string],
    combo: number,
    hype: number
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
      p.vy += 170 * dt;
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
    if (this.accumTime < 1 / 30) return;
    this.accumTime = 0;

    this.renderFrame(time, beatPhase, energy, paletteColors, combo, hype);
    this.texture.needsUpdate = true;
  }

  private renderFrame(
    time: number,
    beatPhase: number,
    energy: AudioEnergy,
    paletteColors: [string, string, string],
    combo: number,
    hype: number
  ): void {
    const ctx = this.ctx;
    const w = 1024;
    const h = 512;

    if (this.theme === 'off') {
      ctx.fillStyle = '#080c14';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const [c1, c2, c3] = paletteColors;
    const pulse = Math.pow(1 - beatPhase, 2) * (0.4 + energy.bass * 0.8);

    // Background architectural wash
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (this.theme === 'cyber') {
      bg.addColorStop(0, '#07111f');
      bg.addColorStop(0.55, '#0f2238');
      bg.addColorStop(1, '#1c1221');
    } else if (this.theme === 'aurora') {
      bg.addColorStop(0, '#050e19');
      bg.addColorStop(0.6, '#0b2230');
      bg.addColorStop(1, '#081523');
    } else if (this.theme === 'fireworks') {
      bg.addColorStop(0, '#060914');
      bg.addColorStop(0.7, '#11182b');
      bg.addColorStop(1, '#181320');
    } else {
      // hakata
      bg.addColorStop(0, '#0b1322');
      bg.addColorStop(0.55, '#191d30');
      bg.addColorStop(1, '#261816');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle glass grid overlay matching Grand Hyatt facade
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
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
      this.drawCyberTheme(ctx, w, h, time, pulse, energy, c1, c2, c3);
    } else if (this.theme === 'aurora') {
      this.drawAuroraTheme(ctx, w, h, time, pulse, energy, c1, c2, c3);
    } else if (this.theme === 'fireworks') {
      this.drawFireworksTheme(ctx, w, h, time, pulse, c1, c2, c3);
    } else {
      this.drawHakataTheme(ctx, w, h, time, pulse, energy, c1, c2, c3);
    }

    // Active expanding rings & sparks from fountain bursts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const alpha = Math.max(0, 1 - r.life / r.maxLife) * 0.65;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3 + (1 - r.life / r.maxLife) * 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.bursts) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Lower rhythmic equalizer arc along the canal roofline
    const bars = 48;
    const barW = w / bars;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < bars; i++) {
      const norm = i / (bars - 1);
      const wave =
        0.5 +
        0.5 * Math.sin(norm * Math.PI * 4 - time * 3.5) * Math.cos(norm * Math.PI * 2 + time * 1.4);
      const barH = 14 + (energy.bass * 65 + energy.mid * 45 + pulse * 45) * (0.35 + wave * 0.65);
      ctx.fillStyle = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      ctx.globalAlpha = 0.25 + hype * 0.3;
      ctx.fillRect(i * barW + 4, h - barH, barW - 8, barH);
    }
    ctx.restore();

    // Banner title or high-combo celebration text
    if (this.bannerTimer > 0 && this.bannerTitle) {
      const fade = Math.min(1, this.bannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(8, 12, 22, 0.52)';
      ctx.fillRect(140, 175, w - 280, 130);
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2;
      ctx.strokeRect(140, 175, w - 280, 130);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 44px "Outfit", sans-serif';
      ctx.fillText(this.bannerTitle, w / 2, 236);

      if (this.bannerSubtitle) {
        ctx.fillStyle = c1;
        ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(this.bannerSubtitle, w / 2, 278);
      }
      ctx.restore();
    } else if (combo >= 8) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.22 + Math.min(0.35, (combo - 8) * 0.02);
      ctx.fillStyle = c2;
      ctx.font = '700 32px "Outfit", sans-serif';
      ctx.fillText(`${combo}x HARMONY`, w / 2, 72);
      ctx.restore();
    }
  }

  private drawHakataTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    pulse: number,
    energy: AudioEnergy,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Central luminous Sun Plaza solar disc echo
    const sunR = 95 + pulse * 42 + energy.bass * 30;
    const sunGrad = ctx.createRadialGradient(w / 2, h * 0.44, 10, w / 2, h * 0.44, sunR * 1.9);
    sunGrad.addColorStop(0, c2);
    sunGrad.addColorStop(0.45, c3);
    sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.45 + pulse * 0.25;
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.44, sunR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Flowing Hakata river ribbons
    for (let layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      ctx.strokeStyle = layer % 2 === 0 ? c1 : c2;
      ctx.lineWidth = 3 + layer * 1.5;
      ctx.globalAlpha = 0.35 + pulse * 0.25;
      for (let x = 0; x <= w; x += 16) {
        const y =
          h * (0.42 + layer * 0.08) +
          Math.sin(x * 0.011 + time * (1.8 + layer * 0.35) + layer) * (28 + energy.mid * 36) +
          Math.cos(x * 0.021 - time * 1.3) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Concentric geometric Hakata-ori inspired diamond arcs
    ctx.strokeStyle = c2;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.25 + pulse * 0.2;
    for (let r = 80; r <= 320; r += 60) {
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.44, r + Math.sin(time * 2 + r * 0.02) * 10, 0, Math.PI * 2);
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
    energy: AudioEnergy,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Perspective horizon grid at lower third
    const horizon = h * 0.54;
    ctx.strokeStyle = c1;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.38;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 24, horizon);
      ctx.lineTo(w / 2 + i * 95, h);
      ctx.stroke();
    }

    const scroll = (time * 0.9) % 1;
    for (let r = 0; r < 7; r++) {
      const t = Math.pow((r + scroll) / 7, 1.8);
      const y = horizon + t * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Expanding cyber pulse rings & sweeping chevrons
    for (let k = 0; k < 4; k++) {
      const phase = ((time * 0.65 + k * 0.25) % 1);
      const rad = phase * 380;
      ctx.strokeStyle = k % 2 === 0 ? c2 : c1;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = (1 - phase) * (0.48 + pulse * 0.3);
      ctx.beginPath();
      ctx.arc(w / 2, horizon - 35, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Symmetrical kinetic light wings
    ctx.strokeStyle = c3;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.4 + energy.high * 0.45;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 5; i++) {
        const offset = ((time * 180 + i * 90) % 450);
        const x = w / 2 + s * (65 + offset);
        ctx.beginPath();
        ctx.moveTo(x, horizon - 120 - i * 16);
        ctx.lineTo(x + s * 45, horizon - 20);
        ctx.lineTo(x, horizon + 80 + i * 14);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawAuroraTheme(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number,
    pulse: number,
    energy: AudioEnergy,
    c1: string,
    c2: string,
    c3: string
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const colors = [c1, c2, c3];
    for (let band = 0; band < 3; band++) {
      const grad = ctx.createLinearGradient(0, 60, 0, h - 70);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, colors[band]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.22 + pulse * 0.14 + energy.mid * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.65);
      for (let x = 0; x <= w; x += 24) {
        const y =
          h * (0.28 + band * 0.08) +
          Math.sin(x * 0.007 + time * (0.8 + band * 0.25) + band * 1.4) * 58 +
          Math.cos(x * 0.014 - time * 0.6) * 26;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.78);
      ctx.closePath();
      ctx.fill();
    }

    // Soft floating starlight motes
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 97 + time * 14) % w);
      const sy = ((i * 53 + Math.sin(time + i) * 18) % (h * 0.7));
      ctx.globalAlpha = 0.2 + 0.3 * Math.abs(Math.sin(time * 1.8 + i));
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFireworksTheme(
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
    ctx.globalCompositeOperation = 'lighter';

    const centers = [0.22, 0.5, 0.78];
    const cols = [c1, c2, c3];
    for (let idx = 0; idx < centers.length; idx++) {
      const phase = ((time * 0.55 + idx * 0.33) % 1);
      const cx = w * centers[idx];
      const cy = h * (0.34 + (idx % 2) * 0.1);
      const maxR = 135 + pulse * 40;
      const r = maxR * Math.pow(phase, 0.65);
      const alpha = (1 - phase) * 0.68;

      ctx.strokeStyle = cols[idx];
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.5;
      const spokes = 18;
      for (let s = 0; s < spokes; s++) {
        const a = (s / spokes) * Math.PI * 2 + idx * 0.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
