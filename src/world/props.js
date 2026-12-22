// Dynamic props: doors, drawers, signs, gifts, elevator.
import * as THREE from 'three';
import { logo } from '../brand/brand.js';
import gsap from 'gsap';
import { tex } from './textures.js';

export function starGeometry(r) {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, d = i % 2 ? r * 0.45 : r; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: r * 0.12, bevelEnabled: true, bevelThickness: r * 0.14, bevelSize: r * 0.1, bevelSegments: 2 }); g.center(); return g;
}

const giftMats = {};
export function giftMesh(s = 0.3, kind = 'giftRed') {
  giftMats[kind] ??= new THREE.MeshStandardMaterial({ map: tex(kind), roughness: 0.55 });
  giftMats.bow ??= new THREE.MeshStandardMaterial({ color: '#f4d37a', roughness: 0.3, metalness: 0.6 });
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), giftMats[kind]); b.position.y = s * 0.4; b.castShadow = true; g.add(b);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(s * 1.06, s * 0.14, s * 1.06), giftMats[kind]); lid.position.y = s * 0.82; g.add(lid);
  const bow1 = new THREE.Mesh(new THREE.TorusGeometry(s * 0.14, s * 0.04, 6, 12), giftMats.bow); bow1.position.set(-s * 0.1, s * 0.95, 0); bow1.rotation.y = Math.PI / 2; g.add(bow1);
  const bow2 = bow1.clone(); bow2.position.x = s * 0.1; g.add(bow2);
  return g;
}

export function signMesh(title, subtitle, w, h, bg = '#0b1f3d', glyph = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * (h / w)); const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#ffd36b'; g.lineWidth = 6; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  if (glyph) { g.font = `${Math.round(c.height * 0.6)}px Segoe UI Emoji, Apple Color Emoji, sans-serif`; g.fillText(title, c.width / 2, c.height * 0.72); }
  else {
    let fs = Math.round(c.height * (subtitle ? 0.34 : 0.5)); g.font = `bold ${fs}px Segoe UI, Arial, sans-serif`;
    while (g.measureText(title).width > c.width - 40 && fs > 12) { fs -= 2; g.font = `bold ${fs}px Segoe UI, Arial, sans-serif`; }
    g.fillText(title, c.width / 2, subtitle ? c.height * 0.5 : c.height * 0.66);
    if (subtitle) { let f2 = Math.round(c.height * 0.15); g.font = `${f2}px Segoe UI, Arial, sans-serif`; while (g.measureText(subtitle).width > c.width - 40 && f2 > 10) { f2 -= 1; g.font = `${f2}px Segoe UI, Arial, sans-serif`; } g.fillStyle = '#ffd36b'; g.fillText(subtitle, c.width / 2, c.height * 0.78); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: glyph }));
  m.material.color.setScalar(0.9);
  return m;
}

// Sliding door. axis 'z': wall runs along Z at x=at; axis 'x': wall runs along X at z=at.
export function makeDoor(k, axis, at, center, width = 2, style = 'glass') {
  const h = 2.4;
  const mat = style === 'glass'
    ? new THREE.MeshStandardMaterial({ color: '#bfe0ff', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 })
    : new THREE.MeshStandardMaterial({ map: tex('wood'), color: '#c8a27a', roughness: 0.5 });
  const geo = axis === 'z' ? new THREE.BoxGeometry(0.06, h, width) : new THREE.BoxGeometry(width, h, 0.06);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(axis === 'z' ? at : center, h / 2, axis === 'z' ? center : at);
  k.root.add(mesh);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1a1c20', metalness: 0.7, roughness: 0.4 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(axis === 'z' ? 0.1 : 0.04, 0.5, axis === 'z' ? 0.04 : 0.1), frameMat);
  handle.position.set(axis === 'z' ? 0 : width / 2 - 0.15, 0, axis === 'z' ? width / 2 - 0.15 : 0); mesh.add(handle);
  // lock indicator
  const ind = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color: '#ff3355', toneMapped: false }));
  ind.position.set(0, 0.5, 0); mesh.add(ind);
  const col = axis === 'z' ? k.wallCollider(at - 0.15, at + 0.15, center - width / 2, center + width / 2, 'door') : k.wallCollider(center - width / 2, center + width / 2, at - 0.15, at + 0.15, 'door');
  const door = {
    mesh, collider: col, open: false, axis,
    pos: mesh.position.clone().setY(1.2),
    openDoor(instant = false) {
      if (door.open) return; door.open = true; col.enabled = false; ind.material.color.set('#33ff88');
      const target = axis === 'z' ? { z: center + width * 0.95 } : { x: center + width * 0.95 };
      if (instant) Object.assign(mesh.position, target); else gsap.to(mesh.position, { ...target, duration: 1.1, ease: 'power2.inOut' });
    },
    closeDoor() { if (!door.open) return; door.open = false; col.enabled = true; ind.material.color.set('#ff3355'); gsap.to(mesh.position, axis === 'z' ? { z: center, duration: 0.8 } : { x: center, duration: 0.8 }); },
  };
  return door;
}

export function makeDrawer(k, x, y, z, ry = 0, matKey = 'deskWood', w = 0.5) {
  const mat = k.m[matKey] || k.m.deskWood;
  const g = new THREE.Group();
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 0.03), mat); g.add(front);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.03), k.m.chrome); knob.position.z = 0.025; g.add(knob);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.16, 0.4), mat); box.position.z = -0.2; g.add(box);
  g.position.set(x, y, z); g.rotation.y = ry; k.root.add(g);
  const d = {
    mesh: g, pos: new THREE.Vector3(x, y, z), isOpen: false,
    open() { if (d.isOpen) return; d.isOpen = true; const dir = new THREE.Vector3(0, 0, 0.32).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); gsap.to(g.position, { x: x + dir.x, z: z + dir.z, duration: 0.6, ease: 'power2.out' }); },
  };
  return d;
}

// Lift car behind a wall at z=wallZ, opening towards +z when dir=-1 (car extends to wallZ-2.4)
export function makeElevator(k, x, wallZ, dir = -1) {
  const depth = 2.4, w = 2.6, h = 2.8;
  const zc = wallZ + dir * depth / 2;
  k.box(w, 0.1, depth, x, -0.05, zc, 'dark');
  k.box(w, 0.1, depth, x, h + 0.05, zc, 'elevatorWall');
  k.box(0.1, h, depth, x - w / 2, h / 2, zc, 'elevatorWall', { collide: true });
  k.box(0.1, h, depth, x + w / 2, h / 2, zc, 'elevatorWall', { collide: true });
  k.box(w, h, 0.1, x, h / 2, wallZ + dir * depth, 'elevatorWall', { collide: true });
  k.box(1.2, 0.03, 0.6, x, h - 0.02, zc, 'lightPanel');
  k.box(w - 0.2, 0.05, 0.05, x, 1.0, wallZ + dir * (depth - 0.06), 'chrome');
  // interior glow ring (activated in the L7 cinematic)
  const ringMat = new THREE.MeshBasicMaterial({ color: '#4fd8ff', transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide });
  const rings = [];
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.015, 6, 48), ringMat.clone()); r.rotation.x = Math.PI / 2; r.position.set(x, 0.3 + i * 0.7, zc); k.root.add(r); rings.push(r); }
  // sliding doors (two leaves)
  const doorMat = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: 0.18 });
  const leaves = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 0.05), doorMat); m.position.set(x + s * 0.5, 1.2, wallZ); k.root.add(m); return m; });
  const col = k.wallCollider(x - 1, x + 1, wallZ - 0.12, wallZ + 0.12, 'liftDoor');
  const door = {
    open: false, pos: new THREE.Vector3(x, 1.2, wallZ),
    openDoor(instant) { door.open = true; col.enabled = false; leaves.forEach((m, i) => (instant ? (m.position.x = x + (i ? 1.45 : -1.45)) : gsap.to(m.position, { x: x + (i ? 1.45 : -1.45), duration: 1.0, ease: 'power2.inOut' }))); },
    closeDoor(instant) { door.open = false; col.enabled = true; leaves.forEach((m, i) => (instant ? (m.position.x = x + (i ? 0.5 : -0.5)) : gsap.to(m.position, { x: x + (i ? 0.5 : -0.5), duration: 1.0, ease: 'power2.inOut' }))); },
  };
  return { door, rings, center: new THREE.Vector3(x, 0, zc), panel: new THREE.Vector3(x + 1.1, 1.3, zc) };
}

// Real BEMEA logo on a wall panel. variant 'light' = original colours for a white panel,
// 'dark' = reversed wordmark for a dark wall. Falls back to a text sign if the logo failed to load.
export function logoPanel(width, variant = 'light', { panel = true, glow = false } = {}) {
  const g = new THREE.Group();
  const h = width / logo.aspect;
  const src = variant === 'light' ? logo.light : logo.dark;
  if (!src) { g.add(signMesh('BEMEA', 'Business Experts MEA', width, h * 0.6)); return g; }
  if (panel) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(width * 1.12, h * 1.18, 0.06), new THREE.MeshStandardMaterial({ color: variant === 'light' ? '#fbfbfa' : '#0b1430', roughness: 0.35, metalness: 0.05, emissive: variant === 'light' ? '#ffffff' : '#000000', emissiveIntensity: variant === 'light' ? 0.18 : 0 }));
    back.position.z = -0.03; g.add(back);
    if (glow) { // soft backlight halo around the panel edge
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.3, h * 1.38), new THREE.MeshBasicMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.55 }));
      halo.position.z = -0.035; g.add(halo);
    }
  }
  const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  face.position.z = 0.005; g.add(face);
  return g;
}
let _halo;
function haloTexture() {
  if (_halo) return _halo;
  // a blurred brand-gradient frame: glows around the panel edge and fades out on both sides
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d');
  const gr = g.createLinearGradient(40, 0, 472, 0); ['#F24F22', '#FFB900', '#80BA00', '#00A4EE'].forEach((col, i) => gr.addColorStop(i / 3, col));
  g.filter = 'blur(16px)'; g.strokeStyle = gr; g.lineWidth = 26;
  g.strokeRect(46, 40, 420, 304);
  _halo = new THREE.CanvasTexture(c); _halo.colorSpace = THREE.SRGBColorSpace; return _halo;
}
