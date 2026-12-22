// Game engine: renderer + post-processing, office loading, NPCs, interaction, objective
// beacon, magic transformation, cinematics, key awards, elevator transition and finale.
import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { store } from '../core/store.js';
import { audio } from '../core/audio.js';
import { computeScore } from '../core/scoring.js';
import { EMPLOYEES, HELPERS } from '../config/employees.js';
import { makeMaterials, clearScreenCache, sharedScreen } from '../world/kit.js';
import { ScreenTexture, SCREENS } from '../world/textures.js';
import { buildOffice903 } from '../world/office903.js';
import { buildOffice207 } from '../world/office207.js';
import { makeSky, makeSkyline, makeNova, Bursts, makeBeacon, makeKeyMesh, KEY_DEFS, dotTexture } from '../world/effects.js';
import { ARC_COLORS, BRAND } from '../brand/brand.js';
import { Character, Walker } from '../world/character.js';
import { ScenePass } from '../world/postfx.js';
import { Player } from './player.js';
import { LEVELS, levelDef, registerLevelInteractions, applyWorldState, NOVA } from './levels.js';
import { say, toast, cineStart, cineCaption, cineEnd, flash, dialogueOpen, modalOpen } from '../ui/ui.js';

const NPC_PLACEMENTS = {
  '903': [['jilna', 'jilna'], ['altaf', 'altaf'], ['sohail', 'sohail'], ['zeshan', 'zeshan'], ['daniel', 'daniel'], ['tanver', 'tanver'], ['supriya', 'supriya'], ['shilpaP', 'shilpaCRM'], ['henna', 'henna'], ['muteeb', 'muteeb'], ['arslan', 'arslan'],
    ['shilpaN', 'shilpaHR'], ['swetha', 'swetha'], ['mubeen', 'mubeen'], ['clay', 'clay'], ['fafroune', 'fafroune'], ['angel', 'angel'], ['tasneem', 'tasneem'], ['fazil', 'fazil']],
  '207': [['claire', 'claire'], ['sairam', 'sairam'], ['akhil', 'akhil'], ['mir', 'mir'], ['zakir', 'zakir'], ['jawad', 'jawad'], ['umair', 'umair']],
};
const LADDER = [['high', 1], ['medium', 1], ['medium', 0.8], ['medium', 0.67], ['low', 1]];
const QUALITY = {
  low: { pr: 1, bloom: false, shadows: 0 },                                         // direct render, for very old PCs
  medium: { pr: 1, bloom: true, shadows: 1024, ao: true, reflect: true, every: 3, aa: 2 },   // integrated graphics
  high: { pr: 1.75, bloom: true, shadows: 2048, ao: true, reflect: true, every: 1, aa: 4 },  // graphics card
};
// Workshop helpers on their rounds: closed loops kept clear of furniture
const WALKERS = {
  '903': [['tinsel', [[-2.9, 6.2], [2.7, 6.2], [2.9, 1.6], [-2.6, 1.5]]], ['pepper', [[-13.4, 5.4], [-13.4, -2.6], [-9.6, -2.6], [-9.6, 4.6]]]],
  '207': [['nutmeg', [[-4.4, 4.4], [4.4, 4.4], [4.4, 0.8], [-4.4, 0.8]]]],
};
const POLISHED = { '903': [[-8, 8, 0, 10], [-8, 8, -12, 0]], '207': [[-5, 5, 6, 12]] };

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'loading';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#0a1022', 60, 420);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.08, 900);
    this.materials = makeMaterials();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.34;

    // lights
    this.hemi = new THREE.HemisphereLight('#dfe8ff', '#5a4a3a', 0.6); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe3c4', 1.5); this.sun.position.set(30, 40, 20);
    this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 5; this.sun.shadow.intensity = 0.8;
    this.renderer.shadowMap.autoUpdate = false; this._shadowN = 0;
    this.scene.add(this.sun, this.sun.target);
    this.ambient = new THREE.AmbientLight('#ffffff', 0.08); this.scene.add(this.ambient);

    this.sky = makeSky(); this.scene.add(this.sky.mesh);
    this.nova = makeNova(); this.scene.add(this.nova.group);
    this.bursts = new Bursts(this.scene, 4000);
    this.beacon = makeBeacon(); this.scene.add(this.beacon.group);
    this.focusRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#ffd36b', transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
    this.focusRing.scale.setScalar(0.26); this.focusRing.visible = false; this.focusRing.renderOrder = 20; this.scene.add(this.focusRing);

    this.player = new Player(this.camera, canvas);
    this.interacts = []; this.zones = []; this.npcs = []; this.fx = []; this.globalFx = [];
    this.magic = 0; this.magicBoost = 0; this.time = 0; this.focus = null;
    this.lockWorks = false; this.animatedScreens = new Set();
    this._saveT = 0; this._hudT = 0; this._novaJokeT = 150;

    this.composer = new EffectComposer(this.renderer);
    this.composer.renderTarget1.depthBuffer = this.composer.renderTarget2.depthBuffer = false;
    this.scenePass = new ScenePass(this.scene, this.camera); this.composer.addPass(this.scenePass);
    this.walkers = []; this.dof = 0; this.focusDist = 3; this.speaker = null;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.45, 1.05);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // Software renderers (no GPU acceleration) get Low quality straight away
    let soft = false;
    try { const gl = this.renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; soft = /swiftshader|llvmpipe|software|basic render/i.test(name); this.gpuName = name; } catch { /* ignore */ }
    this.softwareGL = soft;
    this.applyQuality(store.settings.graphics === 'auto' ? (soft ? 'low' : 'medium') : store.settings.graphics);
    addEventListener('resize', () => this.resize()); this.resize();
    this.fpsSamples = []; this.tuneStep = this.quality === 'low' ? 4 : 1; this.tunedDown = false; this.autoTuned = store.settings.graphics !== 'auto';
  }

  // ------------------------------------------------------------ quality & sizing
  // scale < 1 draws the 3D view at a lower resolution (text and menus stay sharp)
  applyQuality(q, scale = 1) {
    this.quality = q; this.renderScale = scale; const Q = QUALITY[q];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr) * scale); this.scenePass.setSamples(Q.aa || 0);
    this.bloom.enabled = Q.bloom;
    this.scenePass.ao = !!Q.ao; this.scenePass.reflect = !!Q.reflect; this.shadowEvery = Q.every || 1;
    if (Q.shadows && this.sun.shadow.mapSize.x !== Q.shadows) { this.sun.shadow.mapSize.set(Q.shadows, Q.shadows); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    if (this.renderer.shadowMap.enabled !== !!Q.shadows) {
      this.renderer.shadowMap.enabled = !!Q.shadows; this.sun.castShadow = !!Q.shadows;
      this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    }
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    if (this.quality !== 'high') this.bloom.setSize(w / 2, h / 2); // the glow is blurred anyway
  }

  // ------------------------------------------------------------ office loading
  loadOffice(name) {
    this.npcs.forEach((n) => n.char.dispose()); this.walkers.forEach((w) => w.char.dispose()); this.speaker = null;
    if (this.world) { this.world.kit.dispose(); clearScreenCache(); this.scene.remove(this.skyline.group); }
    this.interacts = []; this.zones = []; this.npcs = []; this.animatedScreens.clear(); this.cloud = null;
    this.office = name;
    const build = name === '903' ? buildOffice903 : buildOffice207;
    this.world = build(this.scene, this.materials, this.quality);
    this.A = this.world.anchors; this.doors = this.world.doors; this.screens = this.world.screens;
    this.fx = [...this.world.fx];
    this.skyline = makeSkyline(this.world.center, this.quality === 'low' ? 90 : 170, name === '903' ? 7 : 11);
    this.scene.add(this.skyline.group); this.fx.push(this.skyline);
    // NPCs
    for (const [id, anchorKey, roleIdx = 0] of NPC_PLACEMENTS[name]) {
      const rec = EMPLOYEES[id], a = this.A[anchorKey];
      const roleText = rec.roles[roleIdx] ?? rec.roles[0];
      const ch = new Character(rec, roleText, { seated: !!a.seated });
      ch.group.position.copy(a.pos); ch.group.rotation.y = (a.rot || 0) + (a.seated ? Math.PI : 0); // seated colleagues work at their desk and turn round to visitors
      this.world.kit.root.add(ch.group);
      this.npcs.push({ record: rec, slot: roleIdx, roleText, char: ch, group: ch.group, anchorKey });
      if (!a.seated) this.world.kit.wallCollider(a.pos.x - 0.25, a.pos.x + 0.25, a.pos.z - 0.25, a.pos.z + 0.25, 'npc');
    }
    this.walkers = WALKERS[name].map(([id, path]) => { const w = new Walker(HELPERS[id], 'Workshop Helper', path); this.world.kit.root.add(w.group); return w; });
    this.world.kit.finalize();
    this.scenePass.setFloors(POLISHED[name]);
    this.player.surface = (x, z) => (POLISHED[name].some(([a, b, c, d]) => x > a && x < b && z > c && z < d) ? 'hard' : 'soft');
    this.player.setColliders(this.world.kit.colliders);
    this.nova.group.visible = false;
    // animated shared screens
    ['alert', 'powerbi'].forEach((k) => this.animatedScreens.add(sharedScreen(k)));
    if (this.A.recComputer) this.animatedScreens.add(this.A.recComputer.screen);
    this.A.dashboard && this.animatedScreens.add(this.A.dashboard.mesh.userData.screen);
    if (store.run) { registerLevelInteractions(this); applyWorldState(this); }
    this.scene.fog.color.set(name === '903' ? '#0a1022' : '#0c0a22');
  }

  // ------------------------------------------------------------ interactions
  addInteract(def) { this.interacts.push(def); return def; }
  addZone(def) { this.zones.push(def); return def; }
  findFocus() {
    const cam = this.camera.position, dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
    let best = null, bestScore = Infinity;
    for (const it of this.interacts) {
      const label = typeof it.label === 'function' ? it.label() : it.label;
      if (!label) continue;
      const p = typeof it.pos === 'function' ? it.pos() : it.pos; if (!p) continue;
      const to = p.clone().sub(cam); const d = to.length();
      if (d > (it.radius || 2.2)) continue;
      const ang = dir.angleTo(to.normalize());
      const lim = d < 1.2 ? 0.9 : it.npc ? 0.42 : 0.38;
      if (ang > lim) continue;
      const score = ang + d * 0.05;
      if (score < bestScore) { bestScore = score; best = { it, label, p }; }
    }
    return best;
  }
  async use() {
    if (this.mode !== 'play' || !this.focus || this.busy) return;
    this.busy = true; audio.play('click');
    try { await this.focus.it.onUse(); } finally { this.busy = false; }
  }

  // ------------------------------------------------------------ dialogue / puzzles / cinematics
  async talk(lines) {
    const prev = this.mode; this.mode = 'dialogue';
    const chars = new Map(this.npcs.map((n) => [n.record.id, n.char]));
    lines.forEach((l) => { const c = chars.get(l.npc); if (c) { l.onShow = () => { c.setState('talk'); this.speaker = c; }; l.onDone = () => c.setState('idle'); } else if (l.npc === 'nova') l.onShow = () => { audio.play('magic'); this.speaker = null; }; });
    this.ui.hud(); await say(lines); this.speaker = null;
    this.mode = prev === 'dialogue' ? 'play' : prev;
  }
  async puzzle(factory) {
    this.mode = 'puzzle';
    if (document.pointerLockElement) document.exitPointerLock();
    const ok = await factory();
    this.mode = 'play'; this.ui.afterOverlay(); this.ui.hud();
    return ok;
  }
  async cinematic(fn) {
    const prev = this.mode; this.mode = 'cinematic';
    let skip = false;
    const reduced = store.settings.reducedMotion;
    cineStart(() => { skip = true; });
    const tw = { p: this.camera.position.clone(), t: this.camera.position.clone().add(this.player.forward()) };
    const c = {
      caption: (t) => cineCaption(t),
      wait: (s) => new Promise((r) => { if (skip) return r(); const end = performance.now() + s * 1000 * (reduced ? 0.5 : 1); const tick = () => (skip || performance.now() >= end ? r() : setTimeout(tick, 30)); tick(); }),
      look: (pos, target, dur = 1.5) => new Promise((r) => {
        if (skip || reduced || dur === 0) { tw.p.copy(pos); tw.t.copy(target); this.camera.position.copy(pos); this.camera.lookAt(target); return r(); }
        const from = { ...tw }; const fp = from.p.clone(), ft = from.t.clone(); const o = { k: 0 };
        gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { tw.p.lerpVectors(fp, pos, o.k); tw.t.lerpVectors(ft, target, o.k); this.camera.position.copy(tw.p); this.camera.lookAt(tw.t); if (skip) { this.camera.position.copy(pos); this.camera.lookAt(target); } }, onComplete: r });
      }),
    };
    this.cineCam = true;
    try { await fn(c); } finally {
      this.cineCam = false; cineEnd();
      // face the player towards where the camera ended up looking
      const d = tw.t.clone().sub(this.player.pos); this.player.yaw = Math.atan2(-d.x, -d.z); this.player.pitch = 0;
      this.mode = prev === 'cinematic' ? 'play' : prev;
      this.ui.afterOverlay();
    }
  }

  // ------------------------------------------------------------ progression
  awardKeyOnly(level) {
    if (store.run.keys.includes(level)) return;
    const def = KEY_DEFS[level - 1];
    store.addKey(level); audio.play('key');
    const key = makeKeyMesh(def.color, 1.4);
    const pos = this.camera.position.clone().add(this.player.forward().multiplyScalar(1.2)); pos.y = this.camera.position.y - 0.05;
    key.position.copy(pos); key.scale.setScalar(0.01); this.scene.add(key);
    this.bursts.emit(pos, 160, { colors: [def.color, '#ffffff', '#ffd36b'], speed: 2.2 });
    gsap.to(key.scale, { x: 1.4, y: 1.4, z: 1.4, duration: 0.6, ease: 'back.out(2)' });
    gsap.to(key.rotation, { y: Math.PI * 4, duration: 2.2 });
    gsap.to(key.position, { y: pos.y + 0.6, duration: 2.2, ease: 'power2.in', onComplete: () => { this.scene.remove(key); } });
    gsap.to(key.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.4, delay: 1.8 });
    this.ui.keyBanner(def);
  }
  async completeLevel(n, onOpen) {
    this.awardKeyOnly(n);
    store.completeLevel(n);
    onOpen?.(); if (onOpen) audio.play('door');
    if (n === 1) this.A.xmasLights?.setFlicker(0);
    this.ui.hud();
    await new Promise((r) => setTimeout(r, store.settings.reducedMotion ? 600 : 1800));
    if (n < 10) this.ui.levelBanner(n + 1, levelDef(n + 1).title);
    if (n >= 3) audio.setMood('magic');
  }
  levelStart(n) { const s = levelDef(n).start; return { pos: new THREE.Vector3(s[0], 0, s[1]), yaw: s[2] }; }

  // ------------------------------------------------------------ props & effects used by levels
  setScreen(mesh, kind, unique = false) {
    if (!mesh?.material) return;
    let st;
    if (unique) { st = mesh.userData.screen?.drawFn === SCREENS[kind] ? mesh.userData.screen : new ScreenTexture(512, 320, SCREENS[kind]); mesh.userData.screen = st; }
    else st = sharedScreen(kind);
    mesh.material.map = st.texture; mesh.material.needsUpdate = true;
    if (kind === 'restored' || kind === 'alert' || kind === 'powerbi') this.animatedScreens.add(st);
  }
  showNova(pos) {
    if (!pos) { this.nova.group.visible = false; return; }
    this.nova.group.visible = true; this.nova.group.position.copy(pos); this.nova.group.userData.baseY = pos.y;
    this.nova.group.scale.setScalar(0.01); gsap.to(this.nova.group.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'back.out(2)' });
  }
  makeFragment(pos) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: '#bff4ff', emissive: '#4fd8ff', emissiveIntensity: 2, transparent: true, opacity: 0.9, roughness: 0.1 }));
    m.position.copy(pos); this.world.kit.root.add(m);
    const y = pos.y; this.fx.push({ update: (dt, t) => { m.rotation.y += dt * 1.5; m.position.y = y + Math.sin(t * 2.5) * 0.05; } });
    return m;
  }
  makeAsset(pos, n) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: ['#ff5a7a', '#ffd36b', '#7fd4ff'][n - 1], emissive: ['#5a0010', '#3a2400', '#003a5a'][n - 1], emissiveIntensity: 1.2 }));
    m.position.copy(pos); this.world.kit.root.add(m);
    const y = pos.y; this.fx.push({ update: (dt, t) => { m.rotation.y += dt; m.position.y = y + 0.04 + Math.sin(t * 3 + n) * 0.03; } });
    return m;
  }
  spawnSantaHat(pos) {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#d4122e' })); cone.position.y = 0.15; cone.rotation.z = 0.3;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: '#ffffff' })); rim.rotation.x = Math.PI / 2;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.04), rim.material); pom.position.set(0.05, 0.3, 0);
    g.add(cone, rim, pom); g.position.copy(pos); this.world.kit.root.add(g);
    gsap.fromTo(g.position, { y: pos.y - 0.2 }, { y: pos.y + 0.35, duration: 0.8, ease: 'back.out(2)' });
    this.fx.push({ update: (dt) => (g.rotation.y += dt) });
  }
  formCloud(center, instant = false) {
    if (this.cloud) return;
    const g = new THREE.Group(); g.position.copy(center);
    const mat = new THREE.MeshStandardMaterial({ color: '#eaf6ff', emissive: '#59c3ff', emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.6 });
    const puffs = [[0, 0, 0, 0.6], [0.6, -0.05, 0.1, 0.45], [-0.6, -0.05, -0.1, 0.48], [0.25, 0.3, 0, 0.42], [-0.3, 0.25, 0.1, 0.4], [1.0, -0.15, 0, 0.3], [-1.0, -0.12, 0, 0.32]];
    puffs.forEach(([x, y, z, r]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); s.position.set(x, y, z); g.add(s); });
    const light = new THREE.PointLight('#7fd4ff', 5, 9, 2); g.add(light);
    this.world.kit.root.add(g); this.cloud = g;
    g.scale.setScalar(instant ? 1 : 0.01);
    if (!instant) gsap.to(g.scale, { x: 1, y: 1, z: 1, duration: 2.2, ease: 'elastic.out(1, 0.6)' });
    this.fx.push({ update: (dt, t) => { g.rotation.y += dt * 0.15; g.position.y = center.y + Math.sin(t) * 0.05; if (Math.random() < 0.3) this.bursts.emit(new THREE.Vector3(center.x + (Math.random() - 0.5) * 2, center.y - 0.4, center.z + (Math.random() - 0.5) * 0.6), 1, { colors: ['#bff4ff', '#ffffff'], speed: 0.2, life: 1.2 }); } });
  }
  drawDeliveryMap(mesh) {
    const st = new ScreenTexture(768, 384, (g, w, h, t) => {
      g.fillStyle = '#04122a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(79,216,255,0.15)'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = 'rgba(80,140,200,0.35)'; [[120, 120, 120, 70], [300, 110, 90, 60], [330, 200, 70, 90], [470, 120, 160, 80], [600, 250, 80, 50], [180, 240, 60, 90]].forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); });
      const hub = [470, 190]; const dests = [[150, 110], [310, 90], [360, 240], [620, 140], [640, 270], [200, 280], [540, 300]];
      g.fillStyle = '#ffd36b'; g.font = 'bold 22px Segoe UI'; g.fillText('🎅 Christmas Delivery Map · Business Central', 16, 30);
      dests.forEach(([x, y], i) => {
        const k = (t * 0.5 + i * 0.13) % 1; g.strokeStyle = 'rgba(107,255,176,0.6)'; g.lineWidth = 2;
        const cx = (hub[0] + x) / 2, cy = Math.min(hub[1], y) - 60;
        g.beginPath(); g.moveTo(...hub); g.quadraticCurveTo(cx, cy, x, y); g.stroke();
        const px = (1 - k) * (1 - k) * hub[0] + 2 * (1 - k) * k * cx + k * k * x, py = (1 - k) * (1 - k) * hub[1] + 2 * (1 - k) * k * cy + k * k * y;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill();
        g.fillStyle = '#ff5a7a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      });
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(...hub, 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '14px Segoe UI'; g.fillText('Dubai hub', hub[0] + 12, hub[1] + 5);
    });
    mesh.material.map = st.texture; mesh.material.needsUpdate = true; this.animatedScreens.add(st);
  }
  egg(id, text) {
    if (store.set('egg:' + id)) { toast(`🌟 Easter egg found! (${store.count('egg:')} discovered)`); audio.play('present'); }
    return this.talk([NOVA(text)]);
  }
  toast(m) { toast(m); }

  // ------------------------------------------------------------ elevator transition (loads Office 207)
  async elevatorRide() {
    const lift = this.A.liftCar;
    await this.cinematic(async (c) => {
      this.doors.lift.closeDoor(); audio.play('door');
      await c.look(new THREE.Vector3(lift.center.x, 1.65, lift.center.z + 0.8), new THREE.Vector3(lift.center.x, 1.5, lift.center.z - 2), 0.8);
      audio.play('elevatorHum');
      lift.rings.forEach((r, i) => gsap.to(r.material, { opacity: 0.9, duration: 0.6, delay: i * 0.15 }));
      lift.rings.forEach((r, i) => gsap.to(r.rotation, { z: Math.PI * 2, duration: 3, repeat: 1, delay: i * 0.1 }));
      c.caption('The lift transforms into a glowing transport chamber…');
      // NOVA holographic tower map
      const holo = new THREE.Group();
      for (let f = 0; f < 12; f++) {
        const hl = f === 9 || f === 2;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.4), new THREE.MeshBasicMaterial({ color: hl ? '#ffd36b' : '#4fd8ff', transparent: true, opacity: hl ? 0.9 : 0.3, toneMapped: false }));
        slab.position.y = f * 0.07; holo.add(slab);
      }
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.035), new THREE.MeshBasicMaterial({ color: '#ff5a7a', toneMapped: false })); marker.position.y = 9 * 0.07 + 0.04; holo.add(marker);
      holo.position.set(lift.center.x, 0.95, lift.center.z - 0.4); this.scene.add(holo);
      this.fx.push({ update: (dt) => (holo.rotation.y += dt * 0.8) });
      this.showNova(new THREE.Vector3(lift.center.x + 0.7, 2.0, lift.center.z - 0.6));
      await c.wait(1.2);
      c.caption('NOVA: “Oxford Tower. We are on Floor 9. Destination: Floor 2.”');
      gsap.to(marker.position, { y: 2 * 0.07 + 0.04, duration: 3.2, ease: 'power1.inOut' });
      await c.wait(1.8);
      c.caption('🔔 “This lift is now powered by Christmas spirit. Please keep hands inside the sleigh.”');
      await c.wait(1.8);
      flash(0.9);
      this.scene.remove(holo);
      await this.completeLevel(7);
      store.run.office = '207'; store.run.pos = null; store.save();
      this.loadOffice('207');
      const l2 = this.A.liftCar;
      this.player.teleport(new THREE.Vector3(l2.center.x, 0, l2.center.z - 0.3), 0);
      this.camera.position.set(l2.center.x, 1.65, l2.center.z + 0.4); this.camera.lookAt(l2.center.x, 1.5, l2.center.z - 3);
      l2.rings.forEach((r) => (r.material.opacity = 0.8));
      await c.look(new THREE.Vector3(l2.center.x, 1.65, l2.center.z + 0.4), new THREE.Vector3(l2.center.x, 1.5, l2.center.z - 3), 0);
      audio.play('elevatorDing');
      await c.wait(0.6);
      this.doors.lift.openDoor(); audio.play('door');
      l2.rings.forEach((r) => gsap.to(r.material, { opacity: 0, duration: 1.5 }));
      c.caption('Office 207 · 2nd Floor');
      await c.look(new THREE.Vector3(l2.center.x, 1.65, l2.center.z - 0.6), new THREE.Vector3(0, 1.5, 4), 1.4);
    });
    this.player.teleport(new THREE.Vector3(0, 0, 11.4), 0);
    await this.talk([NOVA('Welcome to Office 207! Sairam’s Business Central team has a crisis: Santa’s orders have disappeared. Sairam sits on the left.')]);
  }

  // ------------------------------------------------------------ finale
  async finale() {
    const A = this.A;
    audio.setMood('celebrate');
    await this.cinematic(async (c) => {
      const s10 = A.slots[9];
      await c.look(new THREE.Vector3(0, 2.0, -20.8), new THREE.Vector3(0, 1.3, -24.8), 1.2);
      c.caption('The tenth key materialises…');
      s10.key.visible = true; s10.key.scale.setScalar(0.01); gsap.to(s10.key.scale, { x: 1.2, y: 1.2, z: 1.2, duration: 1.2, ease: 'elastic.out(1,0.5)' });
      this.bursts.emit(s10.key.position, 250, { colors: ['#ff9e2c', '#ffd36b', '#fff'], speed: 3 }); audio.play('key');
      await c.wait(1.6);
      c.caption('All ten keys activate!');
      A.slots.forEach((s, i) => gsap.to(s.beam.material, { opacity: 0.8, duration: 0.5, delay: i * 0.12 }));
      audio.play('magic'); await c.wait(1.6);
      if (A.portal) {
        await c.look(new THREE.Vector3(0, 2.3, -21.8), new THREE.Vector3(0, 3.5, -27.8), 1.6);
        c.caption('The BEMEA arcs ignite…');
        for (let i = 1; i <= 4; i++) {
          A.portal.setLit(i); audio.bell?.(523 * [1, 1.25, 1.5, 2][i - 1], 0.8, 0.12);
          this.bursts.emit(new THREE.Vector3((i % 2 ? -1 : 1) * (4.6 - i * 0.42) * 0.7, 4.2, -27.2), 120, { colors: [ARC_COLORS[i - 1], '#ffffff'], speed: 2.4 });
          await c.wait(0.65);
        }
        c.caption(`${BRAND.tagline}!`); flash(0.4); await c.wait(1.4);
      }
      c.caption('The chamber begins to transform…');
      this.magicBoost = 0.6;
      gsap.to(A.chamberLight, { intensity: 14, duration: 2 });
      gsap.to(A.chamberLight.color, { r: 1, g: 0.75, b: 0.4, duration: 2 });
      this.showNova(new THREE.Vector3(-2.2, 2.4, -23.4));
      await c.look(new THREE.Vector3(-5.5, 3.2, -16.5), new THREE.Vector3(0, 3.5, -20), 2.4);
      c.caption('NOVA: “You did it. Every system restored. Every key found.”');
      gsap.to(A.chest.glow, { intensity: 12, duration: 2 });
      await c.look(new THREE.Vector3(4.5, 2.4, -19.5), new THREE.Vector3(0, 1.0, -25.4), 2.6);
      c.caption('The legendary chest slowly opens…');
      audio.play('chest');
      gsap.to(A.chest.lidPivot.rotation, { x: -1.9, duration: 3, ease: 'power2.inOut' });
      await c.look(new THREE.Vector3(0, 2.4, -21.6), new THREE.Vector3(0, 1.2, -25.4), 2.6);
      for (let i = 0; i < 8; i++) { this.bursts.emit(new THREE.Vector3(0, 1.3, -25.3), 180, { colors: [...ARC_COLORS, '#fff2b0'], speed: 4, up: 3, life: 2.4 }); await c.wait(0.25); }
      flash(1.2);
      c.caption('');
    });
    await this.completeLevel(10);
    store.run.completed = true; store.run.finalSeconds = Math.floor(store.run.elapsedMs / 1000); store.save();
    this.mode = 'finale';
    if (document.pointerLockElement) document.exitPointerLock();
    this.fireworks = true;
    this.npcs.forEach((n) => n.char.setState('celebrate'));
    this.camera.position.set(6.8, 2.6, -12.5); this.camera.lookAt(0, 2.8, -21);
    this.cineCam = true;
    await this.ui.finale();
  }

  // ------------------------------------------------------------ per-frame
  update(dt, rawDt = dt) {
    this.time += dt; const t = this.time;
    const playing = this.mode === 'play';
    // the timer uses real elapsed time (not the clamped animation step) so slower PCs are not advantaged;
    // gaps over 1 s (e.g. a backgrounded tab) are not counted
    if (store.run && ['play', 'dialogue', 'puzzle'].includes(this.mode)) store.run.elapsedMs += Math.min(rawDt, 1) * 1000;
    this.player.enabled = playing && !dialogueOpen() && !modalOpen();
    if (!this.cineCam) this.player.update(dt);
    if (this.mode === 'menu') { // slow cinematic orbit behind the main menu
      const a = t * 0.06; this.camera.position.set(Math.sin(a) * 2.2, 1.9, 6.5 + Math.cos(a) * 1.5); this.camera.lookAt(-1.5, 1.6, 2.5);
    }
    // magic transformation level
    if (store.run) {
      const base = Math.min(1, store.levelsCompleted() / 9) + this.magicBoost * 0.3;
      const target = this.office === '207' ? Math.max(0.62, base) : base;
      this.magic += (Math.min(1, target) - this.magic) * Math.min(1, dt * 0.6);
    }
    this.hemi.color.setHSL(0.6 + this.magic * 0.12, 0.5, 0.86);
    this.frameCamera(dt);
    for (const f of this.fx) f.update?.(dt, t, this.magic);
    this.sky.update(dt, t, this.magic); this.nova.update(dt, t); this.beacon.update(dt, t); this.bursts.update(dt);
    // NPC animation (skip distant ones)
    const pp = this.camera.position;
    this._frame = (this._frame || 0) + 1;
    this.npcs.forEach((n, i) => { // far away people animate at half rate
      const d2 = n.group.position.distanceToSquared(pp); if (d2 > 900) return;
      n.lag = (n.lag || 0) + dt; if (d2 > 80 && (this._frame + i) % 2) return;
      n.char.shadow.visible = !this.renderer.shadowMap.enabled; n.char.lod(this.camera.position); n.char.focus = n.char === this.speaker; n.char.update(n.lag, t, pp); n.lag = 0;
    });
    for (const w of this.walkers) if (w.group.position.distanceToSquared(pp) < 900) { w.char.lod(this.camera.position); w.char.shadow.visible = !this.renderer.shadowMap.enabled; w.update(dt, t, pp); }
    // animated screens ~8 fps
    this._scrT = (this._scrT || 0) - dt;
    if (this._scrT <= 0) { this._scrT = 0.12; for (const s of this.animatedScreens) s.redraw(t); }
    // trigger zones
    if (playing && !this.busy) for (const z of this.zones) if (z.test()) { this.busy = true; Promise.resolve(z.onEnter()).finally(() => (this.busy = false)); break; }
    // interaction focus
    this.focus = playing ? this.findFocus() : null;
    this.ui.prompt(this.focus?.label);
    if (this.focus && !this.focus.it.npc) { this.focusRing.visible = true; this.focusRing.position.copy(this.focus.p); this.focusRing.material.opacity = 0.5 + 0.3 * Math.sin(t * 6); } else this.focusRing.visible = false;
    // objective beacon
    this.updateBeacon();
    // fireworks during the finale
    if (this.fireworks && Math.random() < dt * 2.2) {
      const p = new THREE.Vector3((Math.random() - 0.5) * 14, 4 + Math.random() * 3, -14 - Math.random() * 10);
      this.bursts.emit(p, 160, { speed: 3 + Math.random() * 2, colors: [ARC_COLORS[Math.floor(Math.random() * 4)], '#ffffff', ARC_COLORS[Math.floor(Math.random() * 4)]] }); audio.play('firework');
    }
    // autosave + HUD
    this._saveT += dt; if (this._saveT > 4 && playing && store.run) { this._saveT = 0; store.run.pos = { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw }; store.run.office = this.office; store.save(); }
    this._hudT -= dt; if (this._hudT <= 0) { this._hudT = 0.25; if (store.run && this.mode !== 'menu') this.ui.hud(); }
    // NOVA's occasional jokes
    if (playing) { this._novaJokeT -= dt; if (this._novaJokeT <= 0) { this._novaJokeT = 170 + Math.random() * 60; this.ui.novaJoke(); } }
    // adaptive quality
    if (!this.autoTuned && (playing || this.mode === 'menu')) {
      this.fpsSamples.push(dt);
      if (this.fpsSamples.length > 150) {
        const n = this.fpsSamples.length - 30, fps = n / this.fpsSamples.slice(30).reduce((x, y) => x + y, 0); // skip the first frames after a change
        this.fpsSamples = []; this.measuredFps = Math.round(fps); this.tune(fps);
      }
    }
  }
  // Auto graphics: walk the ladder until the game runs smoothly, keeping the effects for as long as possible.
  tune(fps) {
    const at = this.tuneStep, floor = at === 3 ? 26 : 42;
    if (at === 1 && fps > 57 && !this.tunedDown) this.tuneStep = 0;
    else if (fps < floor && at < LADDER.length - 1) { this.tuneStep = at + 1; this.tunedDown = true; }
    else { this.autoTuned = true; return; }
    this.applyQuality(...LADDER[this.tuneStep]);
    if (this.quality === 'low') { this.autoTuned = true; toast('Graphics set to Low for smoother play (Settings › Graphics).'); }
  }
  // Conversation framing: ease towards the speaker, tighten the lens and soften the background.
  frameCamera(dt) {
    const pl = this.player, still = store.settings.reducedMotion, k = 1 - Math.exp(-dt * 3.6);
    let fov = pl.fovTo, dof = 0; const s = this.mode === 'dialogue' && !this.cineCam ? this.speaker : null;
    if (s) {
      const h = s.headWorld(this._hv ||= new THREE.Vector3()), dx = h.x - pl.pos.x, dz = h.z - pl.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.55 && d < 7 && !still) {
        let dy = Math.atan2(-dx, -dz) - pl.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        pl.yaw += dy * k; pl.pitch += (Math.atan2(h.y - 0.2 - this.camera.position.y, d) - pl.pitch) * k;
        fov = THREE.MathUtils.clamp(34 + d * 2 + 22 / Math.max(0.8, d), 40, 62); dof = 1; this.focusDist += (d - this.focusDist) * Math.min(1, dt * 6);
      }
    } else if (this.cineCam && this.mode === 'cinematic') fov = 60;
    if (this.mode === 'menu') { dof = 0.5; this.focusDist = 5; }
    this.dof += (dof - this.dof) * Math.min(1, dt * 4); this.scenePass.u.uDof.value = still ? 0 : this.dof; this.scenePass.u.uFocus.value = this.focusDist;
    pl.fov += (fov - pl.fov) * (1 - Math.exp(-dt * 5)); if (Math.abs(this.camera.fov - pl.fov) > 0.01) { this.camera.fov = pl.fov; this.camera.updateProjectionMatrix(); }
    this.scenePass.time = this.time;
    // shadows follow the viewer, snapped to the shadow grid so edges do not shimmer
    if (this.renderer.shadowMap.enabled && this._shadowN++ % this.shadowEvery === 0) {
      const c = this.camera.position, f = this.camera.getWorldDirection(this._fd ||= new THREE.Vector3()), g = 26 / this.sun.shadow.mapSize.x * 4;
      const x = Math.round((c.x + f.x * 7) / g) * g, z = Math.round((c.z + f.z * 7) / g) * g;
      this.sun.target.position.set(x, 0, z); this.sun.position.set(x + 4.5, 18, z + 6); this.renderer.shadowMap.needsUpdate = true;
    }
  }
  updateBeacon() {
    const b = this.beacon.group;
    if (!store.run || this.mode !== 'play' || !store.settings.beacon || store.run.completed) { b.visible = false; return; }
    const def = levelDef(store.run.level); if (def.office !== this.office) { b.visible = false; return; }
    const step = def.steps(this.A).find((s) => !s.done);
    const tgt = step?.target;
    if (!tgt) { b.visible = false; return; }
    b.visible = this.camera.position.distanceTo(tgt) > 1.6;
    b.position.set(tgt.x, 0, tgt.z); b.userData.top = Math.max(1.2, tgt.y + 0.9);
  }
  render() { if (this.bloom.enabled) this.composer.render(); else this.renderer.render(this.scene, this.camera); }

  liveScore() {
    const r = store.run; if (!r) return { total: 0 };
    return computeScore({ levelsCompleted: store.levelsCompleted(), levelsWithoutHints: r.levelsNoHint, presents: r.presents.length, hints: r.hintsUsed, seconds: r.finalSeconds ?? r.elapsedMs / 1000, completed: r.completed });
  }
}

export { LEVELS };
