// First-person controller: WASD + mouse look (pointer lock), arrow-key look fallback,
// drag-to-look when pointer lock is unavailable, circle-vs-AABB collision, footsteps, and a body-like
// camera: steps land with the footfalls, strafing leans, sprinting widens the view, stopping settles.
import * as THREE from 'three';
import { store } from '../core/store.js';
import { audio } from '../core/audio.js';

const EYE = 1.62, RADIUS = 0.3;

export class Player {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom;
    this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0;
    this.keys = new Set(); this.colliders = [];
    this.enabled = false; this.bob = 0; this.stepT = 0; this.dragging = false;
    this.vel = new THREE.Vector2(); this.sway = 0; this.roll = 0; this.dip = 0; this.dipV = 0; this.fov = 70; this.fovTo = 70; this.breath = 0; this.surface = null;
    camera.rotation.order = 'YXZ';
    addEventListener('keydown', (e) => { if (!e.repeat) this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      const locked = document.pointerLockElement === dom;
      if (!locked && !this.dragging) return;
      const s = 0.0022 * store.settings.sensitivity;
      this.yaw -= e.movementX * s;
      this.pitch -= e.movementY * s * (store.settings.invertY ? -1 : 1);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.35);
    });
    dom.addEventListener('mousedown', (e) => { if (document.pointerLockElement !== dom && e.button === 0) this.dragging = true; });
    addEventListener('mouseup', () => (this.dragging = false));
  }
  setColliders(c) { this.colliders = c; }
  teleport(p, yaw = this.yaw, pitch = 0) { this.pos.set(p.x, 0, p.z); this.yaw = yaw; this.pitch = pitch; this.apply(); }
  forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  update(dt) {
    if (this.enabled) {
      const k = this.keys;
      // arrow-key look (accessibility / no-mouse fallback)
      const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
      const tilt = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
      this.yaw += turn * dt * 1.9 * store.settings.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch + tilt * dt * 1.2, -1.35, 1.35);
      const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
      const r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
      const speed = k.has('ShiftLeft') || k.has('ShiftRight') ? 5.2 : 3.0;
      const fw = this.forward(), rt = new THREE.Vector3(-fw.z, 0, fw.x);
      const want = fw.multiplyScalar(f).add(rt.multiplyScalar(r));
      if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
      // smooth acceleration
      const a = 1 - Math.exp(-dt * (want.lengthSq() > 0 ? 9 : 12));
      this.vel.x += (want.x - this.vel.x) * a; this.vel.y += (want.z - this.vel.y) * a;
      const steps = Math.ceil((Math.hypot(this.vel.x, this.vel.y) * dt) / 0.1) || 1;
      for (let i = 0; i < steps; i++) {
        this.pos.x += (this.vel.x * dt) / steps; this.resolve();
        this.pos.z += (this.vel.y * dt) / steps; this.resolve();
      }
      const moving = Math.hypot(this.vel.x, this.vel.y) > 0.3;
      if (moving) {
        const was = Math.floor(this.bob / Math.PI); this.bob += dt * (3.6 + Math.hypot(this.vel.x, this.vel.y) * 1.35);
        if (Math.floor(this.bob / Math.PI) !== was) { audio.play(this.surface?.(this.pos.x, this.pos.z) === 'hard' ? 'stepHard' : 'step'); this.dipV -= speed > 4 ? 0.22 : 0.12; }
      }
    } else { this.vel.set(0, 0); }
    const v = Math.hypot(this.vel.x, this.vel.y), e = 1 - Math.exp(-dt * 8), side = this.vel.x * Math.cos(this.yaw) - this.vel.y * Math.sin(this.yaw);
    this.sway += (Math.min(1, v / 3) - this.sway) * e; this.roll += (-side * 0.0045 - this.roll) * e; this.breath += dt;
    this.dipV += (-this.dip * 160 - this.dipV * 17) * dt; this.dip += this.dipV * dt;
    this.fovTo = 70 + (store.settings.reducedMotion ? 0 : THREE.MathUtils.clamp((v - 3.2) * 3.4, 0, 7));
    this.apply();
  }
  apply() {
    const m = store.settings.reducedMotion ? 0 : 1, w = this.sway * m, lat = Math.sin(this.bob) * 0.022 * w;
    this.camera.position.set(this.pos.x + Math.cos(this.yaw) * lat, EYE + (Math.abs(Math.sin(this.bob)) - 0.6) * 0.036 * w + this.dip * m + Math.sin(this.breath * 1.4) * 0.004 * m, this.pos.z - Math.sin(this.yaw) * lat);
    this.camera.rotation.set(this.pitch + this.dip * 0.25 * m, this.yaw, (this.roll + Math.sin(this.bob) * 0.0032 * w) * m);
  }
  resolve() {
    for (const c of this.colliders) {
      if (!c.enabled || c.maxY < 0.1 || c.minY > 1.8) continue;
      const cx = THREE.MathUtils.clamp(this.pos.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(this.pos.z, c.minZ, c.maxZ);
      const dx = this.pos.x - cx, dz = this.pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < RADIUS * RADIUS) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2), push = RADIUS - d; this.pos.x += (dx / d) * push; this.pos.z += (dz / d) * push; }
        else { // centre inside the box: push out along the smallest axis
          const pens = [[this.pos.x - c.minX + RADIUS, -1, 0], [c.maxX - this.pos.x + RADIUS, 1, 0], [this.pos.z - c.minZ + RADIUS, 0, -1], [c.maxZ - this.pos.z + RADIUS, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          this.pos.x += pens[1] * pens[0]; this.pos.z += pens[2] * pens[0];
        }
      }
    }
  }
}
