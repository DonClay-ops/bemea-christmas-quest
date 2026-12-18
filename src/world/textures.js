// Procedural canvas textures (no external image assets required).
import * as THREE from 'three';

const cache = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function finish(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function tex(name) {
  if (cache.has(name)) return cache.get(name);
  let t;
  const R = rnd(name.length * 977);
  if (name === 'carpet') {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#3a4250'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = 50 + R() * 40; g.fillStyle = `rgba(${v},${v + 6},${v + 18},0.35)`; g.fillRect(R() * 256, R() * 256, 1.5, 1.5); }
    g.strokeStyle = 'rgba(255,255,255,0.04)'; for (let i = 0; i < 256; i += 64) { g.strokeRect(i, 0, 64, 256); }
    t = finish(c, 8);
  } else if (name === 'wood') {
    const [c, g] = canvas(512, 512);
    for (let y = 0; y < 512; y += 64) {
      const base = 120 + R() * 30;
      g.fillStyle = `rgb(${base + 40},${base},${base - 45})`; g.fillRect(0, y, 512, 64);
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(60,35,20,${0.05 + R() * 0.12})`; g.beginPath(); const yy = y + R() * 64; g.moveTo(0, yy); g.bezierCurveTo(170, yy + R() * 6 - 3, 340, yy + R() * 6 - 3, 512, yy); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, 512, 2);
      g.fillRect(R() * 512, y, 2, 64);
    }
    t = finish(c, 4);
  } else if (name === 'marble') {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#d9d5cd'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = `rgba(120,120,130,${0.05 + R() * 0.15})`; g.lineWidth = 0.5 + R() * 2;
      g.beginPath(); let x = R() * 512, y = 0; g.moveTo(x, y);
      while (y < 512) { x += R() * 30 - 15; y += 10 + R() * 20; g.lineTo(x, y); } g.stroke();
    }
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
    t = finish(c, 6);
  } else if (name === 'ceiling') {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) { g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(R() * 256, R() * 256, 1, 1); }
    g.strokeStyle = '#c9c9c4'; g.lineWidth = 4; g.strokeRect(0, 0, 256, 256);
    t = finish(c, 10);
  } else if (name === 'wall') {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#e4e0d8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.03})`; g.fillRect(R() * 256, R() * 256, 2, 2); }
    t = finish(c, 4);
  } else if (name === 'fabric') {
    const [c, g] = canvas(128, 128);
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.08})`; g.fillRect(0, y, 128, 1); }
    t = finish(c, 2);
  } else if (name === 'cityWindows') {
    const [c, g] = canvas(128, 256);
    g.fillStyle = '#0d1424'; g.fillRect(0, 0, 128, 256);
    for (let y = 4; y < 256; y += 10) for (let x = 4; x < 128; x += 9) {
      if (R() < 0.55) { const w = R(); g.fillStyle = w < 0.6 ? '#ffd890' : w < 0.85 ? '#cfe6ff' : '#ffb070'; g.globalAlpha = 0.5 + R() * 0.5; g.fillRect(x, y, 5, 6); }
    }
    g.globalAlpha = 1; t = finish(c, 1);
  } else if (name === 'giftRed' || name === 'giftGreen' || name === 'giftBlue' || name === 'giftGold') {
    const col = { giftRed: '#c0262d', giftGreen: '#1d7a46', giftBlue: '#1f4fa3', giftGold: '#d6a82e' }[name];
    const [c, g] = canvas(128, 128);
    g.fillStyle = col; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 128; i += 16) { g.beginPath(); g.arc(i + 8, (i * 3) % 128, 4, 0, 7); g.fill(); }
    g.fillStyle = name === 'giftGold' ? '#b0122a' : '#f4d37a'; g.fillRect(56, 0, 16, 128); g.fillRect(0, 56, 128, 16);
    t = finish(c, 1);
  }
  cache.set(name, t);
  return t;
}

// Canvas-driven screen texture that can be redrawn (for monitors, dashboards, holograms).
export class ScreenTexture {
  constructor(w = 512, h = 320, draw) {
    [this.canvas, this.g] = canvas(w, h);
    this.w = w; this.h = h; this.drawFn = draw;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.redraw(0);
  }
  redraw(t, extra) { if (this.drawFn) { this.drawFn(this.g, this.w, this.h, t, extra); this.texture.needsUpdate = true; } }
}

// Screen designs ---------------------------------------------------------------
export const SCREENS = {
  erp(g, w, h, t = 0) {
    g.fillStyle = '#f3f5f9'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0f3d7a'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText('Finance & Operations', 12, 23);
    g.fillStyle = '#dde5f2'; g.fillRect(0, 34, 90, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#2e7d32', '#1565c0', '#ef6c00', '#6a1b9a'][i]; g.fillRect(104 + i * 100, 48, 88, 60); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText(String(12 + i * 7), 116 + i * 100, 88); }
    for (let r = 0; r < 7; r++) { g.fillStyle = r % 2 ? '#fff' : '#e9eef6'; g.fillRect(104, 124 + r * 26, w - 116, 26); g.fillStyle = '#5a6b80'; g.fillRect(112, 134 + r * 26, 60 + ((r * 53) % 120), 6); }
  },
  crm(g, w, h) {
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#002050'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText('Sales Hub', 12, 23);
    const cols = ['Qualify', 'Develop', 'Propose', 'Close'];
    cols.forEach((c, i) => { g.fillStyle = '#e6ecf5'; g.fillRect(12 + i * 124, 46, 116, h - 58); g.fillStyle = '#1b3a6b'; g.font = 'bold 13px sans-serif'; g.fillText(c, 20 + i * 124, 64);
      for (let k = 0; k < 3 - (i % 2); k++) { g.fillStyle = '#fff'; g.fillRect(20 + i * 124, 76 + k * 54, 100, 46); g.fillStyle = ['#0078d4', '#2e7d32', '#c62828'][k]; g.fillRect(20 + i * 124, 76 + k * 54, 4, 46); } });
  },
  code(g, w, h) {
    g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, w, h);
    const cols = ['#569cd6', '#ce9178', '#4ec9b0', '#dcdcaa', '#9cdcfe', '#6a9955'];
    for (let y = 18; y < h; y += 16) { let x = 14 + ((y * 7) % 40); const n = 2 + ((y * 13) % 5); for (let i = 0; i < n; i++) { g.fillStyle = cols[(y + i * 3) % cols.length]; const ww = 20 + ((y * i * 17) % 70); g.fillRect(x, y - 8, ww, 8); x += ww + 8; } }
  },
  bc(g, w, h) {
    g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#00796b'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText('Business Central', 12, 23);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#fff'; g.fillRect(14 + (i % 3) * 164, 46 + Math.floor(i / 3) * 90, 150, 80); g.fillStyle = '#00796b'; g.font = 'bold 24px sans-serif'; g.fillText(String((i + 3) * 17), 26 + (i % 3) * 164, 96 + Math.floor(i / 3) * 90); }
    g.strokeStyle = '#00897b'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < w - 28; x += 20) g.lineTo(14 + x, h - 30 - ((x * 7) % 50)); g.stroke();
  },
  azure(g, w, h) {
    g.fillStyle = '#0b1a33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0078d4'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText('Azure portal', 12, 23);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#12305a'; g.fillRect(16 + (i % 3) * 164, 48 + Math.floor(i / 3) * 86, 150, 74); g.fillStyle = '#50e6ff'; g.beginPath(); g.arc(46 + (i % 3) * 164, 84 + Math.floor(i / 3) * 86, 16, 0, 7); g.fill(); }
  },
  hr(g, w, h) {
    g.fillStyle = '#fbf8ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5c2d91'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText('HRMS', 12, 23);
    for (let r = 0; r < 6; r++) { g.fillStyle = '#e9def7'; g.beginPath(); g.arc(34, 66 + r * 42, 14, 0, 7); g.fill(); g.fillStyle = '#7a62a0'; g.fillRect(60, 60 + r * 42, 140 + ((r * 41) % 160), 10); }
  },
  powerbi(g, w, h, t = 0) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2c811'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#222'; g.font = 'bold 16px Segoe UI, sans-serif'; g.fillText("Santa's Gift Deliveries", 12, 23);
    for (let i = 0; i < 12; i++) { const v = 40 + Math.abs(Math.sin(i * 1.3 + t)) * 140; g.fillStyle = i % 2 ? '#118dff' : '#12239e'; g.fillRect(20 + i * 40, h - 20 - v, 28, v); }
  },
  marketing(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#b3123a'); gr.addColorStop(1, '#2b0f5c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = 'bold 34px Segoe UI, sans-serif'; g.fillText('Holiday Campaign', 30, 80);
    g.font = '20px sans-serif'; g.fillText('Leads ✓  Content ✓  Launch ★', 30, 120);
    for (let i = 0; i < 20; i++) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc((i * 97) % w, 150 + ((i * 53) % (h - 160)), 3, 0, 7); g.fill(); }
  },
  alert(g, w, h, t = 0) {
    g.fillStyle = '#12050a'; g.fillRect(0, 0, w, h);
    const on = Math.floor(t * 2) % 2 === 0;
    g.fillStyle = on ? '#ff2b4a' : '#7a0a1c'; g.fillRect(0, 0, w, 40);
    g.fillStyle = '#fff'; g.font = 'bold 18px Consolas, monospace'; g.fillText('⚠ NORTH POLE CLOUD: DEGRADED', 14, 27);
    g.fillStyle = '#ff9fb0'; g.font = '15px Consolas, monospace';
    ['Christmas magic ........ NOT RESPONDING', 'Santa budget ........... MISSING', 'Warehouse .............. MISPLACED', 'Workflows .............. STOPPED', 'Vault access ........... REVOKED'].forEach((s, i) => g.fillText(s, 14, 72 + i * 26));
  },
  restored(g, w, h, t = 0) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#062a1e'); gr.addColorStop(1, '#0b4d6b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7dffc8'; g.font = 'bold 22px Segoe UI, sans-serif'; g.fillText('✓ SYSTEM RESTORED', 20, 44);
    for (let i = 0; i < 16; i++) { const v = 20 + Math.abs(Math.sin(i * 0.7 + t * 2)) * 120; g.fillStyle = `hsl(${150 + i * 8},90%,60%)`; g.fillRect(20 + i * 30, h - 20 - v, 20, v); }
  },
};
