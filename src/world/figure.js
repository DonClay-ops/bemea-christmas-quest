// Procedural human figure: one SkinnedMesh (one draw call) with a real skeleton. The body is
// lofted from cross-sections with blended bone weights, so knees and elbows bend smoothly.
// Clothing detail (lapels, tie, knitted pattern, fabric weave) is drawn in the shader.
import * as THREE from 'three';

const EYE = { x: 0.0385, y: 1.677, z: 0.0835, r: 0.0205 };

// Rest pose: standing, arms hanging, facing +Z. The character's left side is +X.
export const REST = {
  hips: [0, 0.93, 0], spine: [0, 1.05, 0], chest: [0, 1.2, 0], neck: [0, 1.445, -0.005], head: [0, 1.53, 0],
  mouth: [0, 1.594, 0.088], lids: [0, EYE.y, EYE.z], brows: [0, 1.712, 0.09], hat: [0, 1.83, -0.03],
  eyeL: [EYE.x, EYE.y, EYE.z], eyeR: [-EYE.x, EYE.y, EYE.z],
  armL: [0.182, 1.385, 0], foreL: [0.182, 1.105, 0], handL: [0.182, 0.85, 0], fingL: [0.182, 0.775, 0],
  armR: [-0.182, 1.385, 0], foreR: [-0.182, 1.105, 0], handR: [-0.182, 0.85, 0], fingR: [-0.182, 0.775, 0],
  thighL: [0.095, 0.91, 0], shinL: [0.095, 0.49, 0], footL: [0.095, 0.08, 0],
  thighR: [-0.095, 0.91, 0], shinR: [-0.095, 0.49, 0], footR: [-0.095, 0.08, 0],
};
const HEAD_DROP = 0.035, HEAD_BONES = new Set(['head', 'mouth', 'lids', 'brows', 'hat', 'eyeL', 'eyeR']);
HEAD_BONES.forEach((n) => { REST[n][1] -= HEAD_DROP; });
const PARENT = {
  hips: 'root', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', mouth: 'head', lids: 'head', brows: 'head', hat: 'head', eyeL: 'head', eyeR: 'head',
  armL: 'chest', foreL: 'armL', handL: 'foreL', fingL: 'handL', armR: 'chest', foreR: 'armR', handR: 'foreR', fingR: 'handR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};
const NAMES = ['root', ...Object.keys(PARENT)];
const BI = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const ARM = { a: 0.28, b: 0.255 }, LEG = { a: 0.42, b: 0.41 };

// ---------------------------------------------------------------- material (shared by everyone)
let _mat;
export function figureMaterial() {
  if (_mat) return _mat;
  _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  _mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCol2; attribute vec2 aSurf; varying vec3 vCol2; varying vec2 vSurf; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol2 = aCol2; vSurf = aSurf; vRest = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCol2; varying vec2 vSurf; varying vec3 vRest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float pat = vSurf.y, x = vRest.x, y = vRest.y;
          if (pat > 0.5 && pat < 1.5) {                 // festive knitted jumper
            float u = atan(x, vRest.z) * 5.0, r = (y - 0.9) * 11.0, row = floor(r), f = fract(r);
            float zig = abs(fract(u) - 0.5) * 2.0;
            float m = mod(row, 3.0) < 0.5 ? step(abs(f - 0.25 - zig * 0.5), 0.13)
                    : mod(row, 3.0) < 1.5 ? step(length(vec2(fract(u) - 0.5, (f - 0.5) * 0.9)), 0.2) : 0.0;
            diffuseColor.rgb = mix(diffuseColor.rgb, vCol2, m * 0.9);
            diffuseColor.rgb *= 0.9 + 0.1 * sin(u * 40.0) * sin(r * 28.0);
          } else if (pat > 1.5 && pat < 2.5 && vRest.z > 0.0) { // jacket, shirt and tie
            float v = (y - 1.13) * 0.30, e = abs(x) - v;
            float w = max(fwidth(e), 0.0006);
            float open = (1.0 - smoothstep(-w, w, e)) * step(1.13, y);
            float tie = (1.0 - smoothstep(0.0, w, abs(x) - 0.014 - (1.42 - y) * 0.035));
            vec3 shirt = mix(vCol2, vec3(0.42, 0.03, 0.05), tie);
            float lapel = (1.0 - smoothstep(0.024, 0.026, e)) * step(1.1, y);
            diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.28 * lapel), shirt, open);
            float seam = (1.0 - smoothstep(0.001, 0.003, abs(x))) * step(y, 1.13);
            float btn = 1.0 - smoothstep(0.006, 0.008, min(length(vec2(x - 0.012, y - 1.10)), length(vec2(x - 0.012, y - 1.02))));
            diffuseColor.rgb *= 1.0 - 0.45 * max(seam, btn);
          } else if (pat > 2.5 && vRest.z > 0.0) {       // button shirt
            float pl = 1.0 - smoothstep(0.012, 0.014, abs(x));
            float b = 1.0 - smoothstep(0.004, 0.006, length(vec2(x, (fract((y - 0.9) * 12.0) - 0.5) / 12.0)));
            diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.10 * pl), vCol2, b);
          }
          if (vSurf.x > 0.7) diffuseColor.rgb *= 0.98 + 0.02 * sin(x * 900.0 + vRest.z * 900.0) * sin(y * 900.0);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      // soft edge light: separates people from the background
      .replace('#include <opaque_fragment>', `{ float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
          outgoingLight += diffuseColor.rgb * rim * 0.35 + vec3(0.02) * rim; }
        #include <opaque_fragment>`);
  };
  return _mat;
}

// ---------------------------------------------------------------- mesh builder
class Builder {
  // the head is modelled at a convenient height and lowered onto a natural neck length
  constructor(detail = 1) { this.detail = detail; this.p = []; this.n = []; this.c = []; this.c2 = []; this.s = []; this.si = []; this.sw = []; this.i = []; }
  add(geo, { color, color2 = '#ffffff', rough = 0.7, pat = 0, bone, weights, at, rot, scale }) {
    const g = geo.index ? geo : geo, m = new THREE.Matrix4().compose(new THREE.Vector3(...(at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(scale || [1, 1, 1])));
    g.applyMatrix4(m);
    const pos = g.attributes.position, nor = g.attributes.normal, base = this.p.length / 3, drop = (n) => (HEAD_BONES.has(n) ? HEAD_DROP : 0);
    const col = new THREE.Color(color), col2 = new THREE.Color(color2);
    for (let v = 0; v < pos.count; v++) {
      const w = weights ? weights(v, pos.getX(v), pos.getY(v), pos.getZ(v)) : [[bone, 1]];
      this.p.push(pos.getX(v), pos.getY(v) - drop(w[0][0]), pos.getZ(v)); this.n.push(nor.getX(v), nor.getY(v), nor.getZ(v));
      this.c.push(col.r, col.g, col.b); this.c2.push(col2.r, col2.g, col2.b); this.s.push(rough, pat);
      for (let k = 0; k < 4; k++) { this.si.push(w[k] ? BI[w[k][0]] : 0); this.sw.push(w[k] ? w[k][1] : 0); }
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    g.dispose();
  }
  // rings: [y, radiusX, radiusZ, centreX, centreZ, weights]
  loft(rings, seg, opt, sq = 2) {
    seg = Math.max(8, Math.round(seg * this.detail));
    const pos = [], idx = [], ws = [], up = rings[rings.length - 1][0] > rings[0][0];
    const push = (x, y, z, w) => { pos.push(x, y, z); ws.push(w); };
    for (const [y, rx, rz, cx = 0, cz = 0, w] of rings) for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), e = 2 / sq;
      push(cx + rx * Math.sign(sn) * Math.abs(sn) ** e, y, cz + rz * Math.sign(cs) * Math.abs(cs) ** e, w);
    }
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) {
      const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
      if (up) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
    [0, rings.length - 1].forEach((r) => { // caps
      const [y, , , cx = 0, cz = 0, w] = rings[r], ci = pos.length / 3; push(cx, y, cz, w);
      for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg); if ((r === 0) === up) idx.push(ci, b, a); else idx.push(ci, a, b); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.add(g, { ...opt, weights: (v) => ws[v] });
  }
  build() {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('color', new F(this.c, 3)); g.setAttribute('aCol2', new F(this.c2, 3)); g.setAttribute('aSurf', new F(this.s, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new F(this.sw, 4)); g.setIndex(this.i);
    return g;
  }
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gs = (x, y, z, cx, cy, cz, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));

// Head surface for a unit direction (sculpted jaw, cheeks, eye sockets, nose)
const HC = [0, 1.665, 0.002];
function headPoint(x, y, z, out) {
  let rx = 0.097, ry = 0.126, rz = 0.108;
  if (y < 0) { const k = (-y) ** 1.4; rx *= 1 - 0.3 * k; rz *= 1 - 0.12 * k; }
  let px = x * rx, py = y * ry, pz = z * rz;
  if (z > 0) {
    pz += 0.007 * gs(x, y, z, 0, -0.82, 0.5, 0.42);                         // chin
    pz -= 0.009 * (gs(x, y, z, 0.38, 0.1, 0.9, 0.22) + gs(x, y, z, -0.38, 0.1, 0.9, 0.22)); // eye sockets
    pz += 0.007 * gs(x, y, z, 0, 0.1, 1, 0.13) + 0.012 * gs(x, y, z, 0, -0.05, 1, 0.14) + 0.021 * gs(x, y, z, 0, -0.2, 0.98, 0.145) + 0.004 * (gs(x, y, z, 0.13, -0.24, 0.96, 0.1) + gs(x, y, z, -0.13, -0.24, 0.96, 0.1)); // nose
    const ck = gs(x, y, z, 0.55, -0.22, 0.75, 0.32) + gs(x, y, z, -0.55, -0.22, 0.75, 0.32); px += Math.sign(x) * 0.004 * ck; pz += 0.004 * ck;
  } else pz *= 1.06;
  return out.set(px, py, pz);
}

// `detail` below 1 makes a lighter mesh of the same person for use at a distance
function figureGeometry(look, { seated = false, chair = null, detail = 1 } = {}) {
  const B = new Builder(detail), S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, Math.max(7, Math.round(w * detail)), Math.max(5, Math.round(h * detail)));
  const skin = look.skin, hair = look.hair, elf = !!look.elf;
  const outfit = elf ? '#1d6b3a' : look.outfit, trousers = elf ? '#a3182b' : look.trousers, shirt = elf ? '#f4d37a' : look.accent;
  const style = elf ? 1 : look.top;                    // 1 jumper, 2 jacket, 3 shirt
  const pat = style, cloth = 0.85;
  const col2 = style === 3 ? '#3a3f4a' : shirt;

  // ---- torso
  const T = (a, b) => (b === undefined ? [[a, 1]] : null);
  const mixW = (a, b, k) => [[a, 1 - k], [b, k]];
  const hem = style === 2 ? 0.86 : 0.9;
  B.loft([
    [hem, 0.166, 0.118, 0, -0.004, T('hips')], [0.95, 0.162, 0.117, 0, -0.004, T('hips')], [1.01, 0.153, 0.11, 0, 0, mixW('hips', 'spine', 0.4)],
    [1.07, 0.149, 0.107, 0, 0.002, mixW('spine', 'chest', 0.15)], [1.14, 0.157, 0.112, 0, 0.003, mixW('spine', 'chest', 0.55)], [1.21, 0.169, 0.118, 0, 0.003, T('chest')],
    [1.29, 0.178, 0.119, 0, 0, T('chest')], [1.35, 0.176, 0.11, 0, -0.004, T('chest')], [1.392, 0.163, 0.094, 0, -0.008, T('chest')], [1.422, 0.126, 0.077, 0, -0.01, T('chest')], [1.447, 0.066, 0.06, 0, -0.008, T('chest')],
  ], 32, { color: outfit, color2: col2, rough: cloth, pat }, 2.35);
  // pelvis
  B.loft([[0.84, 0.10, 0.085, 0, -0.006, T('hips')], [0.88, 0.148, 0.108, 0, -0.006, T('hips')], [0.96, 0.152, 0.108, 0, -0.004, T('hips')], [1.0, 0.142, 0.1, 0, 0, T('hips')]], 20, { color: trousers, rough: 0.9 }, 2.3);
  // neck + collar
  B.loft([[1.40, 0.058, 0.058, 0, -0.012, T('chest')], [1.46, 0.0515, 0.054, 0, -0.01, mixW('chest', 'neck', 0.6)], [1.52, 0.05, 0.053, 0, -0.008, T('neck')], [1.6, 0.054, 0.056, 0, -0.008, T('head')]], 16, { color: skin, rough: 0.55 });
  B.loft([[1.4, 0.098, 0.084, 0, -0.01, T('chest')], [1.436, 0.079, 0.075, 0, -0.01, T('chest')], [1.468, 0.063, 0.066, 0, -0.01, T('chest')], [1.472, 0.058, 0.061, 0, -0.01, T('chest')], [1.45, 0.05, 0.05, 0, -0.01, T('chest')]], 28, { color: style === 1 ? outfit : shirt, rough: 0.8 });
  if (!elf) { // ID badge on a clip
    B.add(new THREE.BoxGeometry(0.046, 0.062, 0.004), { color: '#f7f8fa', rough: 0.35, bone: 'chest', at: [-0.09, 1.225, 0.112], rot: [-0.05, -0.32, 0] });
    B.add(new THREE.BoxGeometry(0.046, 0.016, 0.005), { color: '#00A4EE', rough: 0.35, bone: 'chest', at: [-0.09, 1.247, 0.1125], rot: [-0.05, -0.32, 0] });
  } else { // belt
    B.loft([[0.965, 0.168, 0.124, 0, -0.003, T('hips')], [1.005, 0.162, 0.119, 0, -0.001, T('hips')]], 28, { color: '#1a1512', rough: 0.4 }, 2.35);
    B.add(new THREE.BoxGeometry(0.06, 0.05, 0.012), { color: '#f2c14e', rough: 0.25, bone: 'hips', at: [0, 0.985, 0.122] });
  }

  // ---- arms, hands, legs, shoes
  for (const s of [1, -1]) {
    const d = s > 0 ? 'L' : 'R', arm = 'arm' + d, fore = 'fore' + d, hand = 'hand' + d, fing = 'fing' + d, x = 0.182 * s;
    B.loft([
      [1.413, 0.02, 0.034, 0.142 * s, -0.005, mixW('chest', arm, 0.15)], [1.4, 0.038, 0.049, 0.157 * s, -0.004, mixW('chest', arm, 0.4)], [1.372, 0.047, 0.054, 0.171 * s, -0.002, mixW('chest', arm, 0.72)],
      [1.32, 0.049, 0.054, 0.179 * s, 0, T(arm)], [1.23, 0.046, 0.051, x, 0, T(arm)], [1.16, 0.042, 0.046, x, 0, mixW(arm, fore, 0.12)], [1.125, 0.041, 0.045, x, 0, mixW(arm, fore, 0.36)],
      [1.09, 0.041, 0.045, x, 0, mixW(arm, fore, 0.66)], [1.055, 0.041, 0.044, x, 0, mixW(arm, fore, 0.9)], [0.98, 0.038, 0.041, x, 0, T(fore)], [0.885, 0.032, 0.035, x, 0, T(fore)], [0.878, 0.026, 0.028, x, 0, T(fore)],
    ], 14, { color: outfit, color2: col2, rough: cloth });
    B.loft([[0.885, 0.0285, 0.0315, x, 0, T(fore)], [0.866, 0.028, 0.031, x, 0, T(fore)], [0.866, 0.022, 0.025, x, 0, T(fore)]], 14, { color: style === 1 ? outfit : style === 2 ? shirt : outfit, rough: 0.8 });
    const hs = elf ? '#f7f3ea' : skin, hr = elf ? 0.9 : 0.55;
    B.loft([[0.885, 0.02, 0.024, x, 0, T(fore)], [0.85, 0.0185, 0.0235, x, 0, mixW(fore, hand, 0.6)], [0.825, 0.0175, 0.033, x, 0.002, T(hand)], [0.79, 0.0165, 0.0385, x, 0, T(hand)], [0.77, 0.0135, 0.037, x, 0, mixW(hand, fing, 0.5)]], 14, { color: hs, rough: hr }, 2.4);
    [-0.0275, -0.0095, 0.0095, 0.0275].forEach((z, i) => B.add(new THREE.CapsuleGeometry(0.0088, [0.042, 0.054, 0.058, 0.05][i], 3, 7), { color: hs, rough: hr, bone: fing, at: [x, 0.775 - [0.02, 0.027, 0.029, 0.025][i], z], rot: [z * -2, 0, 0] }));
    B.add(new THREE.CapsuleGeometry(0.0105, 0.042, 3, 7), { color: hs, rough: hr, bone: hand, at: [x - 0.006 * s, 0.808, 0.046], rot: [-0.62, 0, 0] });

    const th = 'thigh' + d, sh = 'shin' + d, ft = 'foot' + d, lx = 0.095 * s;
    B.loft([
      [0.955, 0.062, 0.088, 0.082 * s, -0.004, mixW('hips', th, 0.25)], [0.9, 0.08, 0.1, 0.086 * s, -0.004, mixW('hips', th, 0.5)], [0.84, 0.081, 0.093, 0.09 * s, -0.002, mixW('hips', th, 0.85)], [0.74, 0.073, 0.081, lx, 0, T(th)],
      [0.62, 0.063, 0.069, lx, 0.002, T(th)], [0.545, 0.057, 0.062, lx, 0.003, mixW(th, sh, 0.14)], [0.505, 0.055, 0.06, lx, 0.004, mixW(th, sh, 0.4)], [0.47, 0.054, 0.058, lx, 0.002, mixW(th, sh, 0.68)], [0.43, 0.053, 0.057, lx, -0.002, mixW(th, sh, 0.92)],
      [0.32, 0.05, 0.056, lx, -0.006, T(sh)], [0.18, 0.044, 0.049, lx, -0.003, T(sh)], [0.075, 0.046, 0.053, lx, 0.004, T(sh)], [0.075, 0.03, 0.035, lx, 0.004, T(sh)],
    ], 16, { color: trousers, rough: 0.9 });
    // shoe: a flattened ellipsoid with a separate sole
    const shoe = S(1, 18, 12), sp = shoe.attributes.position;
    for (let v = 0; v < sp.count; v++) { const X = sp.getX(v), Y = sp.getY(v), Z = sp.getZ(v); sp.setXYZ(v, X * (0.04 + 0.006 * Z), Math.max(-0.032, Y * (0.05 - 0.014 * sm(-0.1, 1, Z))), Z * 0.13); }
    shoe.computeVertexNormals();
    B.add(shoe, { color: elf ? '#1d6b3a' : look.shoe, rough: 0.32, bone: ft, at: [lx, 0.045, 0.042] });
    B.loft([[0.002, 0.041, 0.13, lx, 0.042, T(ft)], [0.018, 0.043, 0.133, lx, 0.042, T(ft)]], 20, { color: '#15151a', rough: 0.7 }, 2.2);
    if (elf) B.add(S(0.018, 10, 8), { color: '#f2c14e', rough: 0.3, bone: ft, at: [lx, 0.075, 0.175] });
  }

  // ---- head
  const v3 = new THREE.Vector3(), head = S(1, 60, 46), hp = head.attributes.position;
  for (let v = 0; v < hp.count; v++) { headPoint(hp.getX(v), hp.getY(v), hp.getZ(v), v3); hp.setXYZ(v, v3.x, v3.y, v3.z); }
  head.computeVertexNormals(); B.add(head, { color: skin, rough: 0.52, bone: 'head', at: HC });
  const lip = new THREE.Color(skin).lerp(new THREE.Color('#9c3f3f'), 0.42), brow = new THREE.Color(hair).lerp(new THREE.Color(skin), 0.18), blush = new THREE.Color(skin).lerp(new THREE.Color('#d9604f'), 0.22);
  // mouth: dark opening between two lips; the 'mouth' bone scales vertically to speak
  B.add(S(1, 14, 8), { color: '#4a161a', rough: 0.4, bone: 'mouth', at: [0, 1.594, 0.0925], scale: [0.0185, 0.0042, 0.006] });
  B.add(new THREE.TorusGeometry(0.031, 0.0029, 6, 18, 2.0), { color: lip.clone().multiplyScalar(0.55), rough: 0.42, bone: 'head', at: [0, 1.6275, 0.0935], rot: [0.12, 0, -Math.PI / 2 - 1.0] });
  for (const s of [1, -1]) {
    const eb = s > 0 ? 'eyeL' : 'eyeR', at = [EYE.x * s, EYE.y, EYE.z], R = EYE.r;
    B.add(S(R, 18, 14), { color: '#ece8e2', rough: 0.12, bone: eb, at });
    B.add(S(R * 0.56, 16, 10), { color: look.iris || '#4a2f1d', rough: 0.1, bone: eb, at: [at[0], at[1], at[2] + R * 0.66], scale: [1, 1, 0.66] });
    B.add(S(R * 0.3, 12, 8), { color: '#060608', rough: 0.05, bone: eb, at: [at[0], at[1], at[2] + R * 0.86], scale: [1, 1, 0.6] });
    B.add(S(R * 0.09, 6, 5), { color: '#ffffff', rough: 0.05, bone: 'head', at: [at[0] + R * 0.2, at[1] + R * 0.26, at[2] + R * 1.03] });
    // upper lid (rotates down to blink), lower lid, brow
    B.add(new THREE.SphereGeometry(R * 1.09, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.42), { color: skin, rough: 0.55, bone: 'lids', at, rot: [-0.3, 0, 0] });
    B.add(new THREE.SphereGeometry(R * 1.07, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.34), { color: skin, rough: 0.55, bone: 'head', at, rot: [Math.PI + 0.12, 0, 0] });
    B.add(new THREE.CapsuleGeometry(0.0034, 0.027, 3, 7), { color: brow, rough: 0.9, bone: 'brows', at: [0.04 * s, 1.7165, 0.0965], rot: [0, 0.36 * s, Math.PI / 2 - 0.03 * s], scale: [1, 1, 0.8] });
    B.add(S(1, 10, 8), { color: blush, rough: 0.55, bone: 'head', at: [0.049 * s, 1.632, 0.066], scale: [0.018, 0.014, 0.012] });
    B.add(S(1, 10, 10), { color: skin, rough: 0.55, bone: 'head', at: [0.098 * s, 1.662, -0.004], rot: [0, 0.35 * s, 0], scale: [0.0105, 0.029, 0.018] });
    if (elf) B.add(new THREE.ConeGeometry(0.016, 0.075, 8), { color: skin, rough: 0.55, bone: 'head', at: [0.122 * s, 1.694, -0.008], rot: [0, 0, -0.95 * s] });
    if (look.glasses) {
      B.add(new THREE.TorusGeometry(0.028, 0.0022, 6, 24), { color: '#191a1f', rough: 0.3, bone: 'head', at: [0.0395 * s, 1.676, 0.1115], rot: [0, 0.14 * s, 0], scale: [1.08, 0.92, 1] });
      B.add(new THREE.BoxGeometry(0.002, 0.004, 0.098), { color: '#191a1f', rough: 0.3, bone: 'head', at: [0.0845 * s, 1.681, 0.056], rot: [0, -0.32 * s, 0] });
    }
  }
  if (look.glasses) B.add(new THREE.BoxGeometry(0.018, 0.003, 0.003), { color: '#191a1f', rough: 0.3, bone: 'head', at: [0, 1.68, 0.1165] });

  // hair: the scalp surface, raised inside the hairline and tucked under the skin outside it
  const st = elf ? 3 : look.hairStyle, hg = S(1, 44, 34), gp = hg.attributes.position;
  for (let v = 0; v < gp.count; v++) {
    const x = gp.getX(v), y = gp.getY(v), z = gp.getZ(v), front = sm(-0.15, 0.55, z);
    const line = (st === 1 ? -0.62 : -0.5) * (1 - front) + [0.56, 0.5, 0.44, 0.5][st] * front + (st === 1 && front > 0.2 ? x * 0.12 : 0);
    const m = sm(line - 0.05, line + 0.1, y);
    let lift = [0.075, 0.12, 0.13, 0.055][st];
    if (st === 0) lift += 0.05 * sm(0.4, 1, y);
    if (st === 1) lift += 0.10 * sm(0.3, 1, y) + 0.05 * sm(0, 0.8, x) * sm(0.2, 0.8, y);
    if (st === 2) lift += 0.12 * sm(0, 0.9, y) + 0.035 * Math.sin(x * 17 + z * 9) * Math.sin(y * 15 + z * 13);
    lift += 0.008 * Math.sin(x * 46 + z * 20) * sm(0.2, 0.8, y);
    headPoint(x, y, z, v3).multiplyScalar(1 + (lift + 0.06) * m - 0.06); gp.setXYZ(v, v3.x, v3.y, v3.z);
  }
  hg.computeVertexNormals(); B.add(hg, { color: hair, rough: 0.62, bone: 'head', at: HC });
  if (st === 3) { // Santa / elf hat, with a tip that swings on its own bone
    const red = elf ? '#1d6b3a' : '#b5152b';
    B.loft([[1.722, 0.108, 0.12, 0, -0.008, T('head')], [1.735, 0.115, 0.127, 0, -0.008, T('head')], [1.757, 0.115, 0.126, 0, -0.01, T('head')], [1.77, 0.104, 0.116, 0, -0.012, T('head')]], 24, { color: '#f7f5f0', rough: 1 });
    B.loft([[1.75, 0.1, 0.113, 0, -0.012, T('head')], [1.8, 0.09, 0.1, 0, -0.018, T('head')], [1.845, 0.068, 0.074, 0.008, -0.032, mixW('head', 'hat', 0.5)], [1.885, 0.048, 0.05, 0.03, -0.052, T('hat')], [1.905, 0.034, 0.034, 0.062, -0.075, T('hat')], [1.9, 0.02, 0.02, 0.095, -0.092, T('hat')]], 20, { color: red, rough: 0.95 });
    B.add(S(0.026, 12, 10), { color: '#ffffff', rough: 1, bone: 'hat', at: [0.112, 1.888, -0.1] });
  }
  if (elf) { // parcel carried in both arms
    B.add(new THREE.BoxGeometry(0.34, 0.24, 0.26), { color: '#b5152b', rough: 0.5, bone: 'chest', at: [0, 1.1, 0.29] });
    B.add(new THREE.BoxGeometry(0.05, 0.245, 0.265), { color: '#f2c14e', rough: 0.35, bone: 'chest', at: [0, 1.1, 0.29] });
    B.add(new THREE.BoxGeometry(0.345, 0.05, 0.265), { color: '#f2c14e', rough: 0.35, bone: 'chest', at: [0, 1.1, 0.29] });
    for (const s of [1, -1]) B.add(new THREE.TorusGeometry(0.035, 0.01, 6, 14), { color: '#f2c14e', rough: 0.35, bone: 'chest', at: [0.035 * s, 1.245, 0.29], rot: [0, 0.4 * s, 0], scale: [1, 0.7, 1] });
  }
  if (seated && chair !== false) { // office chair that turns with its owner
    const c = { color: '#23262f', rough: 0.9, bone: 'root' }, steel = { color: '#8d939c', rough: 0.3, bone: 'root' };
    B.add(new THREE.BoxGeometry(0.48, 0.075, 0.46, 1, 1, 1), { ...c, at: [0, 0.465, 0.02] });
    B.loft([[0.56, 0.2, 0.03, 0, -0.235, T('root')], [0.66, 0.225, 0.034, 0, -0.25, T('root')], [0.88, 0.22, 0.032, 0, -0.27, T('root')], [0.99, 0.17, 0.026, 0, -0.285, T('root')]], 20, c, 3.2);
    B.add(new THREE.BoxGeometry(0.05, 0.16, 0.02), { ...steel, at: [0, 0.52, -0.235] });
    B.add(new THREE.CylinderGeometry(0.026, 0.03, 0.36, 10), { ...steel, at: [0, 0.26, 0] });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; B.add(new THREE.BoxGeometry(0.28, 0.028, 0.04), { ...steel, at: [Math.cos(a) * 0.14, 0.075, Math.sin(a) * 0.14], rot: [0, -a, 0] }); B.add(S(0.028, 8, 6), { color: '#111216', rough: 0.5, bone: 'root', at: [Math.cos(a) * 0.27, 0.028, Math.sin(a) * 0.27] }); }
  }

  return B.build();
}

// One skinned mesh per person: near and far geometry share the same skeleton
export function buildFigure(look, opts = {}) {
  const near = figureGeometry(look, opts), far = figureGeometry(look, { ...opts, detail: 0.42 });
  const bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), by = Object.fromEntries(NAMES.map((n, i) => [n, bones[i]]));
  for (const n in PARENT) {
    const p = PARENT[n], a = REST[n], q = p === 'root' ? [0, 0, 0] : REST[p];
    by[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); by[p].add(by[n]);
  }
  const mesh = new THREE.SkinnedMesh(near, figureMaterial());
  mesh.add(by.root); by.root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.35); mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, bones: by, near, far };
}

// ---------------------------------------------------------------- two-bone IK
// Rotates `up` and `lo` so that the end of the chain reaches `target` (all in the parent's space).
const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), e3 = new THREE.Vector3(), f1 = new THREE.Vector3(), f2 = new THREE.Vector3(), f3 = new THREE.Vector3(), L = new THREE.Matrix4(), M = new THREE.Matrix4();
export function solveLimb(up, lo, a, b, target, pole, flexSign) {
  f1.copy(target).sub(up.position); const D = THREE.MathUtils.clamp(f1.length(), 0.12, (a + b) * 0.999); f1.normalize();
  const flex = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
  // chain end in the unrotated limb; the elbow points to -Z, a knee to +Z
  e1.set(0, -a - b * Math.cos(flex), -flexSign * b * Math.sin(flex)).normalize();
  e2.set(0, 0, flexSign).addScaledVector(e1, -e1.z * flexSign).normalize();
  f2.copy(pole).addScaledVector(f1, -pole.dot(f1)); if (f2.lengthSq() < 1e-6) f2.set(0, 0, flexSign); f2.normalize();
  L.makeBasis(e1, e2, e3.crossVectors(e1, e2)).transpose(); M.makeBasis(f1, f2, f3.crossVectors(f1, f2)).multiply(L);
  up.quaternion.setFromRotationMatrix(M); lo.rotation.set(flexSign * flex, 0, 0);
}
