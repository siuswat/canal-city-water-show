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

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

function makeSeededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finishCanvasTexture(canvas: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Grand Hyatt Fukuoka podium flank facade (one 6.6m-wide tile, y = -1m .. 20.2m).
 * Dark brown brick canal level, mauve/brown horizontally banded stucco floors with
 * small dark punched windows, beige floor slab bands and a 4F ribbon window band.
 */
export function createHyattPodiumTextures(): FacadeTextureSet {
  const W = 512;
  const H = 1024;
  const pxPerM = H / 21.2;
  const tileW = 6.6;
  const pxPerMx = W / tileW;
  const Y = (ym: number) => H - (ym + 1) * pxPerM;
  const X = (xm: number) => xm * pxPerMx;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const e = document.createElement('canvas');
  e.width = W;
  e.height = H;
  const ectx = e.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  const rand = makeSeededRand(2025);
  const band = (y0: number, y1: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, Y(y1), W, Y(y0) - Y(y1));
  };

  // Mauve stucco base for upper floors
  band(5.1, 20.2, '#ab8d83');
  // Signature alternating darker brown horizontal stripes
  for (let ym = 5.7; ym < 15.6; ym += 0.95) {
    band(ym, ym + 0.36, '#86665d');
  }
  // Beige floor slab bands
  band(4.95, 5.7, '#d4bfae');
  band(10.25, 10.95, '#d8c3b2');
  band(15.45, 16.15, '#dcc8b7');
  // 4F pale banded parapet-level floor with dark ribbon window
  band(16.15, 20.2, '#c8ae9f');
  band(18.95, 19.35, '#a88c7e');
  band(17.25, 18.75, '#1e252c');
  ctx.fillStyle = 'rgba(150, 185, 205, 0.18)';
  ctx.fillRect(0, Y(18.75), W, (Y(17.25) - Y(18.75)) * 0.4);
  ctx.fillStyle = '#6e5a52';
  for (let xm = 0; xm < tileW; xm += 0.82) {
    ctx.fillRect(X(xm), Y(18.75), 3, Y(17.25) - Y(18.75));
  }
  for (let xm = 0.4; xm < tileW; xm += 0.82) {
    if (rand() > 0.55) {
      ectx.fillStyle = rand() > 0.5 ? 'rgba(255, 206, 140, 0.75)' : 'rgba(190, 215, 240, 0.45)';
      ectx.fillRect(X(xm) - 18, Y(18.6), 36, Y(17.4) - Y(18.6));
    }
  }

  // Canal level: dark brown brick
  band(-1, 4.95, '#5b4139');
  ctx.strokeStyle = 'rgba(15, 9, 7, 0.55)';
  ctx.lineWidth = 1;
  for (let ym = -1; ym < 4.95; ym += 0.18) {
    ctx.beginPath();
    ctx.moveTo(0, Y(ym));
    ctx.lineTo(W, Y(ym));
    ctx.stroke();
    const offset = Math.round((ym + 1) / 0.18) % 2 === 0 ? 0 : 0.21;
    for (let xm = offset; xm < tileW; xm += 0.42) {
      ctx.beginPath();
      ctx.moveTo(X(xm), Y(ym));
      ctx.lineTo(X(xm), Y(ym + 0.18));
      ctx.stroke();
    }
  }
  // Canal-level restaurant / shop windows (warm at night)
  for (const wx of [0.55, 3.85]) {
    ctx.fillStyle = '#161b21';
    ctx.fillRect(X(wx), Y(4.35), X(2.2), Y(1.1) - Y(4.35));
    ctx.fillStyle = 'rgba(255, 196, 120, 0.14)';
    ctx.fillRect(X(wx), Y(2.6), X(2.2), Y(1.1) - Y(2.6));
    ctx.fillStyle = '#2c2420';
    ctx.fillRect(X(wx + 1.1) - 2, Y(4.35), 4, Y(1.1) - Y(4.35));
    ectx.fillStyle = 'rgba(255, 196, 120, 0.92)';
    ectx.fillRect(X(wx) + 4, Y(4.2), X(2.2) - 8, Y(1.2) - Y(4.2));
  }

  // 2F / 3F punched windows: tall narrow window + pair of small squares per tile
  for (const [f0, f1] of [
    [5.7, 10.25],
    [10.95, 15.45],
  ]) {
    const mid = (f0 + f1) * 0.5;
    const tall = [X(1.0), Y(f1 - 0.55), X(0.85), Y(f0 + 0.55) - Y(f1 - 0.55)] as const;
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(...tall);
    ctx.fillStyle = 'rgba(160, 190, 210, 0.22)';
    ctx.fillRect(tall[0], tall[1], tall[2], tall[3] * 0.35);
    ctx.fillStyle = '#c4ad9c';
    ctx.fillRect(tall[0] - 4, tall[1] + tall[3], tall[2] + 8, 5);
    if (rand() > 0.35) {
      ectx.fillStyle = 'rgba(255, 200, 135, 0.7)';
      ectx.fillRect(tall[0] + 3, tall[1] + 3, tall[2] - 6, tall[3] - 6);
    }
    for (const sx of [3.6, 4.55]) {
      const sq = [X(sx), Y(mid + 0.45), X(0.72), Y(mid - 0.45) - Y(mid + 0.45)] as const;
      ctx.fillStyle = '#1a1e24';
      ctx.fillRect(...sq);
      ctx.fillStyle = 'rgba(150, 180, 200, 0.2)';
      ctx.fillRect(sq[0], sq[1], sq[2], sq[3] * 0.4);
      if (rand() > 0.5) {
        ectx.fillStyle = 'rgba(255, 210, 150, 0.6)';
        ectx.fillRect(sq[0] + 3, sq[1] + 3, sq[2] - 6, sq[3] - 6);
      }
    }
  }

  // Weathering speckle
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 235, 220, 0.05)' : 'rgba(20, 10, 8, 0.07)';
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 2, 1);
  }

  return { map: finishCanvasTexture(c), emissiveMap: finishCanvasTexture(e) };
}

/**
 * Convex central glass bay of the Grand Hyatt podium (19.2m x 16.8m, y = -1m .. 15.8m):
 * dark stone plinth, warm-lit canal-level restaurant, 2F/3F glass curtain walls and 3F balcony band.
 */
export function createHyattBayTextures(): FacadeTextureSet {
  const W = 1024;
  const H = 1024;
  const spanW = 19.2;
  const spanH = 16.8;
  const X = (xm: number) => (xm / spanW) * W;
  const Y = (ym: number) => H - ((ym + 1) / spanH) * H;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const e = document.createElement('canvas');
  e.width = W;
  e.height = H;
  const ectx = e.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  const rand = makeSeededRand(77);

  const band = (y0: number, y1: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, Y(y1), W, Y(y0) - Y(y1));
  };
  const glass = (y0: number, y1: number, top: string, bottom: string, mullion: number) => {
    const g = ctx.createLinearGradient(0, Y(y1), 0, Y(y0));
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, Y(y1), W, Y(y0) - Y(y1));
    ctx.fillStyle = '#0c1014';
    for (let xm = 0; xm <= spanW; xm += mullion) {
      ctx.fillRect(X(xm) - 2, Y(y1), 4, Y(y0) - Y(y1));
    }
  };

  band(-1, 1.2, '#3a2c27');
  glass(1.2, 5.0, '#2a2622', '#141516', 1.6);
  ctx.fillStyle = '#0c1014';
  ctx.fillRect(0, Y(4.25), W, 4);
  band(5.0, 5.8, '#2a2e33');
  band(5.65, 5.8, '#8c8f92');
  glass(5.8, 10.3, '#7f909c', '#2e3c46', 1.2);
  ctx.fillStyle = '#0c1014';
  ctx.fillRect(0, Y(8.3), W, 3);
  band(10.3, 11.0, '#2a2e33');
  band(11.0, 12.05, '#262c33');
  band(11.95, 12.1, '#bca896');
  glass(12.1, 15.4, '#7d8e9a', '#2f3d47', 1.2);
  band(15.4, 15.8, '#c9b6a4');

  // Warm canal-level restaurant interior: pendant lamps, tables & diners
  ectx.fillStyle = 'rgba(255, 205, 140, 0.85)';
  ectx.fillRect(0, Y(4.2), W, Y(1.3) - Y(4.2));
  for (let i = 0; i < 70; i++) {
    const lx = rand() * W;
    const ly = Y(3.2 + rand() * 0.9);
    ectx.fillStyle = 'rgba(255, 236, 190, 0.95)';
    ectx.fillRect(lx, ly, 5, 5);
    ctx.fillStyle = 'rgba(255, 215, 150, 0.28)';
    ctx.fillRect(lx, ly, 5, 5);
  }
  for (let i = 0; i < 46; i++) {
    const tx = rand() * W;
    ctx.fillStyle = 'rgba(10, 8, 6, 0.55)';
    ctx.fillRect(tx, Y(2.2), 18 + rand() * 12, Y(1.3) - Y(2.2));
    ectx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ectx.fillRect(tx, Y(2.2), 18, Y(1.3) - Y(2.2));
  }
  // Upper floor lit hotel lounge / ballroom panels
  for (const [y0, y1] of [
    [6.0, 10.1],
    [12.3, 15.2],
  ]) {
    for (let xm = 0; xm < spanW; xm += 1.2) {
      const r = rand();
      if (r > 0.42) {
        ectx.fillStyle = r > 0.8 ? 'rgba(255, 214, 156, 0.75)' : 'rgba(255, 190, 120, 0.45)';
        ectx.fillRect(X(xm) + 4, Y(y1), X(1.2) - 8, Y(y0) - Y(y1));
      }
    }
  }

  return { map: finishCanvasTexture(c), emissiveMap: finishCanvasTexture(e) };
}

/** Pale mauve roof-terrace parapet wall with dark brown horizontal stripes (6.6m x 3.2m tile). */
export function createHyattParapetTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b99d92';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#7e5f55';
  ctx.fillRect(0, 34, W, 12);
  ctx.fillRect(0, 76, W, 12);
  ctx.fillRect(0, 118, W, 10);
  ctx.fillStyle = '#c8b2a4';
  ctx.fillRect(0, 0, W, 10);
  ctx.fillStyle = 'rgba(20, 10, 8, 0.35)';
  ctx.fillRect(0, 10, W, 4);
  const rand = makeSeededRand(512);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 240, 225, 0.06)' : 'rgba(20, 10, 8, 0.08)';
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 2, 1);
  }
  return finishCanvasTexture(c);
}

/** Alpha-tested black steel baluster railing (1.2m x 1.2m tile). */
export function createRailingTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, 9);
  ctx.fillRect(0, H - 10, W, 10);
  for (let x = 2; x < W; x += 11) {
    ctx.fillRect(x, 0, 4, H);
  }
  return finishCanvasTexture(c, false);
}

/**
 * Salmon-pink Grand Hyatt Fukuoka hotel tower facade (7.2m x 9m tile = 4 bays x 3 floors)
 * with pale blue-glass punched windows and randomly lit guest rooms at night.
 */
export function createHotelTowerTextures(): FacadeTextureSet {
  const W = 512;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const e = document.createElement('canvas');
  e.width = W;
  e.height = H;
  const ectx = e.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);
  const rand = makeSeededRand(4096);

  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#e2a097');
  g.addColorStop(0.5, '#eaaca2');
  g.addColorStop(1, '#df9c93');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const bayW = W / 4;
  const floorH = H / 3;
  for (let f = 0; f < 3; f++) {
    ctx.fillStyle = 'rgba(150, 80, 72, 0.18)';
    ctx.fillRect(0, f * floorH + floorH - 10, W, 6);
    for (let b = 0; b < 4; b++) {
      const wx = b * bayW + bayW * 0.22;
      const wy = f * floorH + floorH * 0.22;
      const ww = bayW * 0.56;
      const wh = floorH * 0.5;
      ctx.fillStyle = '#f4e6de';
      ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      wg.addColorStop(0, '#c9e3ef');
      wg.addColorStop(1, '#8fb6c9');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#d9cfc8';
      ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      const r = rand();
      if (r > 0.45) {
        ectx.fillStyle = r > 0.85 ? 'rgba(200, 225, 255, 0.55)' : 'rgba(255, 205, 140, 0.8)';
        ectx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
      }
    }
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 245, 240, 0.06)' : 'rgba(120, 60, 50, 0.06)';
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 2, 1);
  }
  return { map: finishCanvasTexture(c), emissiveMap: finishCanvasTexture(e) };
}

/** Stacked horizontal louver texture for the hotel tower's central service core. */
export function createLouverTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = '#e4ddd6';
    ctx.fillRect(0, y, W, 10);
    ctx.fillStyle = '#6f6763';
    ctx.fillRect(0, y + 10, W, 6);
  }
  return finishCanvasTexture(c);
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

/**
 * Polished light/mid-grey granite slab tiling for Sha Tin NTP Sky Garden dry-deck splash plaza.
 */
export function createGranitePlazaTexture(repeatX = 6, repeatY = 3): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const shades = ['#9298a1', '#9ea4ac', '#8b919a', '#a4aab3', '#969ca5'];

  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      const shade = shades[(gx * 3 + gy * 7) % shades.length];
      ctx.fillStyle = shade;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);

      // Subtle diagonal polish sheen
      const sheen = ctx.createLinearGradient(gx * step, gy * step, (gx + 1) * step, (gy + 1) * step);
      sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(20,26,34,0.07)');
      ctx.fillStyle = sheen;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
    }
  }

  // Fine mineral granite speckle
  for (let i = 0; i < 4200; i++) {
    const px = (i * 197 + 31) % size;
    const py = (i * 313 + 73) % size;
    const light = i % 3 === 0;
    ctx.fillStyle = light ? 'rgba(235,240,248,0.13)' : 'rgba(35,40,48,0.12)';
    ctx.fillRect(px, py, (i % 2) + 1, 1);
  }

  // Crisp recessed slab joints
  ctx.strokeStyle = 'rgba(28,33,40,0.68)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Subtle stainless drain slot hint along horizontal center seam
  ctx.fillStyle = 'rgba(210,218,226,0.22)';
  ctx.fillRect(0, size * 0.5 - 1, size, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Seamless Hong Kong residential high-rise facade texture (Sha Tin blocks seen behind NTP Sky Garden).
 */
export function createHkTowerFacadeTexture(
  baseHex = '#b8a48c',
  trimHex = '#8d7a64',
  litRatio = 0.0
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Vertical recessed structural piers / light-well shadow stripes
  const cols = 8;
  const rows = 16;
  const cw = w / cols;
  const rh = h / rows;

  for (let c = 0; c < cols; c++) {
    const isWell = c === 2 || c === 5;
    if (isWell) {
      ctx.fillStyle = 'rgba(25,20,16,0.22)';
      ctx.fillRect(c * cw, 0, cw, h);
    }
    ctx.fillStyle = trimHex;
    ctx.globalAlpha = 0.24;
    ctx.fillRect(c * cw, 0, 4, h);
    ctx.globalAlpha = 1;
  }

  // Floors, AC ledges, and regular HK residential window bays
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    // Horizontal slab band
    ctx.fillStyle = 'rgba(40,32,26,0.18)';
    ctx.fillRect(0, y, w, 3);

    for (let c = 0; c < cols; c++) {
      const wx = c * cw + 9;
      const wy = y + 7;
      const ww = cw - 18;
      const wh = rh - 14;

      const hash = ((r * 73 + c * 151) % 100) / 100;
      if (litRatio > 0 && hash < litRatio) {
        ctx.fillStyle = hash < litRatio * 0.45 ? '#ffe1a6' : '#ffd080';
      } else {
        ctx.fillStyle = hash > 0.65 ? '#262d36' : '#1d242d';
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Center mullion
      ctx.fillStyle = 'rgba(180,170,156,0.35)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);

      // Window sill / AC unit housing box
      ctx.fillStyle = 'rgba(65,56,48,0.45)';
      ctx.fillRect(wx + 2, wy + wh, ww - 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Grey-green square granite paver tiling for Tung Chung Citygate Outlets (Kinetica) dry-deck plaza.
 */
export function createTungChungPaverTexture(repeatX = 10, repeatY = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f7774';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const shades = ['#7d8580', '#767f7a', '#838b86', '#727a76', '#7a827d'];

  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      ctx.fillStyle = shades[(gx * 5 + gy * 3) % shades.length];
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);

      // Subtle wet stone mineral sheen across each slab
      const grad = ctx.createLinearGradient(gx * step, gy * step, (gx + 1) * step, (gy + 1) * step);
      grad.addColorStop(0, 'rgba(220, 232, 224, 0.08)');
      grad.addColorStop(0.55, 'rgba(120, 130, 126, 0.0)');
      grad.addColorStop(1, 'rgba(24, 30, 28, 0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }

  // Fine basalt/granite speckle
  for (let i = 0; i < 4200; i++) {
    const px = (i * 211 + 17) % size;
    const py = (i * 349 + 53) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(225,235,228,0.12)' : 'rgba(28,34,32,0.15)';
    ctx.fillRect(px, py, (i % 2) + 1, 1);
  }

  // Crisp charcoal drainage grout grid
  ctx.strokeStyle = 'rgba(24, 28, 26, 0.85)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp circular Hong Kong MTR burgundy-red logo mounted on light-grey concrete station cladding.
 */
export function createMtrLogoTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c9cdd0';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural tile seams behind logo
  ctx.strokeStyle = 'rgba(70, 76, 84, 0.28)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.39;

  // Burgundy-red MTR roundel disc
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#8b1d30';
  ctx.fill();

  // Subtle outer bevel ring
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#681423';
  ctx.stroke();

  // White MTR glyph: vertical center bar + opposing top/bottom curved arcs
  ctx.strokeStyle = '#f8f8f8';
  ctx.lineCap = 'round';
  ctx.lineWidth = 30;

  // Center vertical bar
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.66);
  ctx.lineTo(cx, cy + r * 0.66);
  ctx.stroke();

  // Upper curve (smiling downward -> arch opening downward)
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.72, r * 0.46, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();

  // Lower curve (arch opening upward)
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.72, r * 0.46, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pale mint-green reflective glass curtain-wall facade for Citygate Outlets mall wing.
 */
export function createCitygateGlassTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w * 0.35, h);
  grad.addColorStop(0, '#c6ded2');
  grad.addColorStop(0.32, '#9fc4b4');
  grad.addColorStop(0.68, '#b5d4c5');
  grad.addColorStop(1, '#7ea896');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal sky reflection bands
  ctx.fillStyle = 'rgba(240, 252, 246, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 80);
  ctx.lineTo(w * 0.45, 0);
  ctx.lineTo(w * 0.68, 0);
  ctx.lineTo(0, 220);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(225, 244, 236, 0.14)';
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h);
  ctx.lineTo(w, h * 0.18);
  ctx.lineTo(w, h * 0.42);
  ctx.lineTo(w * 0.44, h);
  ctx.closePath();
  ctx.fill();

  // Horizontal subtle interior floor slabs
  const rows = 4;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(32, 48, 42, 0.26)';
    ctx.fillRect(0, r * rh, w, 12);
    // Warm recessed interior mall lighting strips behind glass
    ctx.fillStyle = 'rgba(255, 236, 190, 0.18)';
    ctx.fillRect(0, r * rh + rh * 0.56, w, 10);
  }

  // Dark anodized vertical mullions & horizontal transoms
  const cols = 8;
  const cw = w / cols;
  ctx.fillStyle = '#252c2b';
  for (let c = 0; c <= cols; c++) {
    const x = c * cw;
    ctx.fillRect(x - 3, 0, c % 2 === 0 ? 7 : 4, h);
  }
  for (let r = 0; r <= rows; r++) {
    ctx.fillRect(0, r * rh - 3, w, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Horizontal illuminated rooftop signage strip: "citygate outlets  東薈城名店倉".
 */
export function createCitygateSignTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b2128';
  ctx.fillRect(0, 0, w, h);

  // Subtle top/bottom warm ochre trim matching newer Citygate extension wing
  ctx.fillStyle = '#d49a38';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillRect(0, h - 8, w, 8);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // English wordmark
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 66px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('citygate', w * 0.25, h * 0.51);

  ctx.fillStyle = '#ffd166';
  ctx.font = '500 58px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('outlets', w * 0.49, h * 0.51);

  // Subtle divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(w * 0.625, 38, 3, h - 76);

  // Traditional Chinese name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 54px "PingFang HK", "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText('東薈城名店倉', w * 0.805, h * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm terracotta / reddish-brown square park walkway tiles for Tat Tung Road Garden.
 */
export function createTerracottaTileTexture(repeatX = 18, repeatY = 16): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a36552';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const shades = ['#b4735e', '#a86954', '#bc7a64', '#9e624e', '#b0705b'];

  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      ctx.fillStyle = shades[(gx * 3 + gy * 7) % shades.length];
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);

      const g = ctx.createLinearGradient(gx * step, gy * step, (gx + 1) * step, (gy + 1) * step);
      g.addColorStop(0, 'rgba(255, 224, 204, 0.08)');
      g.addColorStop(1, 'rgba(55, 26, 18, 0.12)');
      ctx.fillStyle = g;
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }

  for (let i = 0; i < 3600; i++) {
    const px = (i * 193 + 29) % size;
    const py = (i * 317 + 71) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(245, 210, 190, 0.11)' : 'rgba(65, 32, 22, 0.12)';
    ctx.fillRect(px, py, (i % 2) + 1, 1);
  }

  // Mortar joints
  ctx.strokeStyle = 'rgba(72, 46, 38, 0.72)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm beige-buff cut sandstone / travertine ashlar wall & coping panels for Tat Tung Road Garden.
 */
export function createSandstoneAshlarTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8b69d';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const cw = size / cols;
  const rh = size / rows;
  const shades = ['#d0bfa6', '#c6b399', '#d5c5ad', '#c0ad92', '#ccb9a0'];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = shades[((c + 2) * 5 + r * 3) % shades.length];
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  // Travertine mineral grain
  for (let i = 0; i < 4200; i++) {
    const px = (i * 223 + 19) % size;
    const py = (i * 353 + 47) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 246, 230, 0.14)' : 'rgba(92, 74, 54, 0.13)';
    ctx.fillRect(px, py, (i % 4) + 1, 1);
  }

  // Crisp ashlar joint lines
  ctx.strokeStyle = 'rgba(96, 78, 58, 0.52)';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    const y = r * rh;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    if (r < rows) {
      const offset = r % 2 === 0 ? 0 : cw * 0.5;
      for (let c = 0; c <= cols; c++) {
        const x = (c * cw + offset) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rh);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dark reflective pavilion curtain-wall glass with subtle garden foliage & sky reflections.
 */
export function createReflectiveParkGlassTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a6a68');
  grad.addColorStop(0.28, '#2d3b38');
  grad.addColorStop(0.65, '#1d2a24');
  grad.addColorStop(1, '#18211d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft reflected canopy/sky patch near top
  ctx.fillStyle = 'rgba(182, 200, 198, 0.24)';
  ctx.beginPath();
  ctx.ellipse(w * 0.3, h * 0.14, 140, 48, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.78, h * 0.18, 120, 42, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Reflected park tree & palm silhouettes
  ctx.fillStyle = 'rgba(54, 82, 54, 0.38)';
  for (let i = 0; i < 9; i++) {
    const bx = 40 + i * 56;
    const bh = 160 + (i % 3) * 55;
    ctx.beginPath();
    ctx.arc(bx, h - bh * 0.55, 42 + (i % 2) * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle reflected interior pale horizontal strip near bottom
  ctx.fillStyle = 'rgba(205, 214, 208, 0.18)';
  ctx.fillRect(w * 0.18, h * 0.76, w * 0.64, h * 0.14);

  // Dark anodized curtain-wall mullions & transoms
  ctx.fillStyle = '#181c1a';
  const cols = 6;
  const rows = 4;
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect((c * w) / cols - 4, 0, 8, h);
  }
  for (let r = 0; r <= rows; r++) {
    ctx.fillRect(0, (r * h) / rows - 3, w, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm reddish-brown terracotta rectangular brick pavers for the circular
 * splash pad at Osaka Neyagawa Park (大阪の寝屋川公園).
 */
export function createNeyagawaBrickTexture(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e352f';
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const hash = ((r * 37 + c * 91) & 255) / 255;
      const cr = Math.floor(138 + hash * 34);
      const cg = Math.floor(82 + hash * 20);
      const cb = Math.floor(72 + hash * 18);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Grayish-tan interlocking concrete pavers surrounding the circular splash pad
 * at Osaka Neyagawa Park (大阪の寝屋川公園).
 */
export function createNeyagawaPlazaTexture(repeatX = 18, repeatY = 18): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const hash = ((r * 53 + c * 79) & 255) / 255;
      const v = Math.floor(156 + hash * 24);
      ctx.fillStyle = `rgb(${v},${v - 7},${v - 16})`;
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}
