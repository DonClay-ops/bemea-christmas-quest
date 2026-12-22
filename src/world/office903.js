// Office 903 (9th floor). Fictionalised layout: Reception, Operations Room, Finance & HR,
// Sales & Marketing, and the lift lobby. This does NOT claim to reproduce the real floor plan.
import * as THREE from 'three';
import { Kit, screenMesh } from './kit.js';
import { makeFairyLights, makeDataStream, makeHoloPanel, makeSnow, makeBrandArcs } from './effects.js';
import { store } from '../core/store.js';
import { ScreenTexture, SCREENS } from './textures.js';
import { starGeometry, makeDoor, makeDrawer, signMesh, giftMesh, makeElevator, logoPanel } from './props.js';

export const H903 = 3.2;

export const MAP_903 = {
  name: 'Office 903 · 9th Floor',
  bounds: { minX: -27, maxX: 23, minZ: -15, maxZ: 11 },
  rooms: [
    { id: 'reception', label: 'Reception', x0: -8, x1: 8, z0: 0, z1: 10, unlock: 1 },
    { id: 'operations', label: 'Operations Room', x0: -26, x1: -8, z0: -12, z1: 10, unlock: 2 },
    { id: 'financehr', label: 'Finance & HR', x0: 8, x1: 22, z0: 0, z1: 10, unlock: 5 },
    { id: 'sales', label: 'Sales & Marketing', x0: 8, x1: 22, z0: -12, z1: 0, unlock: 6 },
    { id: 'lobby', label: 'Lift Lobby', x0: -8, x1: 8, z0: -12, z1: 0, unlock: 7 },
    { id: 'lift', label: 'Lift', x0: -1.3, x1: 1.3, z0: -14.4, z1: -12, unlock: 7 },
  ],
};

export function buildOffice903(scene, materials, quality) {
  const k = new Kit(scene, materials);
  const H = H903;
  const A = {}; // named anchors used by the level logic
  const fx = []; // effect updaters
  const screens = []; // all workstation screens (for the L4 synchronisation moment)
  const doors = {};

  // ---------------- floors / ceilings
  k.room(-8, 8, 0, 10, H, 'marble');
  k.room(-26, -8, -12, 10, H, 'carpet');
  k.room(8, 22, 0, 10, H, 'carpet');
  k.room(8, 22, -12, 0, H, 'carpet');
  k.room(-8, 8, -12, 0, H, 'marble');
  k.ceilingLights(-8, 8, 0, 10, H); k.ceilingLights(-26, -8, -12, 10, H); k.ceilingLights(8, 22, -12, 10, H); k.ceilingLights(-8, 8, -12, 0, H);

  // ---------------- walls
  // reception
  k.wallX(10, -8, 8, H, 'wall', [{ from: -1.2, to: 1.2 }]); // main entrance (glass doors, decorative)
  k.box(2.4, 2.4, 0.06, 0, 1.2, 10, 'glass', { collide: true });
  k.box(0.06, 2.4, 0.08, 0, 1.2, 10, 'frame');
  k.wallX(0, -8, 8, H, 'wall', [{ from: -1, to: 1 }]);
  k.wallZ(-8, 0, 10, H, 'wall', [{ from: 6, to: 8 }]);
  k.wallZ(8, 0, 10, H, 'wall', [{ from: 2, to: 4 }]);
  // operations outer walls
  k.wallX(-12, -26, -8, H, 'wall');
  k.window('z', -26, -12, 10, H); k.window('x', 10, -26, -8, H);
  k.wallZ(-8, -12, 0, H, 'wall');
  // finance & HR / sales outer
  k.window('x', 10, 8, 22, H); k.window('z', 22, -12, 10, H);
  k.wallX(0, 8, 22, H, 'wall', [{ from: 18, to: 20 }]);
  k.wallX(-12, 8, 22, H, 'wall');
  k.wallZ(8, -12, 0, H, 'wall');
  // lobby north wall with lift opening
  k.wallX(-12, -8, 8, H, 'accent', [{ from: -1, to: 1 }]);

  // ---------------- doors
  doors.ops = makeDoor(k, 'z', -8, 7, 2, 'glass'); // reception -> operations
  doors.fin = makeDoor(k, 'z', 8, 3, 2, 'glass'); // reception -> finance & HR
  doors.sales = makeDoor(k, 'x', 0, 19, 2, 'glass'); // finance -> sales
  doors.lobby = makeDoor(k, 'x', 0, 0, 2, 'wood'); // reception -> lift lobby
  const lift = makeElevator(k, 0, -12, -1); doors.lift = lift.door; A.liftCar = lift;

  // ================= RECEPTION
  k.push(0, 4.2);
  k.box(3.2, 1.05, 0.7, 0, 0.525, 0, 'marble', { collide: true });
  k.box(3.3, 0.06, 0.8, 0, 1.08, 0, 'gold');
  k.box(3.0, 0.04, 0.5, 0, 0.75, -0.55, 'deskTop');
  k.box(0.62, 0.38, 0.03, 0.7, 1.2, -0.55, 'bezel', { ry: Math.PI });
  k.pop();
  const recScreen = new ScreenTexture(512, 320, SCREENS.alert);
  const recScrMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), new THREE.MeshBasicMaterial({ map: recScreen.texture, toneMapped: false }));
  recScrMesh.position.set(0.7, 1.2, 3.63); recScrMesh.rotation.y = Math.PI; k.root.add(recScrMesh);
  // back of monitor faces player; add front-facing duplicate so the player (in front of desk) can read it
  const recScr2 = recScrMesh.clone(); recScr2.rotation.y = 0; recScr2.position.z = 3.68; k.root.add(recScr2);
  A.recComputer = { pos: new THREE.Vector3(0.7, 1.15, 3.9), screen: recScreen };
  A.recDrawer = makeDrawer(k, -0.9, 0.85, 3.85, 0, 'deskWood');
  A.jilna = { pos: new THREE.Vector3(-0.4, 0, 3.0), rot: 0 };
  k.chair(-0.4, 2.6, 0);
  // logo wall
  const logo = logoPanel(2.3, 'light', { glow: true }); logo.position.set(-4.6, 1.65, 0.16); k.root.add(logo);
  // glowing brand arcs on the reception desk front: one arc lights up for roughly every two levels finished here
  const deskArcs = makeBrandArcs({ radius: 0.9, gap: 0.12, tube: 0.026, from: 0.06, to: 0.94 });
  deskArcs.group.position.set(0, 0.06, 4.565); k.root.add(deskArcs.group);
  const arcsFor = () => Math.min(4, Math.round(Math.min(7, store.levelsCompleted?.() ?? 0) * 4 / 7));
  deskArcs.setLit(arcsFor(), true);
  fx.push({ update(dt, t) { deskArcs.setLit(arcsFor()); deskArcs.update(dt, t); } });
  A.deskArcs = deskArcs;
  const logo2 = signMesh('Office 903', 'Microsoft Solutions Partner', 2.2, 0.7); logo2.position.set(4.6, 1.9, 0.12); k.root.add(logo2);
  // tree
  A.tree = { pos: k.christmasTree(-5, 3.5, 1.15) };
  A.ornament = { pos: new THREE.Vector3(-4.35, 1.6, 3.9) };
  const orn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffd36b', metalness: 1, roughness: 0.15, emissive: '#5a3a00' }));
  orn.position.copy(A.ornament.pos); k.root.add(orn); A.ornament.mesh = orn;
  // seating
  k.sofa(5.8, 7.6, Math.PI / 2, 2.4);
  k.box(1.0, 0.05, 0.6, 4.4, 0.42, 7.6, 'deskWood', { collide: true });
  k.box(0.9, 0.38, 0.5, 4.4, 0.2, 7.6, 'metal');
  k.sofa(4.4, 9.2, 0, 1.8);
  A.seatGift = { pos: new THREE.Vector3(4.4, 0.25, 7.6) };
  const sg = giftMesh(0.3, 'giftBlue'); sg.position.set(4.6, 0, 6.95); k.root.add(sg); A.seatGift.mesh = sg; A.seatGift.pos = sg.position.clone().setY(0.3);
  // framed poster (clue 3)
  const frame = signMesh('Restart the Magic', 'RED → GREEN → GOLD', 1.4, 1.0, '#0b2a55'); frame.position.set(7.88, 1.7, 7.2); frame.rotation.y = -Math.PI / 2; k.root.add(frame);
  A.poster = { pos: new THREE.Vector3(7.7, 1.5, 7.2), mesh: frame };
  k.plant(-7.3, 9.3); k.plant(7.3, 0.7); k.plant(-7.3, 0.7, 1.2);
  k.box(4, 0.02, 2.4, 0, 0.011, 7.4, 'rug');
  const xmasLights = makeFairyLights([
    [new THREE.Vector3(-7.9, 3.0, 9.9), new THREE.Vector3(-4, 2.75, 9.9), new THREE.Vector3(0, 3.0, 9.9), new THREE.Vector3(4, 2.75, 9.9), new THREE.Vector3(7.9, 3.0, 9.9)],
    [new THREE.Vector3(-7.9, 3.0, 0.15), new THREE.Vector3(-4, 2.7, 0.15), new THREE.Vector3(-1.2, 3.0, 0.15)],
    [new THREE.Vector3(1.2, 3.0, 0.15), new THREE.Vector3(4, 2.7, 0.15), new THREE.Vector3(7.9, 3.0, 0.15)],
  ]);
  k.root.add(xmasLights.mesh); fx.push(xmasLights); A.xmasLights = xmasLights;
  // tree lights (separate so they can light up in the L1 cinematic)
  const treeLights = makeFairyLights([Array.from({ length: 40 }, (_, i) => { const a = i * 0.55, y = 0.8 + i * 0.065, r = 1.2 * (1 - (y - 0.6) / 2.7); return new THREE.Vector3(-5 + Math.cos(a) * r, y, 3.5 + Math.sin(a) * r); })], 9);
  treeLights.mesh.visible = false; k.root.add(treeLights.mesh); fx.push(treeLights); A.treeLights = treeLights;
  const star = new THREE.Mesh(starGeometry(0.2), new THREE.MeshStandardMaterial({ color: '#ffd36b', emissive: '#ffb300', emissiveIntensity: 0.2 }));
  star.position.set(-5, 3.02, 3.5); k.root.add(star); A.treeStar = star;
  const treeLight = new THREE.PointLight('#ffc070', 0, 7, 2); treeLight.position.set(-5, 2, 3.5); k.root.add(treeLight); A.treeLight = treeLight;

  // ================= OPERATIONS ROOM
  // L2 finance zone
  screens.push(k.workstation(-11, 8.6, Math.PI, 'erp', { wood: true })); // Altaf's desk
  A.altafDesk = { pos: new THREE.Vector3(-11.5, 0.9, 8.3) };
  const sticky = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ color: '#ffe46b', emissive: '#3a3000' }));
  sticky.rotation.x = -Math.PI / 2; sticky.position.set(-11.55, 0.765, 8.45); k.root.add(sticky); A.altafDesk.mesh = sticky;
  A.altaf = { pos: new THREE.Vector3(-11.2, 0, 6.2), rot: -Math.PI / 2 - 0.4 };
  screens.push(k.workstation(-15, 8.6, Math.PI, 'erp', { chair: false }));
  A.sohail = { pos: new THREE.Vector3(-15, 0, 7.95), rot: Math.PI, seated: true };
  A.ledger = { pos: new THREE.Vector3(-15.5, 1.0, 8.4) };
  screens.push(k.workstation(-19, 8.6, Math.PI, 'powerbi'));
  // vault
  k.push(-22.8, 8.6, Math.PI);
  k.box(1.6, 2.0, 1.1, 0, 1.0, 0, 'metal', { collide: true });
  k.pop();
  const vaultDoor = new THREE.Group();
  const vd = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 32), new THREE.MeshStandardMaterial({ color: '#9aa3b2', metalness: 1, roughness: 0.25 }));
  vd.rotation.x = Math.PI / 2; vd.position.x = 0.6; vaultDoor.add(vd);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 24), materials.gold); wheel.position.set(0.6, 0, 0.08); vaultDoor.add(wheel);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), materials.gold); s.rotation.z = (i * Math.PI) / 3; s.position.set(0.6, 0, 0.08); vaultDoor.add(s); }
  vaultDoor.position.set(-23.4, 1.05, 8.0); vaultDoor.rotation.y = Math.PI; k.root.add(vaultDoor);
  A.vault = { pos: new THREE.Vector3(-22.8, 1.1, 7.6), door: vaultDoor, wheel };
  const vlight = new THREE.PointLight('#ffd36b', 0, 4, 2); vlight.position.set(-22.8, 1.2, 7.2); k.root.add(vlight); A.vault.light = vlight;

  // L3 warehouse simulation table
  k.push(-19.5, 0.5);
  k.box(4.2, 0.08, 2.6, 0, 0.85, 0, 'deskWood', { collide: true });
  k.box(4.0, 0.8, 2.4, 0, 0.42, 0, 'dark');
  for (let r = 0; r < 4; r++) { // mini racks
    k.box(0.06, 0.5, 2.0, -1.6 + r * 0.9, 1.14, 0, 'metal');
    for (let lvl = 0; lvl < 3; lvl++) k.box(0.5, 0.02, 2.0, -1.35 + r * 0.9, 0.92 + lvl * 0.18, 0, 'metal');
  }
  k.pop();
  const miniGifts = new THREE.Group();
  const gm = ['giftRed', 'giftGreen', 'giftBlue', 'giftGold'];
  for (let i = 0; i < 24; i++) { const g = giftMesh(0.1, gm[i % 4], materials); g.position.set(-21 + (i % 4) * 0.9 + 0.25, 0.94 + (Math.floor(i / 8) % 3) * 0.18, -0.2 + ((i * 7) % 5) * 0.2); g.rotation.y = i; miniGifts.add(g); }
  k.root.add(miniGifts); A.miniGifts = miniGifts;
  A.warehouse = { pos: new THREE.Vector3(-17.4, 1.0, 0.5) };
  screens.push(k.workstation(-17, 2.6, Math.PI / 2 * 0 + Math.PI, 'erp', { chair: false }));
  A.zeshan = { pos: new THREE.Vector3(-17.6, 0, -1.6), rot: Math.PI * 0.85 };
  A.daniel = { pos: new THREE.Vector3(-22.4, 0, -1.4), rot: Math.PI * 0.8 };
  // mini sleigh (launches in the L3 cinematic)
  const sleigh = new THREE.Group();
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), materials.red); sb.position.y = 0.12; sleigh.add(sb);
  const sbk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.28), materials.red); sbk.position.set(-0.22, 0.2, 0); sleigh.add(sbk);
  [-0.12, 0.12].forEach((z) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.015, 6, 20, Math.PI), materials.gold); r.rotation.z = Math.PI; r.position.set(0, 0.02, z); r.scale.y = 0.2; sleigh.add(r); });
  const sg2 = giftMesh(0.12, 'giftGold', materials); sg2.position.set(-0.05, 0.22, 0); sleigh.add(sg2);
  sleigh.position.set(-19.5, 0.9, 1.4); k.root.add(sleigh); A.sleigh = sleigh;

  // L4 automation zone
  const L4 = [[-12, -5.4], [-15.5, -5.4], [-19, -5.4], [-22.5, -5.4]];
  L4.forEach(([x, z], i) => screens.push(k.workstation(x, z, 0, ['code', 'erp', 'crm', 'crm'][i], { chair: false })));
  A.tanver = { pos: new THREE.Vector3(-12, 0, -4.78), rot: 0, seated: true };
  A.supriya = { pos: new THREE.Vector3(-15.5, 0, -4.78), rot: 0, seated: true };
  A.muteeb = { pos: new THREE.Vector3(-20.6, 0, -3.8), rot: -Math.PI * 0.75 };
  A.shilpaCRM = { pos: new THREE.Vector3(-22.5, 0, -4.78), rot: 0, seated: true };
  A.henna = { pos: new THREE.Vector3(-19, 0, -4.78), rot: 0, seated: true };
  A.pipes = { pos: new THREE.Vector3(-12, 1.0, -5.6) };
  A.einvoice = { pos: new THREE.Vector3(-15.5, 1.0, -5.6) };
  A.crmMatch = { pos: new THREE.Vector3(-21, 1.0, -5.6) };
  L4.forEach(([x, z]) => screens.push(k.workstation(x, z - 3.5, 0, 'erp')));
  // big automation dashboard on north wall
  const dash = screenMesh(5.0, 1.9, 'alert', true); dash.position.set(-17, 1.75, -11.88); k.root.add(dash);
  k.box(5.2, 2.1, 0.08, -17, 1.75, -11.93, 'bezel');
  A.dashboard = { pos: new THREE.Vector3(-17, 1.2, -11.2), mesh: dash };
  A.arslan = { pos: new THREE.Vector3(-14.0, 0, -10.6), rot: -0.6 };
  k.plant(-25.2, 9.2); k.plant(-25.2, -11.2); k.plant(-8.8, -11.2); k.plant(-25.2, -3);
  // operations decorations
  k.christmasTree(-24.6, -7.8, 0.8);
  // data streams (visible from mid-game)
  fx.push(addStream(k, [[-25.8, 3.0, 9], [-25.8, 3.0, -11], [-9, 3.0, -11.8]], '#38c6ff', 0.25));
  fx.push(addStream(k, [[-8.2, 2.9, 9], [-8.2, 2.9, -11]], '#6bffb0', 0.35));

  // ================= FINANCE & HR
  screens.push(k.workstation(11.5, 8.6, Math.PI, 'hr', { chair: false }));
  A.shilpaHR = { pos: new THREE.Vector3(11.5, 0, 7.95), rot: Math.PI, seated: true };
  A.hrMatch = { pos: new THREE.Vector3(11.5, 1.0, 8.4) };
  screens.push(k.workstation(15.5, 8.6, Math.PI, 'azure', { chair: false }));
  A.swetha = { pos: new THREE.Vector3(15.5, 0, 7.95), rot: Math.PI, seated: true };
  screens.push(k.workstation(20.2, 3.5, -Math.PI / 2, 'azure'));
  A.network = { pos: new THREE.Vector3(20.5, 1.0, 3.5) };
  A.mubeen = { pos: new THREE.Vector3(19.0, 0, 5.4), rot: Math.PI * 0.7 };
  for (let i = 0; i < 5; i++) k.cabinet(10 + i * 0.55, 0.45, 0, 1.25);
  A.fragDrawer = makeDrawer(k, 11.65, 0.75, 0.78, 0, 'cabinet', 0.46);
  A.frag1 = { pos: new THREE.Vector3(11.65, 0.85, 0.9) };
  k.plant(21.3, 9.3, 1.2); A.frag2 = { pos: new THREE.Vector3(21.0, 0.25, 8.6) };
  k.cabinet(21.5, 1.2, -Math.PI / 2, 1.9); A.frag3 = { pos: new THREE.Vector3(21.5, 2.05, 1.2) };
  k.meetingTable(15.5, 3.6, 2.4, 1.2);
  A.cloudCenter = new THREE.Vector3(15, 2.55, 5);
  // azure consumption easter egg sign
  const warn = signMesh('⚠ Consumption Alert', 'North Pole cloud: 9,999% of budget', 1.6, 0.6, '#5a1020'); warn.position.set(21.88, 1.7, 6.5); warn.rotation.y = -Math.PI / 2; k.root.add(warn);
  A.azureEgg = { pos: new THREE.Vector3(21.6, 1.5, 6.5) };

  // ================= SALES & MARKETING
  screens.push(k.workstation(11, -2.4, Math.PI, 'crm'));
  A.clay = { pos: new THREE.Vector3(12.5, 0, -3.4), rot: -Math.PI * 0.6 };
  A.clayLaptop = { pos: new THREE.Vector3(11, 1.0, -2.2) };
  screens.push(k.workstation(15, -2.4, Math.PI, 'crm', { chair: false }));
  A.fafroune = { pos: new THREE.Vector3(15, 0, -3.05), rot: Math.PI, seated: true };
  A.pipeline = { pos: new THREE.Vector3(14.5, 1.3, -11.2) };
  const pipe = screenMesh(3.6, 1.6, 'crm', true); pipe.position.set(14.5, 1.7, -11.88); k.root.add(pipe); A.pipelineScreen = pipe;
  k.box(3.8, 1.8, 0.08, 14.5, 1.7, -11.93, 'bezel');
  // marketing campaign board (west wall)
  k.box(0.08, 1.6, 3.0, 8.15, 1.6, -6, 'deskTop');
  const board = screenMesh(2.8, 1.4, 'marketing', true); board.position.set(8.2, 1.6, -6); board.rotation.y = Math.PI / 2; k.root.add(board); A.boardScreen = board;
  A.poster6 = { pos: new THREE.Vector3(8.9, 1.4, -6) };
  A.angel = { pos: new THREE.Vector3(9.4, 0, -7.9), rot: Math.PI / 2 };
  screens.push(k.workstation(11.5, -9.6, 0, 'marketing'));
  A.fazil = { pos: new THREE.Vector3(12.9, 0, -8.6), rot: -Math.PI / 2 };
  // glass meeting area for Tasneem
  k.glassWallZ(17, -12, -6.5, H, [{ from: -8.2, to: -7 }]);
  k.glassWallX(-6.5, 17, 22, H);
  k.meetingTable(19.5, -9.3, 2.6, 1.2);
  A.tasneem = { pos: new THREE.Vector3(19.5, 0, -7.6), rot: Math.PI };
  A.asset1 = { pos: new THREE.Vector3(19.9, 0.8, -9.3) };
  A.asset2 = { pos: new THREE.Vector3(21.6, 0.35, -2.0) };
  A.asset3 = { pos: new THREE.Vector3(9.0, 0.05, -10.9) };
  k.plant(21.3, -0.8); k.plant(8.8, -0.8); k.christmasTree(9.2, -11.0, 0.7);

  // ================= LOBBY
  const lobbySign = signMesh('Lifts', 'Oxford Tower · Business Bay', 1.8, 0.6); lobbySign.position.set(-3.4, 2.1, -11.88); k.root.add(lobbySign);
  A.liftPanel = { pos: new THREE.Vector3(1.4, 1.3, -11.7) };
  k.box(0.2, 0.35, 0.05, 1.45, 1.3, -11.88, 'chrome');
  A.symbols = [
    { id: 'snowflake', glyph: '❄', n: 3, pos: new THREE.Vector3(-7.85, 1.6, -4), ry: Math.PI / 2 },
    { id: 'star', glyph: '★', n: 1, pos: new THREE.Vector3(7.85, 0.6, -9.5), ry: -Math.PI / 2 },
    { id: 'bell', glyph: '🔔', n: 4, pos: new THREE.Vector3(-5.5, 2.75, -11.85), ry: 0 },
    { id: 'tree', glyph: '🎄', n: 2, pos: new THREE.Vector3(5, 1.0, -0.15), ry: Math.PI },
  ];
  A.symbols.forEach((s) => { const m = signMesh(s.glyph, '', 0.4, 0.4, '#081830', true); m.position.copy(s.pos); m.rotation.y = s.ry; k.root.add(m); s.mesh = m; m.visible = true; m.material.opacity = 0.18; m.material.transparent = true; });
  k.sofa(-5.5, -6, Math.PI / 2, 2.2); k.plant(-7.3, -0.8); k.plant(7.3, -11.2);
  k.christmasTree(5.6, -6.5, 1.0); k.box(5, 0.02, 3, 0, 0.011, -7, 'rug');
  ['giftRed', 'giftGold', 'giftGreen'].forEach((g, i) => k.gift(3.4 + i * 0.5, -10.8, 0.35, g, 0, i));
  const lobbyLights = makeFairyLights([[new THREE.Vector3(-7.9, 3.0, -11.85), new THREE.Vector3(-4, 2.7, -11.85), new THREE.Vector3(-1.1, 2.95, -11.85)], [new THREE.Vector3(1.1, 2.95, -11.85), new THREE.Vector3(4, 2.7, -11.85), new THREE.Vector3(7.9, 3.0, -11.85)], [new THREE.Vector3(-7.85, 3.0, -0.2), new THREE.Vector3(-7.85, 2.7, -6), new THREE.Vector3(-7.85, 3.0, -11.8)]]);
  k.root.add(lobbyLights.mesh); fx.push(lobbyLights);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 10, 28), materials.pine); wreath.position.set(0, 2.75, -11.85); k.root.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08), materials.red); bow.position.set(0, 2.42, -11.8); k.root.add(bow);
  A.idPad = { pos: new THREE.Vector3(0, 0.05, -10.4) };
  const pad = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshStandardMaterial({ color: '#1a2a44', emissive: '#2266ff', emissiveIntensity: 0.4 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.015, -10.4); k.root.add(pad); A.idPad.mesh = pad;

  // ---------------- hidden presents (5 here, 5 in Office 207)
  A.presents = [
    { id: 'p903-1', pos: new THREE.Vector3(-7.4, 0, 9.4), kind: 'giftRed' },
    { id: 'p903-2', pos: new THREE.Vector3(-25.3, 0, 5.0), kind: 'giftGreen' },
    { id: 'p903-3', pos: new THREE.Vector3(21.4, 0, 9.5), kind: 'giftGold' },
    { id: 'p903-4', pos: new THREE.Vector3(21.5, 0, -11.4), kind: 'giftBlue' },
    { id: 'p903-5', pos: new THREE.Vector3(-7.4, 0, -11.4), kind: 'giftRed' },
  ];
  A.presents.forEach((p) => { const m = giftMesh(0.22, p.kind, materials); m.position.copy(p.pos); m.rotation.y = p.pos.x; k.root.add(m); p.mesh = m; p.pos = p.pos.clone().setY(0.3); });

  // ---------------- holograms above key areas (fade in with progress)
  const holo = [
    [-15, 2.4, 7.2, '#ffd36b', 'erp', 0.18], [-19.5, 2.2, 0.5, '#6bffb0', 'erp', 0.28], [-17, 2.6, -6.5, '#4fd8ff', 'code', 0.38],
    [15, 2.4, 6, '#7fd4ff', 'azure', 0.48], [13, 2.4, -5, '#ff7aa8', 'crm', 0.55], [0, 2.6, -6, '#bfa2ff', 'powerbi', 0.6],
  ].map(([x, y, z, c, kind, th]) => {
    const st = new ScreenTexture(512, 320, SCREENS[kind]);
    const h = makeHoloPanel(1.6, 1.0, c, st.texture); h.mesh.position.set(x, y, z); k.root.add(h.mesh);
    return { update(dt, t, magic) { h.update(dt, t); h.mat.uniforms.uOpacity.value = THREE.MathUtils.clamp((magic - th) * 5, 0, 1); h.mesh.visible = h.mat.uniforms.uOpacity.value > 0.01; h.mesh.rotation.y = Math.sin(t * 0.3 + x) * 0.3; } };
  });
  fx.push(...holo);

  // snow outside the windows
  const snow = makeSnow(quality === 'low' ? 400 : 1400, { minX: -40, maxX: 36, minY: -6, maxY: 10, minZ: 10.6, maxZ: 22 });
  k.root.add(snow.mesh); fx.push(snow);
  const snow2 = makeSnow(quality === 'low' ? 200 : 700, { minX: 22.6, maxX: 34, minY: -6, maxY: 10, minZ: -14, maxZ: 10 });
  k.root.add(snow2.mesh); fx.push(snow2);
  const snow3 = makeSnow(quality === 'low' ? 200 : 700, { minX: -38, maxX: -26.6, minY: -6, maxY: 10, minZ: -14, maxZ: 10 });
  k.root.add(snow3.mesh); fx.push(snow3);

  return {
    kit: k, anchors: A, fx, screens, doors,
    spawn: { pos: new THREE.Vector3(0, 0, 8.6), yaw: 0 },
    center: new THREE.Vector3(-2, 0, -1),
    map: MAP_903,
    roomAt: (x, z) => MAP_903.rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)?.id,
  };
}

function addStream(k, pts, color, th) {
  const s = makeDataStream(pts.map((p) => new THREE.Vector3(...p)), color, th);
  k.root.add(s.mesh); return s;
}
