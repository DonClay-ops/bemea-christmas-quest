// Employee characters. The figure is a skinned procedural body (figure.js); this file animates it.
// Every channel (hips, spine, hands, feet...) is a spring chasing a target, so poses blend, overshoot
// a little and settle the way people do. Hands and feet are placed with two-bone IK: feet stay
// planted, typing hands stay on the keyboard, and walking feet do not slide.
// If a record has `model` (GLB), it is loaded instead and its clips are played by name
// (Idle / Talk / Wave / Celebrate) when present.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildFigure, solveLimb, REST, ARM, LEG } from './figure.js';

export function labelSprite(name, role) {
  // Long roles wrap onto two lines (split at the comma or space nearest the middle)
  const m = document.createElement('canvas').getContext('2d');
  let fs = 32, lines = [role];
  const fits = (ls, f) => { m.font = `${f}px Segoe UI, Arial, sans-serif`; return ls.every((l) => m.measureText(l).width <= 470); };
  while (!fits(lines, fs) && fs > 24) fs -= 2;
  if (!fits(lines, fs)) {
    const cuts = [...role.matchAll(/, | /g)].map((x) => ({ i: x.index, len: x[0].length, comma: x[0] === ', ' }));
    const mid = role.length / 2, best = cuts.sort((a, b) => (Math.abs(a.i - mid) - (a.comma ? 8 : 0)) - (Math.abs(b.i - mid) - (b.comma ? 8 : 0)))[0];
    lines = best ? [role.slice(0, best.i + (best.comma ? 1 : 0)), role.slice(best.i + best.len)] : [role];
    fs = 30; while (!fits(lines, fs) && fs > 16) fs -= 2;
  }
  const H = lines.length > 1 ? 196 : 160;
  const c = document.createElement('canvas'); c.width = 512; c.height = H; const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,18,36,0.78)'; roundRect(g, 6, 6, 500, H - 12, 30); g.fill();
  g.strokeStyle = 'rgba(255,211,107,0.9)'; g.lineWidth = 4; roundRect(g, 6, 6, 500, H - 12, 30); g.stroke();
  g.fillStyle = '#ffffff'; g.font = 'bold 56px Segoe UI, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(name, 256, 72);
  g.fillStyle = '#ffd36b'; g.font = `${fs}px Segoe UI, Arial, sans-serif`;
  lines.forEach((l, i) => g.fillText(l, 256, 120 + i * (fs + 8)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, transparent: true }));
  s.scale.set(1.1, 0.34 * H / 160, 1); s.renderOrder = 5;
  return s;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const va = V(), vb = V(), vc = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), chestM = new THREE.Matrix4(), hipsM = new THREE.Matrix4(), tmpM = new THREE.Matrix4(), ONE = V(1, 1, 1);
const clamp = THREE.MathUtils.clamp, rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// cheap smooth noise from incommensurate sines, about -1..1
const wob = (t, k) => (Math.sin(t * 1.0 + k * 1.7) + Math.sin(t * 1.73 + k * 4.1) * 0.6 + Math.sin(t * 2.91 + k * 2.3) * 0.3) / 1.9;

class Spring {
  constructor(x = 0, y = 0, z = 0) { this.p = V(x, y, z); this.v = V(); this.t = V(x, y, z); }
  to(x, y, z) { this.t.set(x, y, z); return this; }
  step(dt, w, z = 0.85) { // semi-implicit; stable for the frame times used here
    const n = Math.max(1, Math.ceil(dt * w / 0.35)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v.addScaledVector(vc.copy(this.t).sub(this.p).multiplyScalar(w * w).addScaledVector(this.v, -2 * z * w), h); this.p.addScaledVector(this.v, h); }
    return this.p;
  }
}

// Hand poses, in body space for the left side (x is mirrored for the right): [x, y, z, elbow pole, hand pitch, hand twist, finger curl]
const DOWN = [-0.35, -0.1, -1], OUT = [1, -0.35, -0.6];
const HANDS = {
  rest: [0.215, 0.862, 0.045, DOWN, 0.1, 0.15, 0.45],
  hip: [0.185, 1.0, 0.045, [1, 0, -0.55], -0.5, -0.9, 0.6],
  clasp: [0.04, 0.985, 0.2, OUT, 0.1, -0.9, 0.7],
  crossA: [-0.085, 1.165, 0.185, OUT, -0.1, -1.2, 0.35], crossB: [-0.105, 1.125, 0.15, OUT, -0.1, -1.2, 0.35],
  chin: [0.035, 1.445, 0.165, [0.7, -1, 0.1], -0.35, -0.7, 1.0],
  open: [0.235, 1.12, 0.27, DOWN, -0.25, 1.2, 0.15],
  beat: [0.13, 1.21, 0.3, DOWN, -0.1, -0.2, 0.65],
  point: [0.17, 1.26, 0.37, DOWN, 0.0, -0.9, 0.3],
  heart: [-0.015, 1.255, 0.15, OUT, 0, -1.0, 0.25],
  shrug: [0.3, 1.18, 0.2, [0.4, -1, -0.2], -0.5, 1.7, 0.1],
  carry: [0.182, 1.05, 0.27, [1, -0.4, -0.7], 0, -0.1, 0.5],
};
const GESTURES = [['open', 'open'], ['beat', 'rest'], ['rest', 'beat'], ['open', 'rest'], ['rest', 'open'], ['beat', 'clasp'], ['point', 'rest'], ['heart', 'rest'], ['shrug', 'shrug'], ['clasp', 'clasp']];
const IDLES = [['rest', 'rest'], ['rest', 'rest'], ['clasp', 'clasp'], ['crossA', 'crossB'], ['hip', 'rest'], ['rest', 'hip'], ['chin', 'crossB'], ['hip', 'hip']];

export class Character {
  constructor(record, roleText, { seated = false } = {}) {
    this.record = record; this.seated = seated;
    this.group = new THREE.Group(); this.group.name = 'npc:' + record.id;
    this.state = 'idle'; this.stateT = 0; this.stateDur = 0; this.phase = Math.random() * 100;
    this.home = null;            // yaw to return to (for seated people: facing the desk)
    this.turn = new Spring(); this.speed = 0; this.gait = 0; this.focus = false; this.talking = 0;
    this._build(record.look);
    this.label = labelSprite(record.name, roleText);
    this.labelY = (seated ? 1.72 : 2.08) * record.look.height; this.label.position.y = this.labelY;
    this.labelS = this.label.scale.clone(); this.group.add(this.label);
    if (record.model) this._loadModel(record.model);
  }

  _build(look) {
    this.body = new THREE.Group(); this.body.scale.setScalar(look.height); this.group.add(this.body);
    const f = buildFigure(look, { seated: this.seated }); this.mesh = f.mesh; this.geo = [f.near, f.far]; this.b = f.bones; this.body.add(f.mesh);
    const sh = this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; this.group.add(sh);
    this.hipY = this.seated ? 0.605 : 0.915;
    const S = (...a) => new Spring(...a);
    this.s = { hips: S(0, this.hipY, 0), hipR: S(), spine: S(), chest: S(), head: S(), eyes: S(), brow: S(), hat: S(), L: S(0.2, 0.87, 0.05), R: S(-0.2, 0.87, 0.05), Lp: S(...DOWN), Rp: S(-DOWN[0], DOWN[1], DOWN[2]), Lh: S(), Rh: S(), FL: S(0.1, 0.08, 0), FR: S(-0.1, 0.08, 0) };
    this.pose = ['rest', 'rest']; this.nextPose = rand(1, 8); this.nextGesture = 0; this.lean = 0; this.nextLean = rand(2, 9);
    this.nextBlink = rand(0.5, 5); this.blink = 0; this.gaze = V(); this.nextGaze = 0; this.nod = 0; this.mouthO = 0; this.lookK = 0; this.typeT = rand(0, 5);
  }

  async _loadModel(url) {
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      this.group.remove(this.body);
      this.model = gltf.scene; this.group.add(this.model);
      this.mixer = new THREE.AnimationMixer(this.model);
      this.clips = Object.fromEntries(gltf.animations.map((c) => [c.name.toLowerCase(), c]));
      this._playClip('idle');
    } catch (e) { console.warn('Character model failed, using placeholder:', url, e); }
  }
  _playClip(name) {
    if (!this.mixer || !this.clips[name]) return;
    this.mixer.stopAllAction(); this.mixer.clipAction(this.clips[name]).play();
  }

  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; this.nextGesture = 0; this._playClip(s); }
  headWorld(out) { return this.b.head.getWorldPosition(out).setY(out.y + 0.12 * this.record.look.height); }
  dispose() { this.mesh?.skeleton.dispose(); this.geo?.forEach((g) => g.dispose()); }
  // swap to the lighter mesh when far from the camera (with a margin so it never flickers)
  lod(cam) {
    if (!this.geo) return; const d = Math.hypot(cam.x - this.group.position.x, cam.z - this.group.position.z), far = d > (this.far ? 4.2 : 4.8);
    if (far !== this.far) { this.far = far; this.mesh.geometry = this.geo[far ? 1 : 0]; }
  }

  _hand(side, pose, dx = 0, dy = 0, dz = 0) {
    const L = side === 'L', m = L ? 1 : -1, h = HANDS[pose], s = this.s, ty = pose === 'rest' ? 0 : this.seated ? this.hipY - 0.915 : 0;
    s[side].to(h[0] * m + dx, h[1] + ty + dy, h[2] + dz); s[side + 'p'].to(h[3][0] * m, h[3][1], h[3][2]); s[side + 'h'].to(h[4], h[5] * m, h[6]);
  }

  update(dt, t, playerPos) {
    if (this.mixer) { this.mixer.update(dt); return; }
    const s = this.s, ph = t + this.phase, b = this.b, k = this.record.look.height;
    this.stateT += dt; if (this.stateDur && this.stateT > this.stateDur) this.setState('idle');
    if (this.home === null) { this.home = this.group.rotation.y; this.turn.p.x = this.turn.t.x = this.home; }
    const st = this.state, walking = this.speed > 0.05, talk = st === 'talk', party = st === 'celebrate';

    // ---- where is the player, and do we turn to them?
    let yawTo = 0, pitchTo = 0, near = 1e3;
    if (playerPos) {
      const dx = playerPos.x - this.group.position.x, dz = playerPos.z - this.group.position.z; near = Math.hypot(dx, dz);
      const world = Math.atan2(dx, dz);
      if (!walking) {
        const engage = talk || party || (st === 'wave') || near < (this.engaged ? 3.1 : 2.4);
        this.engaged = engage && near < 9 && near > 0.35;
        const off = wrap(world - this.home), want = this.engaged && (this.seated || Math.abs(off) > 0.6) ? this.home + (this.seated ? off : Math.sign(off) * (Math.abs(off) - 0.3)) : this.home;
        this.turn.t.x = this.turn.p.x + wrap(want - this.turn.p.x);
      }
      yawTo = wrap(world - this.turn.p.x); pitchTo = Math.atan2(playerPos.y - (this.hipY + 0.75) * k, Math.max(0.4, near));
    }
    if (!walking) { this.turn.step(dt, this.seated ? 4.2 : 5, 0.95); this.group.rotation.y = this.turn.p.x; }
    const spin = walking ? 0 : this.turn.v.x;
    const see = near < 5.5 && near > 0.35 && Math.abs(yawTo) < 1.9 && (!this.seated || this.engaged);
    this.lookK += ((see ? 1 : 0) - this.lookK) * Math.min(1, dt * 5);

    // ---- eyes: quick jumps between points, leading the head; irregular blinks
    this.nextGaze -= dt;
    if (this.nextGaze <= 0) { const near1 = see ? 0.05 : 0.3; this.nextGaze = rand(0.35, see ? 1.6 : 2.6); this.gaze.set(rand(-1, 1) * near1, rand(-0.6, 0.5) * near1, 0); if (Math.random() < 0.18) this.nextBlink = 0; }
    this.nextBlink -= dt; if (this.nextBlink <= 0) { this.blink = 1; this.nextBlink = Math.random() < 0.15 ? 0.25 : rand(1.8, 5.5); }
    this.blink = Math.max(0, this.blink - dt * 6.5);
    const lid = Math.sin(Math.min(1, this.blink) * Math.PI);

    const work = this.seated && !this.engaged && !party && Math.abs(spin) < 0.5;
    const breath = Math.sin(ph * (party ? 3.2 : 1.55)), sway = wob(ph * 0.45, 1);
    // ---- base posture
    let hx = 0, hy = this.hipY, hz = 0, tilt = 0, hipYaw = 0, lean = 0.02, twist = 0, bend = 0, headX = 0, headZ = wob(ph * 0.5, 5) * 0.025, w = 9;
    if (this.seated) { hz = -0.03; lean = work ? 0.13 + 0.05 * this.lean : 0.0 - 0.05 * this.lean; }
    else { hx = sway * 0.022; tilt = -sway * 0.035; }
    this.nextLean -= dt; if (this.nextLean <= 0) { this.lean = rand(-1, 1); this.nextLean = rand(4, 10); }

    // ---- hands
    let L = 'rest', R = 'rest', lx = 0, ly = 0, lz = 0, rx = 0, ry = 0, rz = 0, hw = 8.5;
    if (st === 'wave' && !walking) {
      s.R.to(-0.34, this.hipY + 0.74, 0.12); s.Rp.to(-1, -0.6, -0.2); s.Rh.to(Math.sin(ph * 11) * 0.12, 1.3, 0.08); R = null; rz = 0; s.R.t.x += Math.sin(ph * 9) * 0.085; hw = 13; headZ += 0.06;
    } else if (party) {
      const beat = ph * 7.2, hop = this.seated ? 0 : Math.max(0, Math.sin(beat)); this.hop = hop * hop * 0.11;
      hy += (this.seated ? 0 : -0.05 * Math.max(0, -Math.sin(beat)) + this.hop); const up = this.hipY + 0.83 + 0.07 * Math.sin(beat);
      s.L.to(0.25 + 0.06 * Math.sin(beat * 0.5), up, 0.08); s.R.to(-0.25 + 0.06 * Math.sin(beat * 0.5), up, 0.08); s.Lp.to(1, -0.3, 0); s.Rp.to(-1, -0.3, 0); s.Lh.to(0, 1, 0.1); s.Rh.to(0, -1, 0.1);
      L = R = null; hw = 15; w = 15; twist = Math.sin(beat * 0.5) * 0.16; tilt += Math.sin(beat * 0.5) * 0.06; headZ += Math.sin(beat * 0.5) * 0.09;
    } else if (talk) {
      this.nextGesture -= dt;
      if (this.nextGesture <= 0) { this.nextGesture = rand(1.0, 2.3); this.pose = pick(GESTURES); if (Math.random() < 0.5) this.nod = 1; }
      [L, R] = this.pose; const g = Math.sin(ph * 5.2) * 0.6 + Math.sin(ph * 8.7) * 0.4;
      if (L !== 'rest' && L !== 'clasp') { ly = g * 0.022; lx = wob(ph * 2, 2) * 0.018; } if (R !== 'rest' && R !== 'clasp') { ry = Math.sin(ph * 5.2 + 0.7) * 0.02; rx = wob(ph * 2, 7) * 0.018; }
      lean += 0.035 + 0.02 * wob(ph * 1.3, 3); twist = wob(ph * 0.9, 4) * 0.08; if (L === 'shrug') { headZ += 0.1; }
    } else if (!walking && !this.seated) {
      this.nextPose -= dt; if (this.nextPose <= 0) { this.nextPose = rand(6, 14); this.pose = pick(IDLES); }
      [L, R] = this.pose; hw = 5; if (L === 'chin') { headX += 0.06; headZ += 0.05; } if (L === 'crossA') lean -= 0.03;
    } else if (work) {
      // bursts of typing, pauses to read, and the right hand visiting the mouse
      this.typeT += dt; const c = this.typeT % 11, typing = c < 6.2, mouse = c > 7.4, tap = (o) => (typing ? Math.max(0, Math.sin(ph * 17 + o)) * 0.011 : 0);
      s.L.to(0.105 + wob(ph * 1.6, 2) * 0.02, 0.832 + tap(0), 0.405); s.Lp.to(0.7, -1, -0.5); s.Lh.to(0.02 + tap(1) * 6, -1.25, 0.35 + tap(2) * 14);
      if (mouse) s.R.to(-0.29 + wob(ph * 2.2, 9) * 0.02, 0.828, 0.41 + wob(ph * 1.9, 6) * 0.02); else s.R.to(-0.105 + wob(ph * 1.7, 5) * 0.02, 0.832 + tap(2.4), 0.405);
      s.Rp.to(-0.7, -1, -0.5); s.Rh.to(0.02 + tap(3) * 6, 1.25, 0.35 + tap(4) * 14); L = R = null; hw = 13; headX = 0.1 + (typing ? 0.09 * Math.max(0, wob(ph * 0.8, 8)) : 0);
    } else if (this.seated) { // turned to the visitor, hands on lap
      s.L.to(0.12, 0.685, 0.3); s.R.to(-0.12, 0.685, 0.3); s.Lp.to(1, -0.2, -0.6); s.Rp.to(-1, -0.2, -0.6); s.Lh.to(0.1, -1.35, 0.35); s.Rh.to(0.1, 1.35, 0.35); L = R = null; hw = 6;
    }
    if (this.seated && L === 'rest') { s.L.to(0.12, 0.685, 0.3); s.Lp.to(1, -0.2, -0.6); s.Lh.to(0.1, -1.35, 0.35); L = null; }
    if (this.seated && R === 'rest') { s.R.to(-0.12, 0.685, 0.3); s.Rp.to(-1, -0.2, -0.6); s.Rh.to(0.1, 1.35, 0.35); R = null; }

    // ---- feet
    let fl = 0, fr = 0, wf = 14; // foot pitch
    if (walking) {
      const S = 0.27; this.gait += (Math.PI * this.speed * dt) / (2 * S * k); const g = this.gait;
      const foot = (p) => { p = ((p % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (p < Math.PI) { const late = Math.max(0, (p - 2.3) / 0.84), early = Math.max(0, 1 - p / 0.45); return [S - (2 * S * p) / Math.PI, late * 0.055, late * 0.55 - early * 0.28]; }
        const u = (p - Math.PI) / Math.PI, e = u * u * (3 - 2 * u); return [-S + 2 * S * e, 0.055 * (1 - u) + 0.085 * Math.sin(Math.PI * u), 0.75 * (1 - u) * (1 - u) - 0.28 * u * u]; };
      const A = foot(g), B = foot(g + Math.PI); s.FL.to(0.075, 0.08 + A[1], A[0]); s.FR.to(-0.075, 0.08 + B[1], B[0]); fl = A[2]; fr = B[2]; wf = 60;
      hy += -0.045 - 0.018 * Math.cos(2 * g); hx = -0.02 * Math.sin(g); hipYaw = 0.1 * Math.cos(g); twist = -0.17 * Math.cos(g); tilt = 0.035 * Math.sin(g); lean = 0.05; w = 26;
      if (this.record.look.elf) { L = R = 'carry'; ly = ry = Math.sin(2 * g) * 0.008; twist *= 0.45; }
      else { s.L.to(0.225, 0.89 + 0.05 * Math.abs(Math.cos(g)), 0.06 - 0.2 * Math.cos(g)); s.R.to(-0.225, 0.89 + 0.05 * Math.abs(Math.cos(g)), 0.06 + 0.2 * Math.cos(g)); s.Lp.to(...DOWN); s.Rp.to(0.35, -0.1, -1); s.Lh.to(0.1, 0.15, 0.5); s.Rh.to(0.1, -0.15, 0.5); L = R = null; }
      hw = 24;
    } else if (this.seated) { const far = work ? 0.36 : 0.3; s.FL.to(0.13, 0.08, far + 0.04 * this.lean); s.FR.to(-0.13, 0.08, far - 0.05 * this.lean); if (Math.abs(spin) > 0.25) { s.FL.t.y = s.FR.t.y = 0.11; } }
    else {
      const stepL = Math.max(0, Math.sin(ph * 9)) * Math.min(1, Math.abs(spin) * 0.9) * 0.06, stepR = Math.max(0, -Math.sin(ph * 9)) * Math.min(1, Math.abs(spin) * 0.9) * 0.06;
      s.FL.to(0.105, 0.08 + stepL, 0.015); s.FR.to(-0.105, 0.08 + stepR, -0.02); if (party) { s.FL.t.y += this.hop; s.FR.t.y += this.hop; fl = fr = this.hop * 4; wf = 30; }
      if (this.record.look.elf && !party && st !== 'wave') { L = R = 'carry'; } else if (this.record.look.elf && st === 'wave') L = 'carry';
    }
    if (L) this._hand('L', L, lx, ly, lz); if (R) this._hand('R', R, rx, ry, rz);

    // ---- step the springs and write the skeleton
    if (this.nod > 0) { headX += Math.sin(this.nod * Math.PI * 2) * 0.09; this.nod = Math.max(0, this.nod - dt * 2.1); }
    const lk = this.lookK, yawC = clamp(yawTo, -1.5, 1.5) * lk, pitC = clamp(pitchTo, -0.5, 0.5) * lk, scan = (1 - lk) * (work ? wob(ph * 0.5, 3) * 0.1 : wob(ph * 0.33, 3) * 0.38);
    const H = s.hips.to(hx, hy, hz).step(dt, w, 0.9), HR = s.hipR.to(0, hipYaw, tilt).step(dt, w, 0.9);
    const SP = s.spine.to(lean + bend + breath * 0.008, twist * 0.4 + yawC * 0.1, -tilt * 0.7).step(dt, w), CH = s.chest.to(lean * 0.6 - breath * 0.012, twist * 0.6 + yawC * 0.15, -tilt * 0.5).step(dt, w * 0.9, 0.75);
    const HD = s.head.to(headX - pitC * 0.6 - lean * 1.1, yawC * 0.55 + scan - twist * 0.6, headZ - yawC * 0.05).step(dt, 7.5, 0.8);
    b.hips.position.copy(H); b.hips.rotation.set(HR.x, HR.y, HR.z); b.spine.rotation.set(SP.x, SP.y, SP.z); b.chest.rotation.set(CH.x, CH.y, CH.z); b.chest.scale.set(1 + breath * 0.006, 1, 1 + breath * 0.014);
    b.neck.rotation.set(HD.x * 0.4, HD.y * 0.4, HD.z * 0.4); b.head.rotation.set(HD.x * 0.6, HD.y * 0.6, HD.z * 0.6);
    const E = s.eyes.to(clamp(yawTo * lk - SP.y - CH.y - HD.y, -0.5, 0.5) * lk + this.gaze.x, clamp(-pitC * 0.4, -0.3, 0.3) - this.gaze.y, 0).step(dt, 38, 1);
    b.eyeL.rotation.set(E.y, E.x, 0); b.eyeR.rotation.set(E.y, E.x, 0); b.lids.rotation.x = E.y * 0.4 + lid * 1.0 - (party ? 0.08 : 0);
    const BR = s.brow.to(talk ? 0.004 + 0.005 * wob(ph * 2.3, 6) : party ? 0.008 : 0.002 * wob(ph * 0.4, 6), 0, 0).step(dt, 14); b.brows.position.y = REST.brows[1] - REST.head[1] + BR.x;
    // mouth: syllables while talking, open smile while celebrating
    const syl = talk ? Math.max(0, Math.sin(ph * 15) * 0.55 + Math.sin(ph * 23.7 + 1) * 0.45) * (0.55 + 0.45 * Math.sin(ph * 3.1)) : party ? 0.75 : 0;
    this.mouthO += (syl - this.mouthO) * Math.min(1, dt * 26); b.mouth.scale.set(1 + (party ? 0.12 : -0.12 * this.mouthO), 0.12 + this.mouthO * 2.4, 1); b.mouth.position.y = REST.mouth[1] - REST.head[1] - this.mouthO * 0.002;
    const HT = s.hat.to(-HD.x * 0.6 - s.hips.v.y * 0.5, 0, -s.head.v.y * 0.12 - spin * 0.16 - HR.z).step(dt, 9, 0.22); b.hat.rotation.set(clamp(HT.x, -0.6, 0.6), 0, clamp(HT.z, -0.7, 0.7));

    // legs
    hipsM.compose(H, b.hips.quaternion, ONE); tmpM.copy(hipsM).invert(); qb.copy(b.hips.quaternion).invert();
    for (const d of ['L', 'R']) {
      const f = s['F' + d].step(dt, wf, 1), th = b['thigh' + d], sh = b['shin' + d], m = d === 'L' ? 1 : -1;
      solveLimb(th, sh, LEG.a, LEG.b, va.copy(f).applyMatrix4(tmpM), vb.set((this.seated ? 0.25 : 0.1) * m, 0, 1).applyQuaternion(qb), 1);
      qa.copy(b.hips.quaternion).multiply(th.quaternion).multiply(sh.quaternion).invert(); b['foot' + d].quaternion.copy(qa).multiply(qb.clone().setFromEuler(eu.set(d === 'L' ? fl : fr, walking ? 0 : 0.14 * m, 0))); qb.copy(b.hips.quaternion).invert();
    }
    // arms
    tmpM.compose(b.spine.position, b.spine.quaternion, ONE); chestM.copy(hipsM).multiply(tmpM); tmpM.compose(b.chest.position, b.chest.quaternion, ONE); chestM.multiply(tmpM).invert(); qb.setFromRotationMatrix(chestM);
    for (const d of ['L', 'R']) {
      const h = s[d].step(dt, hw, 0.82), p = s[d + 'p'].step(dt, hw, 1), r = s[d + 'h'].step(dt, hw * 1.3, 0.75);
      solveLimb(b['arm' + d], b['fore' + d], ARM.a, ARM.b, va.copy(h).applyMatrix4(chestM), vb.copy(p).normalize().applyQuaternion(qb), -1);
      b['hand' + d].rotation.set(r.x, r.y, 0); b['fing' + d].rotation.set(0, 0, 0); b['fing' + d].rotation.z = -r.z * (d === 'L' ? 1 : -1) * 0.9;
    }

    // ---- name label: fades with distance and steps aside while this person has the floor
    const la = (this.focus ? 0 : 1) * clamp((11 - near) / 3, 0.0, 1); const lm = this.label.material; lm.opacity += (la - lm.opacity) * Math.min(1, dt * 6); this.label.visible = lm.opacity > 0.02;
    const ls = clamp(near / 2.6, 0.42, 1); this.label.scale.set(this.labelS.x * ls, this.labelS.y * ls, 1);
    this.label.position.y = this.labelY - (1 - ls) * 0.08 + (H.y - this.hipY) * 0.5;
  }
}

// Someone who walks a loop, slows for corners, and stops to greet the player.
export class Walker {
  constructor(record, title, path, speed = 0.95) {
    this.char = new Character(record, title); this.path = path.map(([x, z]) => V(x, 0, z)); this.i = 1; this.max = speed; this.v = 0; this.greeted = 0;
    this.group = this.char.group; this.group.position.copy(this.path[0]); const a = this.path[1].clone().sub(this.path[0]); this.yaw = this.group.rotation.y = Math.atan2(a.x, a.z);
  }
  update(dt, t, pp) {
    const p = this.group.position, c = this.char, tgt = this.path[this.i]; va.copy(tgt).sub(p);
    if (va.length() < 0.5) this.i = (this.i + 1) % this.path.length;
    const want = Math.atan2(va.x, va.z), d = wrap(want - this.yaw); let near = 99, ahead = false;
    if (pp) { const dx = pp.x - p.x, dz = pp.z - p.z; near = Math.hypot(dx, dz); ahead = Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) < 1.3; }
    const stop = near < 0.75 || (near < 1.7 && ahead) || (this.held && near < 2.1); this.held = stop;
    this.v += ((stop ? 0 : this.max * (1 - Math.min(0.55, Math.abs(d) * 0.5))) - this.v) * Math.min(1, dt * 5);
    const moving = this.v > 0.12;
    if (moving) { this.yaw += clamp(d, -2.4 * dt, 2.4 * dt); p.x += Math.sin(this.yaw) * this.v * dt; p.z += Math.cos(this.yaw) * this.v * dt; this.group.rotation.y = this.yaw; c.home = this.yaw; c.turn.p.x = c.turn.t.x = this.yaw; c.turn.v.x = 0; }
    this.greeted -= dt; if (stop && !moving && this.greeted <= 0 && near < 2) { this.greeted = 14; c.setState('wave', 2.4); }
    c.speed = moving ? this.v : 0; if (!moving && !stop) this.yaw = this.group.rotation.y; c.update(dt, t, pp);
    if (!moving) this.yaw = this.group.rotation.y;
  }
}
