// First-person controller: WASD + mouse look (pointer lock), arrow-key look fallback,
// drag-to-look when pointer lock is unavailable, circle-vs-AABB collision, head bob, footsteps.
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
    this.vel = new THREE.Vector2();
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
      const a = Math.min(1, dt * 12);
      this.vel.x += (want.x - this.vel.x) * a; this.vel.y += (want.z - this.vel.y) * a;
      const steps = Math.ceil((Math.hypot(this.vel.x, this.vel.y) * dt) / 0.1) || 1;
      for (let i = 0; i < steps; i++) {
        this.pos.x += (this.vel.x * dt) / steps; this.resolve();
        this.pos.z += (this.vel.y * dt) / steps; this.resolve();
      }
      const moving = Math.hypot(this.vel.x, this.vel.y) > 0.3;
      if (moving) {
        this.bob += dt * (speed > 4 ? 13 : 9);
        this.stepT -= dt; if (this.stepT <= 0) { audio.play('step'); this.stepT = speed > 4 ? 0.3 : 0.45; }
      } else { this.bob *= 0.9; }
    } else { this.vel.set(0, 0); }
    this.apply();
  }
  apply() {
    const bobAmt = store.settings.reducedMotion ? 0 : 0.035;
    this.camera.position.set(this.pos.x, EYE + Math.sin(this.bob) * bobAmt, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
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
