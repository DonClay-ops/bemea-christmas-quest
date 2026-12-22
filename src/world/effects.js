// Visual effects: dusk sky, Dubai-style skyline, snow, holograms, data streams, fairy lights,
// NOVA hologram, keys, fireworks and burst particles. Every effect exposes update(dt, t, magic).
import * as THREE from 'three';
import { tex } from './textures.js';
import { ARC_COLORS } from '../brand/brand.js';

// ---------------------------------------------------------------- sky + skyline
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uMagic: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; uniform float uMagic;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ float y = vP.y;
        vec3 top = mix(vec3(0.02,0.04,0.12), vec3(0.06,0.02,0.16), uMagic);
        vec3 mid = mix(vec3(0.12,0.12,0.32), vec3(0.18,0.08,0.38), uMagic);
        vec3 hor = vec3(0.95,0.48,0.25);
        vec3 c = mix(hor, mid, smoothstep(-0.02,0.18,y)); c = mix(c, top, smoothstep(0.18,0.7,y));
        vec2 sp = floor(vP.xz/(abs(vP.y)+0.3)*300.); float s = step(0.997, h(sp)) * smoothstep(0.15,0.5,y);
        c += s*0.9;
        // aurora when magic rises
        float a = smoothstep(0.2,0.5,y)*smoothstep(0.9,0.5,y)*(0.5+0.5*sin(vP.x*8.+vP.z*5.));
        c += uMagic*a*vec3(0.1,0.6,0.4)*0.6;
        gl_FragColor = vec4(c,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  m.renderOrder = -10;
  return { mesh: m, update: (dt, t, magic) => { mat.uniforms.uMagic.value = magic; } };
}

export function makeSkyline(center = new THREE.Vector3(), count = 160, seed = 7) {
  let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const winTex = tex('cityWindows').clone(); winTex.needsUpdate = true; winTex.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: '#1a2233', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.5 });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2, r = 70 + R() * 180;
    const h = 20 + R() * R() * 140, w = 8 + R() * 14;
    m4.compose(new THREE.Vector3(center.x + Math.cos(a) * r, -40, center.z + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 3, 0)), new THREE.Vector3(w, h + 40, w * (0.7 + R() * 0.6)));
    inst.setMatrixAt(i, m4);
  }
  const g = new THREE.Group(); g.add(inst);
  // stylised supertall tower on the skyline (tiered spire)
  const tmat = new THREE.MeshStandardMaterial({ color: '#7d8aa3', metalness: 0.9, roughness: 0.25, emissive: '#2a3550', emissiveIntensity: 0.6 });
  const tower = new THREE.Group();
  for (let i = 0; i < 9; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(9 - i, 10 - i, 30, 6), tmat); seg.position.y = i * 30; tower.add(seg); }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.2, 80, 6), tmat); spire.position.y = 300; tower.add(spire);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1.5), new THREE.MeshBasicMaterial({ color: '#ff3355' })); tip.position.y = 342; tower.add(tip);
  tower.position.set(center.x - 120, -40, center.z - 170); tower.scale.setScalar(0.9);
  g.add(tower);
  // ground glow
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: '#0a0f1c' }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -40; g.add(ground);
  return { group: g, update: (dt, t) => { tip.material.color.setHSL(0.98, 1, 0.4 + 0.3 * Math.sin(t * 3)); } };
}

// ---------------------------------------------------------------- snow
export function makeSnow(count, box) {
  const pos = new Float32Array(count * 3), spd = new Float32Array(count);
  const { minX, maxX, minY, maxY, minZ, maxZ } = box;
  for (let i = 0; i < count; i++) { pos[i * 3] = minX + Math.random() * (maxX - minX); pos[i * 3 + 1] = minY + Math.random() * (maxY - minY); pos[i * 3 + 2] = minZ + Math.random() * (maxZ - minZ); spd[i] = 0.4 + Math.random() * 0.8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.09, map: dotTexture(), transparent: true, depthWrite: false, color: '#ffffff', opacity: 0.85 });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return {
    mesh: pts,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] -= spd[i] * dt;
        pos[i * 3] += Math.sin(t + i) * 0.2 * dt;
        if (pos[i * 3 + 1] < minY) pos[i * 3 + 1] = maxY;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
let _dot;
export function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _dot = new THREE.CanvasTexture(c); return _dot;
}

// ---------------------------------------------------------------- magic dust (rises with progress)
export function makeMagicDust(count, box, colorA = '#7fd4ff', colorB = '#ffd36b') {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), ph = new Float32Array(count);
  const a = new THREE.Color(colorA), b = new THREE.Color(colorB);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = box.minX + Math.random() * (box.maxX - box.minX); pos[i * 3 + 1] = box.minY + Math.random() * (box.maxY - box.minY); pos[i * 3 + 2] = box.minZ + Math.random() * (box.maxZ - box.minZ);
    const c = Math.random() < 0.5 ? a : b; col.set([c.r, c.g, c.b], i * 3); ph[i] = Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.07, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return {
    mesh: pts,
    update(dt, t, magic) {
      mat.opacity = THREE.MathUtils.clamp((magic - 0.15) * 1.4, 0, 1);
      pts.visible = mat.opacity > 0.01;
      if (!pts.visible) return;
      for (let i = 0; i < count; i++) { pos[i * 3 + 1] += (0.08 + Math.sin(t + ph[i]) * 0.05) * dt; if (pos[i * 3 + 1] > box.maxY) pos[i * 3 + 1] = box.minY; }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- holographic panel
export function holoMaterial(color = '#4fd8ff', map = null) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uMap: { value: map }, uHasMap: { value: map ? 1 : 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uOpacity, uHasMap; uniform vec3 uColor; uniform sampler2D uMap;
      void main(){ float scan = 0.6+0.4*sin(vUv.y*220.-uTime*6.);
        float edge = smoothstep(0.0,0.04,vUv.x)*smoothstep(1.,0.96,vUv.x)*smoothstep(0.,0.04,vUv.y)*smoothstep(1.,0.96,vUv.y);
        float border = 1.0 - smoothstep(0.0,0.02,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
        vec3 c = uColor*(0.25*scan) + uColor*border*1.5;
        if(uHasMap>0.5){ vec3 t = texture2D(uMap,vUv).rgb; c += t*0.9*scan; }
        float flick = 0.92+0.08*sin(uTime*37.);
        gl_FragColor = vec4(c*flick, (0.35*scan*edge+border)*uOpacity); }`,
  });
}
export function makeHoloPanel(w, h, color, map) {
  const mat = holoMaterial(color, map);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return { mesh, mat, update(dt, t) { mat.uniforms.uTime.value = t; } };
}

// ---------------------------------------------------------------- data stream along a path
export function makeDataStream(points, color = '#38c6ff', threshold = 0.35) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.1);
  const geo = new THREE.TubeGeometry(curve, Math.max(20, points.length * 12), 0.025, 6, false);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uOn: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime,uOn; uniform vec3 uColor;
      void main(){ float d = fract(vUv.x*14. - uTime*0.8); float pulse = smoothstep(0.0,0.1,d)*smoothstep(0.5,0.1,d);
        gl_FragColor = vec4(uColor*(0.4+pulse*2.5), (0.25+pulse)*uOn); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, update(dt, t, magic) { mat.uniforms.uTime.value = t; mat.uniforms.uOn.value = THREE.MathUtils.clamp((magic - threshold) * 4, 0, 1); mesh.visible = mat.uniforms.uOn.value > 0.01; } };
}

// ---------------------------------------------------------------- fairy lights (instanced bulbs)
export function makeFairyLights(paths, perMeter = 4) {
  const pts = [];
  for (const p of paths) {
    const curve = new THREE.CatmullRomCurve3(p);
    const n = Math.max(4, Math.floor(curve.getLength() * perMeter));
    for (let i = 0; i <= n; i++) pts.push(curve.getPoint(i / n));
  }
  const geo = new THREE.SphereGeometry(0.03, 6, 4);
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const inst = new THREE.InstancedMesh(geo, mat, pts.length);
  const colors = [...ARC_COLORS, '#ffffff'].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => { m4.setPosition(p); inst.setMatrixAt(i, m4); inst.setColorAt(i, colors[i % colors.length]); });
  const tmp = new THREE.Color();
  let brightness = 0.6, flicker = 0;
  return {
    mesh: inst,
    setFlicker(v) { flicker = v; },
    update(dt, t, magic) {
      brightness = 1.5 + magic * 1.6;
      for (let i = 0; i < pts.length; i++) {
        let k = brightness * (0.6 + 0.4 * Math.sin(t * 2 + i * 0.7));
        if (flicker > 0 && Math.random() < flicker) k *= 0.1;
        tmp.copy(colors[i % colors.length]).multiplyScalar(k); inst.setColorAt(i, tmp);
      }
      inst.instanceColor.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- NOVA, the Christmas Copilot
export function makeNova() {
  const g = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({ color: '#9fe8ff', emissive: '#38b6ff', emissiveIntensity: 2.4, roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.92 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), coreMat); g.add(core);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshBasicMaterial({ color: '#7fdcff', wireframe: true, transparent: true, opacity: 0.35 })); g.add(shell);
  const rings = [];
  ['#ff5a7a', '#ffd36b', '#6bffb0'].forEach((c, i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.45 + i * 0.08, 0.008, 6, 64), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    r.rotation.x = Math.PI / 2 + i * 0.6; g.add(r); rings.push(r);
  });
  // little Santa hat
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#d4122e', emissive: '#5a0010', emissiveIntensity: 1 }));
  hat.position.set(0.05, 0.3, 0); hat.rotation.z = -0.4; g.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color: '#ffffff' })); pom.position.set(0.14, 0.43, 0); g.add(pom);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.03), eyeMat); e1.position.set(-0.07, 0.04, 0.21);
  const e2 = e1.clone(); e2.position.x = 0.07; g.add(e1, e2);
  const light = new THREE.PointLight('#5fc8ff', 3, 5, 2); g.add(light);
  g.visible = false;
  return {
    group: g,
    update(dt, t) {
      if (!g.visible) return;
      core.rotation.y += dt * 0.8; shell.rotation.y -= dt * 0.4; shell.rotation.x += dt * 0.2;
      rings.forEach((r, i) => { r.rotation.z += dt * (0.6 + i * 0.4); });
      g.children.forEach(() => {});
      g.position.y = (g.userData.baseY ?? g.position.y) + Math.sin(t * 2) * 0.06;
      const blink = Math.sin(t * 1.3) > 0.98 ? 0.1 : 1; e1.scale.y = e2.scale.y = blink;
    },
  };
}

// ---------------------------------------------------------------- Christmas keys
export const KEY_DEFS = [
  { level: 1, name: 'Golden Christmas Key', color: '#ffc83d' },
  { level: 2, name: 'Silver Christmas Key', color: '#d9dee8' },
  { level: 3, name: 'Emerald Christmas Key', color: '#2fd17a' },
  { level: 4, name: 'Sapphire Christmas Key', color: '#2f6dff' },
  { level: 5, name: 'Crystal Christmas Key', color: '#bff4ff' },
  { level: 6, name: 'Ruby Christmas Key', color: '#ff2d55' },
  { level: 7, name: 'Diamond Christmas Key', color: '#f2fbff' },
  { level: 8, name: 'Platinum Christmas Key', color: '#c7ccd6' },
  { level: 9, name: 'Royal Christmas Key', color: '#9b5cff' },
  { level: 10, name: 'Legendary BEMEA Key', color: '#ff9e2c' },
];
export function makeKeyMesh(color = '#ffc83d', scale = 1) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.2, emissive: color, emissiveIntensity: 0.6 });
  const g = new THREE.Group();
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 28), mat); bow.position.y = 0.2; g.add(bow);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), mat); star.position.y = 0.2; g.add(star);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 10), mat); shaft.position.y = -0.02; g.add(shaft);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), mat); t1.position.set(0.04, -0.13, 0); g.add(t1);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), mat); t2.position.set(0.03, -0.07, 0); g.add(t2);
  g.scale.setScalar(scale);
  return g;
}

// ---------------------------------------------------------------- burst particles / fireworks
export class Bursts {
  constructor(scene, max = 3000) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.life = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({ size: 0.12, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; scene.add(this.points);
    this.cursor = 0; this.gravity = -2.5;
  }
  emit(origin, count, { speed = 3, colors = [...ARC_COLORS, '#ffffff'], life = 1.6, up = 0 } = {}) {
    const cs = colors.map((c) => new THREE.Color(c));
    for (let k = 0; k < count; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), s = speed * (0.4 + Math.random() * 0.6);
      this.pos.set([origin.x, origin.y, origin.z], i * 3);
      this.vel.set([Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s + up, Math.sin(ph) * Math.sin(th) * s], i * 3);
      const c = cs[k % cs.length]; this.col.set([c.r, c.g, c.b], i * 3);
      this.life[i] = life * (0.6 + Math.random() * 0.4);
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] += this.gravity * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = Math.min(1, this.life[i]); this.col[i * 3] *= 0.995 + f * 0.005; this.col[i * 3 + 1] *= 0.995 + f * 0.005; this.col[i * 3 + 2] *= 0.995 + f * 0.005;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.points.parent?.remove(this.points); }
}

// Pulsing ring + beam marking the current objective (accessibility aid)
export function makeBeacon() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.42, 40), mat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 8, 1, true), mat.clone()); beam.material.opacity = 0.18; beam.position.y = 3; g.add(beam);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), mat.clone()); arrow.rotation.x = Math.PI; g.add(arrow);
  g.visible = false;
  return { group: g, update(dt, t) { ring.scale.setScalar(1 + 0.15 * Math.sin(t * 4)); arrow.position.y = (g.userData.top || 2.3) + Math.sin(t * 3) * 0.1; arrow.rotation.y += dt * 2; } };
}

// ---------------------------------------------------------------- BEMEA brand arcs (3D, glowing)
// Four concentric neon arcs in the logo colours, outer to inner. Each arc can be dimmed or lit
// (setLit), and a bright spark travels along lit arcs. Used as a progress halo around the
// reception logo and as the treasure-chamber portal that ignites during the finale.
export function makeBrandArcs({ radius = 1.6, gap = 0.16, tube = 0.035, from = 0.12, to = 0.88 } = {}) {
  const g = new THREE.Group();
  const arcs = ARC_COLORS.map((col, i) => {
    const r = radius - i * gap;
    // each inner arc is a little shorter, as in the logo
    const a0 = Math.PI * (from + i * 0.03), a1 = Math.PI * (to - i * 0.05);
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 96, a1 - a0), mat);
    mesh.rotation.z = a0; g.add(mesh);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(tube * 1.35, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color('#ffffff'), 0.7).multiplyScalar(1.6), toneMapped: false, transparent: true, depthWrite: false }));
    g.add(spark);
    return { mesh, mat, spark, base: new THREE.Color(col), r, a0, a1, lit: 0, target: 0.18 };
  });
  return {
    group: g,
    // n = how many arcs (outer first) are lit; instant skips the fade
    setLit(n, instant = false) { arcs.forEach((a, i) => { a.target = i < n ? 1 : 0.18; if (instant) a.lit = a.target; }); },
    update(dt, t) {
      arcs.forEach((a, i) => {
        a.lit += (a.target - a.lit) * Math.min(1, dt * 2.5);
        const pulse = a.target > 0.5 ? 1.6 + 0.4 * Math.sin(t * 2.2 + i) : 1;
        a.mat.color.copy(a.base).multiplyScalar(a.lit * pulse); a.mat.opacity = 0.35 + 0.65 * Math.min(1, a.lit);
        const u = (t * (0.35 + i * 0.08) + i * 0.25) % 1; const ang = a.a0 + (a.a1 - a.a0) * u;
        a.spark.position.set(Math.cos(ang) * a.r, Math.sin(ang) * a.r, 0.01);
        a.spark.visible = a.lit > 0.6; a.spark.material.opacity = Math.sin(u * Math.PI);
      });
    },
  };
}
