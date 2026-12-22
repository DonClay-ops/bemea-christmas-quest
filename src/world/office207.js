// Office 207 (2nd floor) + the secret Christmas treasure chamber. Fictionalised layout.
import * as THREE from 'three';
import { Kit, screenMesh } from './kit.js';
import { makeFairyLights, makeDataStream, makeHoloPanel, makeSnow, makeMagicDust, KEY_DEFS, makeKeyMesh, makeBrandArcs } from './effects.js';
import { ARC_COLORS } from '../brand/brand.js';
import { ScreenTexture, SCREENS } from './textures.js';
import { starGeometry, makeDrawer, signMesh, giftMesh, makeElevator, logoPanel } from './props.js';

export const H207 = 3.0;
export const MAP_207 = {
  name: 'Office 207 · 2nd Floor',
  bounds: { minX: -15, maxX: 15, minZ: -29, maxZ: 15 },
  rooms: [
    { id: 'lift', label: 'Lift', x0: -1.3, x1: 1.3, z0: 12, z1: 14.4, unlock: 8 },
    { id: 'entrance', label: 'Entrance', x0: -5, x1: 5, z0: 6, z1: 12, unlock: 8 },
    { id: 'workspace', label: 'BC & HRMS Workspace', x0: -14, x1: 14, z0: -8, z1: 6, unlock: 8 },
    { id: 'legal', label: 'Legal & Finance Room', x0: 6, x1: 14, z0: -8, z1: -3, unlock: 9 },
    { id: 'chamber', label: 'Secret Treasure Chamber', x0: -10, x1: 10, z0: -28, z1: -8, unlock: 10 },
  ],
};

export function buildOffice207(scene, materials, quality) {
  const k = new Kit(scene, materials);
  const H = H207, A = {}, fx = [], screens = [], doors = {};

  k.room(-5, 5, 6, 12, H, 'marble');
  k.room(-14, 14, -8, 6, H, 'carpet');
  k.ceilingLights(-5, 5, 6, 12, H); k.ceilingLights(-14, 14, -8, 6, H);
  // entrance walls
  k.wallX(12, -5, 5, H, 'accent', [{ from: -1, to: 1 }]);
  k.wallZ(-5, 6, 12, H); k.wallZ(5, 6, 12, H);
  k.wallX(6, -14, 14, H, 'wall', [{ from: -2.2, to: 2.2, header: true }]);
  // workspace
  k.wallZ(-14, -8, 6, H, 'wall');
  k.window('z', 14, -8, 6, H);
  // north wall with the hidden bookshelf passage at x[-1.5,1.5]
  k.wallX(-8, -14, 14, H, 'wall', [{ from: -1.5, to: 1.5 }]);
  const lift = makeElevator(k, 0, 12, 1); doors.lift = lift.door; A.liftCar = lift;
  const sign = signMesh('BEMEA', 'Office 207 · Business Central & HR', 3.0, 0.9); sign.position.set(0, 2.0, 6.12); sign.rotation.y = 0; k.root.add(sign);
  const sign2 = sign.clone(); sign2.position.set(0, 2.1, 6.0 - 0.12 + 0.0); sign2.rotation.y = Math.PI; sign2.position.z = 5.88; k.root.add(sign2);
  k.plant(-4.3, 11.3); k.plant(4.3, 11.3); k.christmasTree(3.6, 8, 0.8);
  k.sofa(-3.8, 8.5, Math.PI / 2, 2);

  // ---- Business Central zone (west)
  screens.push(k.workstation(-11, 3.6, Math.PI, 'bc', { wood: true, chair: false }));
  A.sairam = { pos: new THREE.Vector3(-11, 0, 2.95), rot: Math.PI, seated: true };
  A.sairamDrawer = makeDrawer(k, -10.45, 0.6, 3.2, Math.PI, 'deskWood', 0.4);
  A.santaHat = { pos: new THREE.Vector3(-10.45, 0.9, 3.0) };
  screens.push(k.workstation(-7.5, 3.6, Math.PI, 'bc', { chair: false }));
  A.akhil = { pos: new THREE.Vector3(-7.5, 0, 2.95), rot: Math.PI, seated: true };
  screens.push(k.workstation(-11, -2.6, 0, 'bc', { chair: false }));
  A.zakir = { pos: new THREE.Vector3(-11, 0, -1.95), rot: 0, seated: true };
  screens.push(k.workstation(-7.5, -2.6, 0, 'erp'));
  A.jawad = { pos: new THREE.Vector3(-6.0, 0, -1.4), rot: -Math.PI / 2 - 0.5 };
  A.bcOrders = { pos: new THREE.Vector3(-7.5, 1.0, 3.0) }; // Akhil's terminal
  A.bcStock = { pos: new THREE.Vector3(-11, 1.0, -2.0) }; // Zakir's terminal
  const bcDash = screenMesh(4.0, 2.0, 'bc', true); bcDash.position.set(-13.88, 1.6, 0.5); bcDash.rotation.y = Math.PI / 2; k.root.add(bcDash);
  k.box(0.08, 2.2, 4.2, -13.93, 1.6, 0.5, 'bezel');
  A.bcDash = { pos: new THREE.Vector3(-13.2, 1.3, 0.5), mesh: bcDash };
  A.orderDocs = [
    { id: 'doc1', pos: new THREE.Vector3(-13.3, 0.08, 5.4) },
    { id: 'doc2', pos: new THREE.Vector3(-3.1, 0.47, -3.6) },
    { id: 'doc3', pos: new THREE.Vector3(-4.6, 0.08, 10.9) },
  ];
  A.orderDocs.forEach((d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.22), new THREE.MeshStandardMaterial({ color: '#fffdf0', emissive: '#30301a' })); m.position.copy(d.pos); m.rotation.y = d.pos.x; k.root.add(m); d.mesh = m; });

  // ---- collaboration area (centre)
  k.sofa(-2, -2.6, 0, 2.2); k.sofa(2, -2.6, 0, 2.2);
  k.box(2.2, 0.05, 0.9, 0, 0.45, -1.2, 'deskWood', { collide: true }); k.box(2, 0.42, 0.7, 0, 0.21, -1.2, 'metal');
  k.box(1.4, 0.04, 0.9, -3.1, 0.44, -3.6, 'deskWood', { collide: true }); k.box(0.1, 0.42, 0.1, -3.1, 0.21, -3.6, 'metal');
  // hidden bookshelf passage (wall section that slides away in L9)
  const shelf = new THREE.Group();
  const sb = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 0.4), new THREE.MeshStandardMaterial({ map: materials.wood.map, color: '#a0774e', roughness: 0.6 }));
  shelf.add(sb);
  const bookCols = ['#8a1c2b', '#0f2f5c', '#1d7a46', '#d6a82e', '#4b2a6b'];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42 + (i % 3) * 0.05, 0.3), new THREE.MeshStandardMaterial({ color: bookCols[(i + r) % 5], roughness: 0.7 })); b.position.set(-1.3 + i * 0.235, -1.05 + r * 0.7, 0.08); shelf.add(b); }
  shelf.position.set(0, 1.2, -8); k.root.add(shelf);
  const shelfCol = k.wallCollider(-1.5, 1.5, -8.25, -7.75, 'shelf');
  A.shelf = { mesh: shelf, collider: shelfCol, pos: new THREE.Vector3(0, 1.3, -7.6) };

  // ---- HRMS zone (east)
  screens.push(k.workstation(11, 3.6, Math.PI, 'hr', { wood: true }));
  A.claire = { pos: new THREE.Vector3(9.6, 0, 2.4), rot: -Math.PI * 0.8 };
  A.approval = { pos: new THREE.Vector3(11, 1.0, 3.0) };
  screens.push(k.workstation(7.5, 3.6, Math.PI, 'hr', { chair: false }));
  A.mir = { pos: new THREE.Vector3(7.5, 0, 2.95), rot: Math.PI, seated: true };
  A.hrPuzzle = { pos: new THREE.Vector3(7.5, 1.0, 3.0) };
  A.hrDocs = [
    { id: 'hrdoc1', pos: new THREE.Vector3(13.3, 0.08, 5.3) },
    { id: 'hrdoc2', pos: new THREE.Vector3(4.2, 0.08, -7.4) },
  ];
  A.hrDocs.forEach((d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.22), new THREE.MeshStandardMaterial({ color: '#efe6ff', emissive: '#2a1a40' })); m.position.copy(d.pos); k.root.add(m); d.mesh = m; });
  // legal & finance glass room
  k.glassWallZ(6, -8, -3, H, [{ from: -4.6, to: -3.4 }]);
  k.glassWallX(-3, 6, 14, H);
  k.meetingTable(10, -5.8, 2.8, 1.2);
  A.umair = { pos: new THREE.Vector3(12.4, 0, -4.0), rot: Math.PI + 0.5 };
  A.clauses = { pos: new THREE.Vector3(10, 1.0, -5.0) };
  k.plant(13.3, -7.3); k.plant(-13.3, -7.3); k.plant(-13.3, 5.3, 1.2);

  // ---- Christmas lights
  const lights = makeFairyLights([
    [new THREE.Vector3(-13.9, 2.8, 5.9), new THREE.Vector3(-7, 2.5, 5.9), new THREE.Vector3(-2.3, 2.8, 5.9)],
    [new THREE.Vector3(2.3, 2.8, 5.9), new THREE.Vector3(7, 2.5, 5.9), new THREE.Vector3(13.9, 2.8, 5.9)],
    [new THREE.Vector3(-13.9, 2.8, -7.85), new THREE.Vector3(-7, 2.5, -7.85), new THREE.Vector3(-1.6, 2.8, -7.85)],
    [new THREE.Vector3(1.6, 2.8, -7.85), new THREE.Vector3(7, 2.5, -7.85), new THREE.Vector3(13.9, 2.8, -7.85)],
  ]);
  k.root.add(lights.mesh); fx.push(lights);
  [[[-13.8, 2.9, 5], [-13.8, 2.9, -7.8], [-1.6, 2.9, -7.8]], [[13.6, 2.9, 5], [13.6, 2.9, -7.8], [1.6, 2.9, -7.8]]].forEach((p, i) => {
    const s = makeDataStream(p.map((v) => new THREE.Vector3(...v)), i ? '#ff7af0' : '#38c6ff', 0.6); k.root.add(s.mesh); fx.push(s);
  });
  [[-9, 2.3, 0.5, '#6bffb0', 'bc'], [9.5, 2.3, 0.5, '#bfa2ff', 'hr']].forEach(([x, y, z, c, kind]) => {
    const st = new ScreenTexture(512, 320, SCREENS[kind]); const h = makeHoloPanel(1.8, 1.1, c, st.texture); h.mesh.position.set(x, y, z); k.root.add(h.mesh);
    fx.push({ update(dt, t, magic) { h.update(dt, t); h.mat.uniforms.uOpacity.value = THREE.MathUtils.clamp((magic - 0.6) * 4, 0, 1); h.mesh.rotation.y = Math.sin(t * 0.4 + x) * 0.4; } });
  });
  const dust = makeMagicDust(quality === 'low' ? 150 : 400, { minX: -13, maxX: 13, minY: 0.2, maxY: 2.9, minZ: -7.5, maxZ: 11 });
  k.root.add(dust.mesh); fx.push(dust);
  const snow = makeSnow(quality === 'low' ? 300 : 900, { minX: 14.6, maxX: 30, minY: -6, maxY: 8, minZ: -10, maxZ: 8 });
  k.root.add(snow.mesh); fx.push(snow);

  // ================= SECRET CHAMBER
  const CH = 7.5;
  k.room(-10, 10, -28, -8, CH, 'marble', { ceiling: false });
  k.box(3, 0.1, 0.4, 0, -0.05, -8, 'marble');
  k.wallX(-28, -10, 10, CH, 'accent');
  k.wallZ(-10, -28, -8, CH, 'accent'); k.wallZ(10, -28, -8, CH, 'accent');
  k.wallX(-8.2, -10, -1.5, CH, 'accent'); k.wallX(-8.2, 1.5, 10, CH, 'accent');
  k.box(3, CH - H, 0.2, 0, H + (CH - H) / 2, -8.2, 'accent');
  // starry dome ceiling
  const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0f2a', side: THREE.BackSide }));
  dome.position.set(0, CH - 0.5, -18); dome.scale.y = 0.5; k.root.add(dome);
  // giant tree
  k.push(0, -19);
  k.cyl(0.9, 0.8, 0, 0.4, 0, 'gold', { collide: true });
  k.cyl(0.25, 1.2, 0, 1.0, 0, 'deskWood');
  k.fir({ base: 1.5, top: 6.7, wide: 3.0, tip: 0.35, rows: 17, around: 26, unit: 2.3 });
  k.pop();
  const bigLights = makeFairyLights([Array.from({ length: 90 }, (_, i) => { const a = i * 0.5, y = 1.3 + i * 0.058, r = 2.9 * (1 - (y - 1.0) / 6.2); return new THREE.Vector3(Math.cos(a) * r, y, -19 + Math.sin(a) * r); })], 8);
  k.root.add(bigLights.mesh); fx.push(bigLights); A.bigLights = bigLights;
  const bigStar = new THREE.Mesh(starGeometry(0.5), new THREE.MeshStandardMaterial({ color: '#ffd36b', emissive: '#ffb300', emissiveIntensity: 1.5 }));
  bigStar.position.set(0, 7.0, -19); k.root.add(bigStar); A.bigStar = bigStar;
  // floating presents
  const floaters = [];
  ['giftRed', 'giftGreen', 'giftBlue', 'giftGold', 'giftRed', 'giftGold', 'giftGreen', 'giftBlue'].forEach((kind, i) => {
    const g = giftMesh(0.45, kind); const a = (i / 8) * Math.PI * 2; g.position.set(Math.cos(a) * 6.5, 2 + (i % 3) * 0.9, -18 + Math.sin(a) * 6.5); k.root.add(g); floaters.push({ g, a, y: g.position.y });
  });
  fx.push({ update(dt, t) { floaters.forEach((f, i) => { f.g.position.y = f.y + Math.sin(t + i) * 0.25; f.g.rotation.y += dt * 0.4; }); bigStar.rotation.y += dt; } });
  // chest
  const chest = new THREE.Group();
  const chestMat = new THREE.MeshStandardMaterial({ color: '#6b3b1c', roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.3), chestMat); base.position.y = 0.5; chest.add(base);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 1.0, -0.65); chest.add(lidPivot);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.2, 24, 1, false, 0, Math.PI), chestMat); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.z = 0.65; lidPivot.add(lid);
  [-0.9, 0, 0.9].forEach((x) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.02, 1.34), materials.gold); b.position.set(x, 0.5, 0); chest.add(b); });
  const glow = new THREE.PointLight('#ffcf6b', 0, 8, 2); glow.position.set(0, 1.4, 0); chest.add(glow);
  chest.position.set(0, 0, -25.4); k.root.add(chest);
  k.wallCollider(-1.2, 1.2, -26.1, -24.7, 'chest');
  A.chest = { group: chest, lidPivot, glow, pos: new THREE.Vector3(0, 1.0, -24.4) };
  // ten key slots on a golden arc in front of the chest
  A.slots = KEY_DEFS.map((kd, i) => {
    const a = Math.PI * (0.15 + 0.7 * (i / 9));
    const p = new THREE.Vector3(Math.cos(a) * -3.2, 0, -25.0 + Math.sin(a) * 1.2);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 16), materials.gold); ped.position.set(p.x, 0.5, p.z); k.root.add(ped);
    const key = makeKeyMesh(kd.color, 1.2); key.position.set(p.x, 1.35, p.z); key.visible = false; k.root.add(key);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 8, 1, true), new THREE.MeshBasicMaterial({ color: kd.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    beam.position.set(p.x, 4.5, p.z); k.root.add(beam);
    return { key, beam, pos: p, def: kd };
  });
  fx.push({ update(dt, t) { A.slots.forEach((s, i) => { if (s.key.visible) { s.key.rotation.y += dt * 1.5; s.key.position.y = 1.35 + Math.sin(t * 2 + i) * 0.05; } }); } });
  A.slotsCenter = new THREE.Vector3(0, 1.0, -23.2);
  const cdust = makeMagicDust(quality === 'low' ? 200 : 700, { minX: -9.5, maxX: 9.5, minY: 0.2, maxY: 7, minZ: -27.5, maxZ: -8.5 }, '#ffd36b', '#ff7aa8');
  k.root.add(cdust.mesh); fx.push(cdust);
  const csnow = makeSnow(quality === 'low' ? 300 : 900, { minX: -9.5, maxX: 9.5, minY: 0, maxY: 7.5, minZ: -27.5, maxZ: -8.5 });
  k.root.add(csnow.mesh); fx.push(csnow);
  const chamberLight = new THREE.PointLight('#ffd9a0', 6, 22, 1.5); chamberLight.position.set(0, 5.5, -16); k.root.add(chamberLight); A.chamberLight = chamberLight;
  // light beams sweeping the chamber
  const beams = [];
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color: ARC_COLORS[i], transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); b.position.set(-7 + i * 4.6, 4, -27); k.root.add(b); beams.push(b); }
  fx.push({ update(dt, t) { beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.5 + i) * 0.5; b.rotation.x = 0.4 + Math.cos(t * 0.4 + i) * 0.3; }); } });
  A.chamberEntry = new THREE.Vector3(0, 0, -10);
  // BEMEA portal: the real logo on the back wall, framed by giant brand arcs that ignite in the finale
  const chamberLogo = logoPanel(3.0, 'dark', { panel: false }); chamberLogo.position.set(0, 3.55, -27.82); k.root.add(chamberLogo);
  const portal = makeBrandArcs({ radius: 4.6, gap: 0.42, tube: 0.09, from: 0.04, to: 0.96 });
  portal.group.position.set(0, 1.3, -27.75); portal.setLit(0, true); k.root.add(portal.group); fx.push(portal); A.portal = portal;

  // hidden presents (5)
  A.presents = [
    { id: 'p207-1', pos: new THREE.Vector3(4.4, 0, 6.6), kind: 'giftGold' },
    { id: 'p207-2', pos: new THREE.Vector3(-13.4, 0, -4.5), kind: 'giftGreen' },
    { id: 'p207-3', pos: new THREE.Vector3(13.4, 0, 1.0), kind: 'giftRed' },
    { id: 'p207-4', pos: new THREE.Vector3(6.6, 0, -7.4), kind: 'giftBlue' },
    { id: 'p207-5', pos: new THREE.Vector3(-9.3, 0, -27.3), kind: 'giftGold' },
  ];
  A.presents.forEach((p) => { const m = giftMesh(0.22, p.kind); m.position.copy(p.pos); k.root.add(m); p.mesh = m; p.pos = p.pos.clone().setY(0.3); });

  return {
    kit: k, anchors: A, fx, screens, doors,
    spawn: { pos: new THREE.Vector3(0, 0, 13.2), yaw: 0 },
    center: new THREE.Vector3(0, 0, -6),
    map: MAP_207,
    roomAt: (x, z) => MAP_207.rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)?.id,
  };
}
