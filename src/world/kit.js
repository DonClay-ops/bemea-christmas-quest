// Level-building kit: shared PBR materials, static geometry batching (one draw call per
// material), AABB colliders and reusable furniture prefabs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex, ScreenTexture, SCREENS } from './textures.js';

const M = (o) => new THREE.MeshStandardMaterial(o);

export function makeMaterials() {
  const fabric = tex('fabric');
  return {
    carpet: M({ map: tex('carpet'), bumpMap: tex('carpet'), bumpScale: 1.6, roughness: 0.95 }),
    wood: M({ map: tex('wood'), bumpMap: tex('wood'), bumpScale: 0.6, roughness: 0.5 }),
    marble: M({ map: tex('marble'), color: '#d3ccc4', roughness: 0.18, metalness: 0.05 }),
    ceiling: M({ map: tex('ceiling'), roughness: 0.9 }),
    wall: M({ map: tex('wall'), roughness: 0.85 }),
    accent: M({ color: '#0f2f5c', roughness: 0.6 }),
    accent2: M({ color: '#8a1c2b', roughness: 0.6 }),
    deskTop: M({ color: '#f4f4f2', roughness: 0.35 }),
    deskWood: M({ map: tex('wood'), bumpMap: tex('wood'), bumpScale: 0.5, color: '#d9c2a0', roughness: 0.5 }),
    metal: M({ color: '#2b2f36', roughness: 0.35, metalness: 0.8 }),
    chrome: M({ color: '#c9ced6', roughness: 0.15, metalness: 1 }),
    chair: M({ map: fabric, bumpMap: fabric, bumpScale: 1.2, color: '#2a2e38', roughness: 0.9 }),
    sofa: M({ map: fabric, bumpMap: fabric, bumpScale: 1.2, color: '#2f5d62', roughness: 0.9 }),
    bezel: M({ color: '#111216', roughness: 0.4, metalness: 0.4 }),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    frame: M({ color: '#1a1c20', roughness: 0.4, metalness: 0.7 }),
    leaf: M({ color: '#3c7d3f', roughness: 0.55, side: THREE.DoubleSide }),
    pine: M({ color: '#1f5a34', roughness: 0.8, side: THREE.DoubleSide }),
    pineDark: M({ color: '#0d2b19', roughness: 0.95 }),
    baubleRed: M({ color: '#c4142c', roughness: 0.18, metalness: 0.55 }), baubleGold: M({ color: '#f0b93a', roughness: 0.2, metalness: 0.85 }), baubleBlue: M({ color: '#1b86d6', roughness: 0.18, metalness: 0.55 }), baubleSilver: M({ color: '#e6ebf2', roughness: 0.15, metalness: 0.8 }),
    pot: M({ color: '#e5ddd0', roughness: 0.6 }),
    cabinet: M({ color: '#9aa1ab', roughness: 0.5, metalness: 0.3 }),
    paper: M({ color: '#fbfaf5', roughness: 0.9 }),
    gold: M({ color: '#e8b64a', roughness: 0.25, metalness: 1, emissive: '#3a2400', emissiveIntensity: 0.3 }),
    red: M({ color: '#b3122a', roughness: 0.4 }),
    lightPanel: M({ color: '#ffffff', emissive: '#fff6e6', emissiveIntensity: 1.6 }),
    glowBlue: M({ color: '#3aa0ff', emissive: '#1d7bff', emissiveIntensity: 2.2 }),
    dark: M({ color: '#1b1d22', roughness: 0.8 }),
    elevatorWall: M({ color: '#b8bcc4', roughness: 0.2, metalness: 0.9 }),
    giftRed: M({ map: tex('giftRed'), roughness: 0.6 }),
    giftGreen: M({ map: tex('giftGreen'), roughness: 0.6 }),
    giftBlue: M({ map: tex('giftBlue'), roughness: 0.6 }),
    giftGold: M({ map: tex('giftGold'), roughness: 0.4, metalness: 0.3 }),
    rug: M({ color: '#7c1f2a', roughness: 1 }),
    snow: M({ color: '#ffffff', roughness: 0.9 }),
  };
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE = new THREE.ConeGeometry(1, 1, 18);
const SPH = new THREE.SphereGeometry(1, 16, 12), BALL = new THREE.SphereGeometry(1, 10, 7);
// Flat foliage built from triangles: [x, y, z] points with a uv so it batches with the other shapes
function foliage(tris) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tris.length * 6), 2)); return g;
}
// one fir bough along +Z: a stem with needle clusters that shorten and droop towards the tip
const BOUGH = foliage((() => {
  const t = [];
  for (let k = 0; k < 7; k++) { const z = 0.2 + k * 0.115, w = 0.25 * (1 - k * 0.095), dy = -0.05 * z * z; for (const s of [-1, 1]) { t.push([[0, dy + 0.02, z - 0.07], [s * w, dy - 0.05, z + 0.12], [0, dy + 0.02, z + 0.06]]); t.push([[0, dy, z - 0.05], [s * w * 0.55, dy + 0.075, z + 0.13], [0, dy, z + 0.04]]); } }
  t.push([[-0.05, -0.05, 0.88], [0, -0.07, 1.02], [0.05, -0.05, 0.88]]); return t;
})());
const LEAF = foliage((() => {
  const t = [], p = (k) => { const u = k / 6, w = 0.055 * Math.sin(Math.PI * Math.min(0.97, u * 0.85 + 0.12)); return [[-w, u - 0.35 * u ** 3, 0.55 * u ** 2.2], [w, u - 0.35 * u ** 3, 0.55 * u ** 2.2]]; };
  for (let k = 0; k < 6; k++) { const [a, b] = p(k), [c, d] = p(k + 1); t.push([a, b, d], [a, d, c]); } return t;
})());

export class Kit {
  constructor(scene, materials) {
    this.scene = scene;
    this.m = materials;
    this.batches = new Map();
    this.colliders = [];
    this.stack = [new THREE.Matrix4()];
    this.root = new THREE.Group();
    scene.add(this.root);
    this.disposables = [];
  }
  get mtx() { return this.stack[this.stack.length - 1]; }
  push(x, z, rotY = 0, y = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.stack.push(this.mtx.clone().multiply(m));
  }
  pop() { this.stack.pop(); }

  _add(geo, local, mat, collide, id) {
    const world = this.mtx.clone().multiply(local);
    const g = geo.clone().applyMatrix4(world);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const key = mat;
    if (!this.batches.has(key)) this.batches.set(key, []);
    this.batches.get(key).push(g);
    if (collide) { g.computeBoundingBox(); this.addCollider(g.boundingBox, id); }
    return g;
  }
  addCollider(box3, id) {
    const c = { minX: box3.min.x, maxX: box3.max.x, minZ: box3.min.z, maxZ: box3.max.z, minY: box3.min.y, maxY: box3.max.y, id, enabled: true };
    this.colliders.push(c); return c;
  }
  wallCollider(minX, maxX, minZ, maxZ, id) {
    return this.addCollider(new THREE.Box3(new THREE.Vector3(minX, 0, minZ), new THREE.Vector3(maxX, 3, maxZ)), id);
  }

  box(w, h, d, x, y, z, mat, { collide = false, rx = 0, ry = 0, rz = 0, id } = {}) {
    const l = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(w, h, d));
    return this._add(BOX, l, mat, collide, id);
  }
  cyl(r, h, x, y, z, mat, { collide = false, rTop, rx = 0, rz = 0 } = {}) {
    const geo = rTop !== undefined ? new THREE.CylinderGeometry(rTop, 1, 1, 16) : CYL;
    const l = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(r, h, r));
    return this._add(geo, l, mat, collide);
  }
  cone(r, h, x, y, z, mat) {
    const l = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, h, r));
    return this._add(CONE, l, mat, false);
  }
  sphere(r, x, y, z, mat, sy = 1) {
    const l = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r * sy, r));
    return this._add(SPH, l, mat, false);
  }

  // A dynamic (non-batched) mesh placed with the current transform.
  dyn(mesh, x, y, z, ry = 0) {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(this.mtx);
    const q = new THREE.Quaternion().setFromRotationMatrix(this.mtx);
    mesh.position.copy(p);
    mesh.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)));
    this.root.add(mesh);
    return mesh;
  }
  worldPos(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.mtx); }

  finalize(shadows) {
    for (const [key, geos] of this.batches) {
      const merged = mergeGeometries(geos.map((g) => { const n = g.toNonIndexed ? g : g; return n; }), false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mat = this.m[key];
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !['glass', 'carpet', 'ceiling', 'lightPanel', 'rug'].includes(key);
      mesh.receiveShadow = key !== 'glass';
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.name = 'batch:' + key;
      this.root.add(mesh);
    }
    this.batches.clear();
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !Object.values(this.m).includes(o.material)) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { m.map?.dispose?.(); m.dispose(); });
      }
    });
    this.scene.remove(this.root);
  }

  // ------------------------------------------------------------- prefabs
  room(x0, x1, z0, z1, h, floorMat, { ceiling = true } = {}) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    this.box(w, 0.1, d, cx, -0.05, cz, floorMat);
    if (ceiling) this.box(w, 0.1, d, cx, h + 0.05, cz, 'ceiling');
  }
  // Wall along X (constant z) or Z (constant x), with optional gaps [{from,to}]
  wallX(z, x0, x1, h, mat = 'wall', gaps = [], t = 0.2) {
    const segs = splitGaps(x0, x1, gaps);
    for (const [a, b] of segs) this.box(b - a, h, t, (a + b) / 2, h / 2, z, mat, { collide: true });
    for (const g of gaps) if (g.header !== false) this.box(g.to - g.from, h - 2.4, t, (g.from + g.to) / 2, 2.4 + (h - 2.4) / 2, z, mat);
  }
  wallZ(x, z0, z1, h, mat = 'wall', gaps = [], t = 0.2) {
    const segs = splitGaps(z0, z1, gaps);
    for (const [a, b] of segs) this.box(t, h, b - a, x, h / 2, (a + b) / 2, mat, { collide: true });
    for (const g of gaps) if (g.header !== false) this.box(t, h - 2.4, g.to - g.from, x, 2.4 + (h - 2.4) / 2, (g.from + g.to) / 2, mat);
  }
  glassWallX(z, x0, x1, h, gaps = []) {
    for (const [a, b] of splitGaps(x0, x1, gaps)) {
      this.box(b - a, h, 0.04, (a + b) / 2, h / 2, z, 'glass', { collide: true });
      this.box(b - a, 0.06, 0.08, (a + b) / 2, 0.03, z, 'frame'); this.box(b - a, 0.06, 0.08, (a + b) / 2, h - 0.03, z, 'frame');
      for (let x = a; x <= b + 0.01; x += Math.max(1.2, (b - a) / Math.ceil((b - a) / 1.6))) this.box(0.05, h, 0.08, x, h / 2, z, 'frame');
    }
  }
  glassWallZ(x, z0, z1, h, gaps = []) {
    for (const [a, b] of splitGaps(z0, z1, gaps)) {
      this.box(0.04, h, b - a, x, h / 2, (a + b) / 2, 'glass', { collide: true });
      this.box(0.08, 0.06, b - a, x, 0.03, (a + b) / 2, 'frame'); this.box(0.08, 0.06, b - a, x, h - 0.03, (a + b) / 2, 'frame');
      for (let z = a; z <= b + 0.01; z += Math.max(1.2, (b - a) / Math.ceil((b - a) / 1.6))) this.box(0.08, h, 0.05, x, h / 2, z, 'frame');
    }
  }
  ceilingLights(x0, x1, z0, z1, h, step = 3.2) {
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) this.box(1.2, 0.03, 0.6, x, h - 0.01, z, 'lightPanel');
  }

  chair(x, z, rot = 0) {
    this.push(x, z, rot);
    this.box(0.5, 0.08, 0.5, 0, 0.48, 0, 'chair');
    this.box(0.5, 0.55, 0.07, 0, 0.82, 0.24, 'chair', { rx: -0.1 });
    this.cyl(0.03, 0.4, 0, 0.26, 0, 'chrome');
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; this.box(0.3, 0.03, 0.04, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, 'metal', { ry: -a }); }
    this.pop();
  }
  // Workstation: desk + monitor (dynamic screen mesh returned) + chair + keyboard
  workstation(x, z, rot = 0, screen = 'erp', { chair = true, wood = false } = {}) {
    this.push(x, z, rot);
    this.box(1.6, 0.04, 0.8, 0, 0.74, 0, wood ? 'deskWood' : 'deskTop', { collide: true });
    this.box(0.04, 0.72, 0.7, -0.76, 0.36, 0, 'metal'); this.box(0.04, 0.72, 0.7, 0.76, 0.36, 0, 'metal');
    this.box(1.5, 0.35, 0.02, 0, 0.5, -0.3, 'metal');
    this.box(0.62, 0.38, 0.03, 0, 1.08, -0.25, 'bezel');
    this.box(0.05, 0.25, 0.05, 0, 0.86, -0.28, 'metal'); this.box(0.25, 0.02, 0.18, 0, 0.765, -0.28, 'metal');
    this.box(0.42, 0.02, 0.14, 0, 0.77, 0.05, 'dark'); this.box(0.07, 0.02, 0.1, 0.3, 0.77, 0.06, 'dark');
    this.box(0.2, 0.01, 0.28, -0.5, 0.765, 0.0, 'paper', { ry: 0.2 });
    this.cyl(0.04, 0.1, 0.55, 0.81, -0.1, 'red');
    const scr = screenMesh(0.58, 0.34, screen);
    this.dyn(scr, 0, 1.08, -0.233);
    if (chair) this.chair(0, 0.62, Math.PI);
    this.pop();
    return scr;
  }
  plant(x, z, s = 1) {
    this.push(x, z);
    this.cyl(0.22 * s, 0.45 * s, 0, 0.225 * s, 0, 'pot', { collide: true, rTop: 1.15 });
    this.cyl(0.205 * s, 0.02 * s, 0, 0.44 * s, 0, 'dark');
    for (let i = 0; i < 26; i++) { // arching blades, longer and flatter towards the outside
      const a = i * 2.39996, o = i / 26, l = (0.95 - o * 0.25 + (i % 3) * 0.08) * s;
      this._add(LEAF, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.05 * s, 0.43 * s, Math.sin(a) * 0.05 * s), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 + o * 0.75, Math.PI / 2 - a, 0, 'YXZ')), new THREE.Vector3(l * 0.9, l, l)), 'leaf', false);
    }
    this.pop();
  }
  cabinet(x, z, rot = 0, h = 1.1) {
    this.push(x, z, rot);
    this.box(0.5, h, 0.6, 0, h / 2, 0, 'cabinet', { collide: true });
    for (let i = 0; i < 3; i++) this.box(0.18, 0.02, 0.02, 0, h * (0.25 + i * 0.3), 0.31, 'chrome');
    this.pop();
  }
  sofa(x, z, rot = 0, w = 2) {
    this.push(x, z, rot);
    this.box(w, 0.4, 0.8, 0, 0.25, 0, 'sofa', { collide: true });
    this.box(w, 0.5, 0.2, 0, 0.65, 0.3, 'sofa');
    this.box(0.2, 0.3, 0.8, -w / 2, 0.55, 0, 'sofa'); this.box(0.2, 0.3, 0.8, w / 2, 0.55, 0, 'sofa');
    this.pop();
  }
  meetingTable(x, z, w = 3, d = 1.3, rot = 0) {
    this.push(x, z, rot);
    this.box(w, 0.05, d, 0, 0.75, 0, 'deskWood', { collide: true });
    this.box(0.1, 0.72, d * 0.5, -w / 2 + 0.4, 0.37, 0, 'metal'); this.box(0.1, 0.72, d * 0.5, w / 2 - 0.4, 0.37, 0, 'metal');
    const n = Math.max(2, Math.floor(w / 0.9));
    for (let i = 0; i < n; i++) { const cx = -w / 2 + (i + 0.5) * (w / n); this.chair(cx, d / 2 + 0.35, Math.PI); this.chair(cx, -d / 2 - 0.35, 0); }
    this.pop();
  }
  gift(x, z, s = 0.35, kind = 'giftRed', y = 0, rot = 0) {
    this.push(x, z, rot, y);
    this.box(s, s * 0.8, s, 0, s * 0.4, 0, kind);
    this.box(s * 1.04, s * 0.12, s * 1.04, 0, s * 0.8, 0, kind);
    this.pop();
  }
  // Layered boughs around a dark core, with baubles hung on the tips
  fir({ base, top, wide, tip, rows, around, unit }) {
    this.cone(wide * 0.33, top - base, 0, (top + base) / 2, 0, 'pineDark');
    const balls = ['baubleRed', 'baubleGold', 'baubleBlue', 'baubleSilver']; let n = 0;
    for (let r = 0; r < rows; r++) {
      const f = r / (rows - 1), y = base + f * (top - base), len = wide * (1 - f) + tip * f, cnt = Math.round(around * (1 - f * 0.52));
      for (let i = 0; i < cnt; i++) {
        const j = Math.sin(r * 12.9 + i * 78.2) * 0.5, a = ((i + (r % 2) * 0.5) / cnt) * Math.PI * 2 + j * 0.12, L = len * (0.93 + j * 0.16), w = Math.min(L, 0.62 * unit), pitch = 0.36 - f * 0.55;
        this._add(BOUGH, new THREE.Matrix4().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch + j * 0.1, a, j * 0.25, 'YXZ')), new THREE.Vector3(w, L * 0.8, L)), 'pine', false);
        if ((i + r * 2) % 4 === 0 && r < rows - 1) { const d = L * 0.9; const b = (0.05 - f * 0.012) * unit; this._add(BALL, new THREE.Matrix4().makeScale(b, b, b).setPosition(Math.sin(a) * d, y - Math.sin(pitch) * d - 0.05 * unit, Math.cos(a) * d), balls[n++ % 4], false); }
      }
    }
  }
  christmasTree(x, z, s = 1) {
    this.push(x, z);
    this.cyl(0.35 * s, 0.4 * s, 0, 0.2 * s, 0, 'red', { collide: true });
    this.cyl(0.08 * s, 0.4 * s, 0, 0.5 * s, 0, 'deskWood');
    this.fir({ base: 0.72 * s, top: 2.64 * s, wide: 1.25 * s, tip: 0.2 * s, rows: 13, around: 21, unit: s });
    ['giftRed', 'giftGreen', 'giftBlue', 'giftGold'].forEach((k, i) => this.gift(Math.cos(i * 1.7) * 0.8 * s, Math.sin(i * 1.7) * 0.8 * s, (0.3 + (i % 2) * 0.1) * s, k, 0, i));
    this.pop();
    return this.worldPos(0, 0, 0);
  }
  window(axis, at, from, to, h = 3.2) {
    // floor-to-ceiling window band with mullions
    if (axis === 'x') { this.box(to - from, h - 0.2, 0.04, (from + to) / 2, h / 2, at, 'glass', { collide: true }); for (let x = from; x <= to + 0.01; x += (to - from) / Math.round((to - from) / 1.5)) this.box(0.08, h, 0.12, x, h / 2, at, 'frame'); this.box(to - from, 0.25, 0.3, (from + to) / 2, 0.12, at, 'frame'); }
    else { this.box(0.04, h - 0.2, to - from, at, h / 2, (from + to) / 2, 'glass', { collide: true }); for (let z = from; z <= to + 0.01; z += (to - from) / Math.round((to - from) / 1.5)) this.box(0.12, h, 0.08, at, h / 2, z, 'frame'); this.box(0.3, 0.25, to - from, at, 0.12, (from + to) / 2, 'frame'); }
  }
}

function splitGaps(a, b, gaps) {
  const s = [...gaps].sort((p, q) => p.from - q.from);
  const out = []; let cur = a;
  for (const g of s) { if (g.from > cur) out.push([cur, g.from]); cur = Math.max(cur, g.to); }
  if (cur < b) out.push([cur, b]);
  return out;
}

const screenCache = new Map();
export function sharedScreen(kind) {
  if (!screenCache.has(kind)) screenCache.set(kind, new ScreenTexture(512, 320, SCREENS[kind]));
  return screenCache.get(kind);
}
export function screenMesh(w, h, kind, unique = false) {
  const st = unique ? new ScreenTexture(512, 320, SCREENS[kind]) : sharedScreen(kind);
  const mat = new THREE.MeshBasicMaterial({ map: st.texture, toneMapped: false });
  mat.color.setScalar(0.92);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.screen = st;
  return mesh;
}
export function clearScreenCache() { screenCache.clear(); }
