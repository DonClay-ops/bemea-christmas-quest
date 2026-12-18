// Stylised procedural employee characters with idle / talk / wave / celebrate animation layers.
// The figure is a placeholder rig: if a record has `model` (GLB), it is loaded instead and its
// animation clips are played by name (Idle / Talk / Wave / Celebrate) when present.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const mats = new Map();
function mat(color, rough = 0.6, extra = {}) {
  const k = color + rough + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
  return mats.get(k);
}
const G = {
  torso: new THREE.CapsuleGeometry(0.2, 0.36, 6, 14),
  head: new THREE.SphereGeometry(0.17, 24, 18),
  limb: new THREE.CapsuleGeometry(0.055, 0.34, 4, 10),
  leg: new THREE.CapsuleGeometry(0.075, 0.5, 4, 10),
  hand: new THREE.SphereGeometry(0.055, 10, 8),
  eye: new THREE.SphereGeometry(0.028, 10, 8),
  pupil: new THREE.SphereGeometry(0.014, 8, 6),
  shoe: new THREE.BoxGeometry(0.12, 0.07, 0.24),
  collar: new THREE.TorusGeometry(0.1, 0.025, 6, 16),
};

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
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  s.scale.set(1.1, 0.34 * H / 160, 1); s.renderOrder = 5;
  return s;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export class Character {
  constructor(record, roleText, { seated = false } = {}) {
    this.record = record; this.seated = seated;
    this.group = new THREE.Group();
    this.group.name = 'npc:' + record.id;
    this.state = 'idle'; this.stateT = 0; this.phase = Math.random() * 10;
    this.lookTarget = null; this.headYaw = 0;
    this._buildProcedural(record.look);
    this.label = labelSprite(record.name, roleText);
    this.label.position.y = (seated ? 1.62 : 2.08) * record.look.height;
    this.group.add(this.label);
    if (record.model) this._loadModel(record.model);
  }

  _buildProcedural(look) {
    const body = new THREE.Group(); this.body = body; this.group.add(body);
    const outfit = mat(look.outfit, 0.75), shirt = mat(look.accent, 0.7), skin = mat(look.skin, 0.55), hair = mat(look.hair, 0.8), shoe = mat('#1d1d22', 0.4);
    const sh = look.height;
    body.scale.setScalar(sh);
    const hipY = this.seated ? 0.5 : 0.86;
    // legs
    this.legs = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(0.1 * s, hipY, 0); body.add(pivot);
      const leg = new THREE.Mesh(G.leg, mat('#2a2d35', 0.8)); leg.position.y = -0.33; pivot.add(leg);
      const foot = new THREE.Mesh(G.shoe, shoe); foot.position.set(0, -0.66, 0.05); pivot.add(foot);
      if (this.seated) pivot.rotation.x = -Math.PI / 2 + 0.05;
      return pivot;
    });
    if (this.seated) this.legs.forEach((p) => { const knee = p.children[0]; knee.position.set(0, -0.25, 0); p.children[1].position.set(0, -0.48, 0.0); });
    // torso
    const torsoY = hipY + 0.34;
    this.torso = new THREE.Group(); this.torso.position.y = torsoY; body.add(this.torso);
    const t = new THREE.Mesh(G.torso, outfit); t.scale.set(1, 1, 0.72); this.torso.add(t);
    const shirtFront = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.3), shirt); shirtFront.position.set(0, 0.12, 0.146); this.torso.add(shirtFront);
    const col = new THREE.Mesh(G.collar, shirt); col.rotation.x = Math.PI / 2; col.position.y = 0.36; this.torso.add(col);
    // head
    this.head = new THREE.Group(); this.head.position.y = 0.55; this.torso.add(this.head);
    const h = new THREE.Mesh(G.head, skin); h.scale.set(1, 1.08, 1); h.position.y = 0.1; this.head.add(h);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), skin); neck.position.y = -0.06; this.head.add(neck);
    const eyeW = mat('#ffffff', 0.2), eyeB = mat('#1b1b1f', 0.2);
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(G.eye, eyeW); e.position.set(0.06 * s, 0.13, 0.145); const p = new THREE.Mesh(G.pupil, eyeB); p.position.z = 0.02; e.add(p); this.head.add(e); return e; });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16, Math.PI), mat('#7a2e2e', 0.6)); smile.rotation.z = Math.PI; smile.position.set(0, 0.04, 0.16); this.head.add(smile);
    this.mouth = smile;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skin); nose.position.set(0, 0.09, 0.17); this.head.add(nose);
    // hair variants (purely stylistic placeholders)
    const st = look.hairStyle;
    if (st === 0) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hair); c.position.y = 0.11; c.rotation.x = -0.25; this.head.add(c); }
    else if (st === 1) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hair); c.position.set(0, 0.1, -0.02); c.rotation.x = -0.35; this.head.add(c); }
    else if (st === 2) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hair); c.position.y = 0.12; c.scale.y = 1.25; c.rotation.x = -0.2; this.head.add(c); }
    else { const c = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hair); c.position.set(0, 0.1, -0.03); c.rotation.x = -0.5; this.head.add(c); }
    // arms
    this.arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(0.25 * s, 0.3, 0); this.torso.add(pivot);
      const upper = new THREE.Mesh(G.limb, outfit); upper.position.y = -0.2; pivot.add(upper);
      const elbow = new THREE.Group(); elbow.position.y = -0.38; pivot.add(elbow);
      const fore = new THREE.Mesh(G.limb, outfit); fore.scale.set(0.9, 0.8, 0.9); fore.position.y = -0.15; elbow.add(fore);
      const hand = new THREE.Mesh(G.hand, skin); hand.position.y = -0.32; elbow.add(hand);
      pivot.rotation.z = 0.12 * s;
      return { pivot, elbow, s };
    });
    if (this.seated) this.arms.forEach((a) => { a.pivot.rotation.x = -0.6; a.elbow.rotation.x = -0.7; });
    body.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    // soft contact shadow
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; this.group.add(shadow);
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

  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; this._playClip(s); }

  update(dt, t, playerPos) {
    if (this.mixer) { this.mixer.update(dt); return; }
    this.stateT += dt;
    if (this.stateDur && this.stateT > this.stateDur) this.setState('idle');
    const ph = t + this.phase;
    // breathing + weight shift
    this.torso.scale.y = 1 + Math.sin(ph * 2.1) * 0.012;
    this.torso.rotation.z = Math.sin(ph * 0.7) * 0.02;
    if (!this.seated) this.body.position.y = Math.abs(Math.sin(ph * 0.7)) * 0.005;
    // blink
    const blink = (Math.sin(ph * 0.9) > 0.985) ? 0.15 : 1; this.eyes.forEach((e) => (e.scale.y = blink));
    // look at player when nearby
    let targetYaw = 0;
    if (playerPos) {
      const wp = new THREE.Vector3(); this.head.getWorldPosition(wp);
      const dx = playerPos.x - wp.x, dz = playerPos.z - wp.z, d = Math.hypot(dx, dz);
      if (d < 5) {
        const worldYaw = Math.atan2(dx, dz); const own = this.group.rotation.y;
        targetYaw = THREE.MathUtils.clamp(wrap(worldYaw - own), -1.1, 1.1);
      }
    }
    this.headYaw += (targetYaw - this.headYaw) * Math.min(1, dt * 4);
    this.head.rotation.y = this.headYaw + Math.sin(ph * 0.5) * 0.04;
    this.head.rotation.x = Math.sin(ph * 0.8) * 0.03;
    const [L, R] = this.arms;
    const base = this.seated ? -0.6 : 0;
    if (this.state === 'talk') {
      // conversational gestures
      R.pivot.rotation.x = base - 0.5 - Math.sin(ph * 4) * 0.25; R.elbow.rotation.x = -0.9 - Math.sin(ph * 5) * 0.2;
      L.pivot.rotation.x = base - 0.3 - Math.sin(ph * 3 + 1) * 0.2; L.elbow.rotation.x = -0.6;
      this.head.rotation.x += Math.sin(ph * 6) * 0.05; this.mouth.scale.y = 1 + Math.abs(Math.sin(ph * 14)) * 0.8;
    } else if (this.state === 'wave') {
      R.pivot.rotation.x = base; R.pivot.rotation.z = -2.5 + Math.sin(ph * 10) * 0.3; R.elbow.rotation.x = -0.3;
    } else if (this.state === 'celebrate') {
      const j = Math.abs(Math.sin(ph * 6));
      L.pivot.rotation.z = 2.6 + j * 0.2; R.pivot.rotation.z = -2.6 - j * 0.2; L.elbow.rotation.x = R.elbow.rotation.x = 0;
      if (!this.seated) this.body.position.y = j * 0.12;
    } else {
      L.pivot.rotation.x = base + Math.sin(ph * 1.1) * 0.04; R.pivot.rotation.x = base - Math.sin(ph * 1.1) * 0.04;
      L.pivot.rotation.z = 0.12 * L.s; R.pivot.rotation.z = 0.12 * R.s;
      L.elbow.rotation.x = R.elbow.rotation.x = this.seated ? -0.7 : -0.12; this.mouth.scale.y = 1;
    }
    if (this.state !== 'wave' && this.state !== 'celebrate') { L.pivot.rotation.z = 0.12 * L.s; R.pivot.rotation.z = 0.12 * R.s; }
  }
}
function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
