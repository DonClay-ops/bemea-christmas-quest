// Entry point: boot, main menu, HUD, menus (pause, settings, map, inventory, hints,
// leaderboard, credits), pointer-lock handling, the finale screen and test hooks.
import './ui/styles.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { Game, LEVELS } from './game/game.js';

gsap.ticker.lagSmoothing(0); // keep cinematic timing tied to real time, even after a slow frame
import { store, hashPin } from './core/store.js';
import { audio } from './core/audio.js';
import { computeScore, formatTime, SCORING } from './core/scoring.js';
import { KEY_DEFS } from './world/effects.js';
import { EMPLOYEES, ALL_EMPLOYEE_NAMES } from './config/employees.js';
import { MAP_903 } from './world/office903.js';
import { MAP_207 } from './world/office207.js';
import { $, $$, h, show, hide, toast, openModal, closeModal, modalOpen, dialogueOpen, cineStart, cineCaption, cineEnd, flash } from './ui/ui.js';
import * as LB from './leaderboard/leaderboard.js';
import { NOVA } from './game/levels.js';
import { loadBrand, logo, ARC_COLORS, BRAND } from './brand/brand.js';
import { partyBoard } from './ui/partyboard.js';

const PARAMS = new URLSearchParams(location.search);
const TEST = PARAMS.has('test');
const BOARD = PARAMS.has('board'); // big-screen party leaderboard for a TV at the Christmas party
const canvas = $('#scene');
const setLoad = (p, t) => { $('#load-bar').style.width = p + '%'; if (t) $('#load-text').textContent = t; };

let game;
async function boot() {
  setLoad(5, 'Unwrapping the BEMEA brand…');
  await loadBrand();
  if (BOARD) { hide('#loading'); partyBoard(); return; }
  setLoad(10, 'Building Oxford Tower…');
  await new Promise((r) => setTimeout(r, 30));
  try { game = new Game(canvas); }
  catch (e) { setLoad(100, 'WebGL is not available in this browser. Please use a recent desktop Chrome, Edge, Firefox or Safari with hardware acceleration enabled.'); console.error(e); return; }
  game.ui = UI;
  if (game.softwareGL) document.body.classList.add('soft');
  setLoad(45, 'Decorating the Christmas trees…');
  await new Promise((r) => setTimeout(r, 30));
  game.loadOffice('903');
  setLoad(85, 'Waking up NOVA…');
  game.renderer.compile(game.scene, game.camera);
  applySettings();
  setLoad(100, 'Ready');
  let last = performance.now();
  const loop = (now) => {
    const raw = (now - last) / 1000; last = now;
    game.update(Math.min(0.05, raw), raw); game.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setTimeout(() => { hide('#loading'); showMenu(); if (TEST) window.__game = testApi(); }, 250);
}

// ======================================================================== main menu
// Live top-5 panel on the landing page (refreshes while the menu is open)
let menuBoardTimer = 0;
async function refreshMenuBoard() {
  const list = $('#mb-list'), note = $('#mb-note'); if (!list) return;
  let res; try { res = await LB.fetchBoard('champion'); } catch { res = { demo: true, rows: [] }; }
  list.innerHTML = '';
  const rows = res.rows.slice(0, 5);
  if (!rows.length) list.append(h('li', { class: 'mb-empty' }, 'No finishers yet. Be the first!'));
  rows.forEach((r, i) => list.append(h('li', { class: 'mb-row' + (i < 3 ? ' top' + (i + 1) : '') },
    h('span', { class: 'mb-rank' }, ['🥇', '🥈', '🥉'][i] || String(i + 1)), h('span', { class: 'mb-name' }, r.name),
    h('span', { class: 'mb-score' }, r.score.toLocaleString('en-US')), h('span', { class: 'mb-time' }, formatTime(r.seconds)))));
  note.textContent = res.demo ? 'Demo board: scores on this computer only' : 'Live: the whole BEMEA team';
  note.classList.toggle('live', !res.demo);
  clearTimeout(menuBoardTimer);
  menuBoardTimer = setTimeout(() => { if (game.mode === 'menu') refreshMenuBoard(); }, 30000);
}

function showMenu() {
  refreshMenuBoard();
  game.mode = 'menu'; game.cineCam = false; game.fireworks = false;
  hide('#hud'); hide('#finale'); hide('#resume'); show('#menu');
  $('#btn-continue').disabled = !store.hasSave() && !LB.backendConfigured;
  if (document.pointerLockElement) document.exitPointerLock();
  $('#menu .btn.primary').focus();
}
$('#menu').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act; if (!act) return;
  audio.init(); audio.play('click');
  ({ start: askName, continue: continueGame, how: howToPlay, leaderboard: () => leaderboard(), settings: settingsModal, credits })[act]?.();
});

const pinInput = (label) => h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 4, pattern: '[0-9]*', placeholder: '••••', class: 'pin-input', 'aria-label': label });
const onlyDigits = (inp) => inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); });

function askName() {
  openModal({ kicker: 'New adventure', title: 'Choose your name and PIN', build: (b, api) => {
    b.append(h('p', { class: 'lead', html: `Your name appears on the shared leaderboard: use a first name or nickname. Your <b>4-digit PIN</b> lets you stop at any time and continue later${LB.backendConfigured ? ', on this or any other computer' : ' on this computer'}. Don’t use a PIN you use anywhere else.` }));
    const inp = h('input', { type: 'text', maxlength: 24, placeholder: 'e.g. Snow Champion', 'aria-label': 'Display name', value: '' });
    const pin = pinInput('Choose a 4-digit PIN'), pin2 = pinInput('Repeat your PIN');
    [pin, pin2].forEach(onlyDigits);
    const go = h('button', { type: 'button', class: 'btn primary' }, 'Begin the quest');
    b.append(h('label', { class: 'field' }, h('span', {}, 'Display name'), inp),
      h('div', { class: 'pin-row' }, h('label', { class: 'field' }, h('span', {}, '4-digit PIN'), pin), h('label', { class: 'field' }, h('span', {}, 'Repeat PIN'), pin2)),
      h('div', { class: 'actions' }, go));
    const start = async () => {
      const n = inp.value.trim().replace(/[<>]/g, '').slice(0, 24);
      if (n.length < 2) return api.msg('Please enter a name of at least 2 characters.', 'err');
      if (!/^\d{4}$/.test(pin.value)) return api.msg('Please choose a PIN of exactly 4 digits.', 'err');
      if (pin.value !== pin2.value) return api.msg('The two PINs don’t match. Please type them again.', 'err');
      const hash = await hashPin(n, pin.value);
      const existing = store.findSave(n);
      if (existing && existing.pinHash && existing.pinHash !== hash) return api.msg('That name already has a saved game on this computer. Choose another name, or use Continue Game.', 'err');
      if (existing && !existing.completed && !confirm(`${n}, you already have a saved game at Level ${existing.level}. Start again from the beginning? (Cancel to keep it; use Continue Game instead.)`)) return;
      closeModal(true); startGame(n, pin.value, hash);
    };
    go.addEventListener('click', start); [inp, pin, pin2].forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); }));
    setTimeout(() => inp.focus(), 50);
  } });
}

async function startGame(name, pin = null, pinHash = null) {
  store.newRun(name, pinHash);
  hide('#menu');
  LB.startRun(name, pin).then((r) => { if (r && store.run) { store.run.runId = r.runId; store.run.runToken = r.token; store.save(); syncNow(); } });
  game.loadOffice('903');
  const sp = game.world.spawn; game.player.teleport(sp.pos, sp.yaw);
  audio.startMusic('calm');
  await introCinematic();
  enterPlay();
  UI.levelBanner(1, LEVELS[0].title);
  setTimeout(() => toast(`💾 Progress saves automatically. To stop, just close the game: next time choose Continue Game and enter your name and PIN.`, 7000), 4500);
}

function continueGame() {
  const saves = store.listSaves();
  openModal({ kicker: 'Welcome back', title: 'Continue your adventure', build: (b, api) => {
    b.append(h('p', { class: 'lead', html: `Enter the name and 4-digit PIN you chose when you started.${LB.backendConfigured ? ' Your progress follows you to any computer.' : ''}` }));
    const inp = h('input', { type: 'text', maxlength: 24, 'aria-label': 'Display name', placeholder: 'Your display name' });
    const pin = pinInput('Your 4-digit PIN'); onlyDigits(pin);
    if (saves.length) {
      const chips = h('div', { class: 'save-chips' });
      saves.slice(0, 8).forEach((sv) => chips.append(h('button', { type: 'button', class: 'save-chip', onclick: () => { inp.value = sv.name; pin.value = ''; pin.focus(); } }, h('b', {}, sv.name), h('small', {}, sv.completed ? 'Finished' : `Level ${sv.level}`))));
      b.append(h('div', { class: 'field' }, h('span', {}, 'Saved on this computer (click your name)'), chips));
    }
    const go = h('button', { type: 'button', class: 'btn primary' }, 'Continue');
    b.append(h('div', { class: 'pin-row' }, h('label', { class: 'field' }, h('span', {}, 'Display name'), inp), h('label', { class: 'field' }, h('span', {}, '4-digit PIN'), pin)), h('div', { class: 'actions' }, go));
    let busy = false;
    const submit = async () => {
      if (busy) return;
      const n = inp.value.trim(), p = pin.value;
      if (n.length < 2 || !/^\d{4}$/.test(p)) return api.msg('Please enter your name and your 4-digit PIN.', 'err');
      busy = true; go.disabled = true; api.msg('Checking…');
      try {
        const hash = await hashPin(n, p);
        const local = store.findSave(n);
        const localOk = !!local && (!local.pinHash || local.pinHash === hash);
        let cloud = null;
        try { cloud = await LB.loadProgress(n, p); } catch (e) { if (!localOk) return api.msg(e.message, 'err'); }
        if (cloud && cloud.state && (!localOk || (cloud.state.elapsedMs || 0) > (local.elapsedMs || 0))) {
          store.useRun({ ...cloud.state, runId: cloud.runId, runToken: cloud.token, pinHash: hash });
        } else if (localOk) {
          store.load(n);
          // the server hands out a fresh run token on every successful PIN check
          if (cloud && cloud.runId === store.run.runId) { store.run.runToken = cloud.token; store.run.pinHash = hash; store.save(); }
        } else return api.msg(local ? 'That PIN is not right for this name. Please try again.' : 'No saved game found for that name and PIN.', 'err');
        closeModal(true); resumeGame();
      } finally { busy = false; go.disabled = false; }
    };
    go.addEventListener('click', submit); [inp, pin].forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); }));
    setTimeout(() => (saves.length === 1 ? (inp.value = saves[0].name, pin) : inp).focus(), 50);
  } });
}

// ---- online save: a few seconds after each change, at each level, and when the tab is hidden
let syncTimer = 0;
function syncNow(opts) { clearTimeout(syncTimer); syncTimer = 0; if (store.run) LB.saveProgress(store.run, opts); }
store.on((type) => {
  if (!LB.backendConfigured || !store.run) return;
  if (type === 'level') syncNow();
  else if (type === 'saved' && !syncTimer) syncTimer = setTimeout(syncNow, 15000);
});
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && store.run && game.mode !== 'menu') { store.run.pos = { x: game.player.pos.x, z: game.player.pos.z, yaw: game.player.yaw }; store.save(); syncNow({ keepalive: true }); } });

function resumeGame() {
  hide('#menu');
  const r = store.run;
  if (r.completed) { game.loadOffice('207'); game.player.teleport(new THREE.Vector3(0, 0, -16), 0); }
  else {
    game.loadOffice(r.office || '903');
    if (r.pos) game.player.teleport(new THREE.Vector3(r.pos.x, 0, r.pos.z), r.pos.yaw);
    else { const s = game.levelStart(r.level); game.player.teleport(s.pos, s.yaw); }
  }
  audio.startMusic(r.level >= 3 ? 'magic' : 'calm');
  enterPlay();
  toast(`Welcome back, ${escapeHtml(r.name)}! Level ${r.level}: ${LEVELS[r.level - 1].title}`);
}

async function introCinematic() {
  game.A.xmasLights.setFlicker(0.35);
  await game.cinematic(async (c) => {
    await c.look(new THREE.Vector3(0, 1.7, 9.4), new THREE.Vector3(0, 1.6, 4), 0);
    c.caption('Christmas Eve at BEMEA. Office 903, Oxford Tower, Business Bay.');
    await c.wait(2.4);
    c.caption('Suddenly, the office lights flicker…');
    audio.play('error'); await c.wait(1.6);
    await c.look(new THREE.Vector3(0.4, 1.5, 6.2), new THREE.Vector3(0.7, 1.2, 3.7), 1.6);
    c.caption('Monitors display mysterious messages…');
    await c.wait(1.6);
    audio.play('magic'); flash(0.5);
    c.caption('⚠ CRITICAL ALERT: SANTA’S MICROSOFT CLOUD HAS CRASHED! ⚠');
    await c.wait(2.6);
    c.caption('A strange voice whispers: “Find Jilna at reception. She has the ticket…”');
    await c.look(new THREE.Vector3(0, 1.7, 8.6), new THREE.Vector3(-0.4, 1.5, 3.0), 1.4);
    await c.wait(1.6);
  });
}

function enterPlay() {
  show('#hud'); game.mode = 'play'; UI.hud();
  requestLock();
}
function requestLock() {
  if (TEST) return;
  try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* unsupported */ }
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) { game.lockWorks = true; hide('#resume'); return; }
  if (game.mode === 'play' && !modalOpen() && !dialogueOpen()) pauseMenu();
});
document.addEventListener('pointerlockerror', () => { /* fall back to drag-to-look and arrow keys */ });
$('#btn-resume').addEventListener('click', () => { hide('#resume'); requestLock(); });
canvas.addEventListener('click', () => { if (game?.mode === 'play' && !document.pointerLockElement && game.lockWorks) requestLock(); });

// ======================================================================== keyboard
addEventListener('keydown', (e) => {
  if (!game || game.mode === 'menu' || game.mode === 'loading') return;
  if (dialogueOpen()) return;
  if (modalOpen()) { if (['KeyM', 'KeyI', 'KeyH'].includes(e.code) && openOverlay === e.code) { e.preventDefault(); closeModal(); } return; }
  if (game.mode !== 'play') return;
  switch (e.code) {
    case 'KeyE': game.use(); break;
    case 'KeyH': e.preventDefault(); hintModal(); break;
    case 'KeyM': e.preventDefault(); mapModal(); break;
    case 'KeyI': e.preventDefault(); inventoryModal(); break;
    case 'Escape': case 'KeyP': pauseMenu(); break;
    default: break;
  }
});
$('#hud').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act; if (!act || game.mode !== 'play') return;
  ({ hint: hintModal, map: mapModal, inventory: inventoryModal, pause: pauseMenu })[act]?.();
});
let openOverlay = null;
function overlay(code, opts) {
  game.mode = 'overlay'; openOverlay = code;
  if (document.pointerLockElement) document.exitPointerLock();
  openModal({ ...opts, onClose: () => { openOverlay = null; opts.onClose?.(); if (game.mode === 'overlay') { game.mode = 'play'; UI.afterOverlay(); } } });
}

// ======================================================================== UI controller used by the game
const UI = {
  hud() {
    const r = store.run; if (!r) return;
    const lv = r.completed ? 10 : r.level; const def = LEVELS[lv - 1];
    $('#hud-lvl-num').textContent = r.completed ? 'ADVENTURE COMPLETE' : `LEVEL ${lv} OF 10 · ${def.office === '903' ? 'OFFICE 903' : 'OFFICE 207'}`;
    $('#hud-lvl-title').textContent = def.title;
    const steps = def.steps(game.A || {});
    const cur = steps.findIndex((s) => !s.done);
    const ul = $('#hud-steps'); const html = steps.map((s, i) => `<li class="${s.done ? 'done' : i === cur ? 'current' : ''}">${s.text}</li>`).join('');
    if (ul.innerHTML !== html) ul.innerHTML = html;
    const keys = KEY_DEFS.map((k) => `<span class="keyslot ${r.keys.includes(k.level) ? 'got' : ''}" title="${k.name}" style="color:${k.color}">${r.keys.includes(k.level) ? '🗝️' : k.level}</span>`).join('');
    if ($('#hud-keys').innerHTML !== keys) $('#hud-keys').innerHTML = keys;
    $('#hud-time').textContent = formatTime((r.finalSeconds ?? r.elapsedMs / 1000));
    $('#hud-score').textContent = game.liveScore().total.toLocaleString('en-US');
    $('#hud-presents').textContent = r.presents.length;
    const room = game.world?.roomAt(game.player.pos.x, game.player.pos.z);
    const rm = game.world?.map.rooms.find((x) => x.id === room);
    $('#location').textContent = `📍 ${game.world?.map.name}${rm ? ' · ' + rm.label : ''}`;
  },
  prompt(label) {
    const p = $('#prompt');
    if (!label) { if (!p.classList.contains('hidden')) hide(p); $('#crosshair').classList.remove('focus'); return; }
    const html = `<kbd>E</kbd>${label}`; if (p.innerHTML !== html) p.innerHTML = html; show(p); $('#crosshair').classList.add('focus');
  },
  afterOverlay() {
    if (game.mode !== 'play') return;
    if (!TEST && game.lockWorks && !document.pointerLockElement) show('#resume');
  },
  keyBanner(def) { toast(`<b style="color:${def.color}">🗝️ ${def.name}</b> collected!`, 4200); },
  levelBanner(n, title) {
    const b = h('div', { class: 'toast level-toast', style: 'font-size:16px' }); b.innerHTML = `<div style="font-size:11px;letter-spacing:.2em;color:#ffd36b">LEVEL ${n}</div><b>${title}</b>`;
    $('#toasts').append(b); setTimeout(() => b.remove(), 3600);
  },
  novaJoke() {
    const jokes = ['NOVA: “Tip: I tried turning Christmas off and on again. It is now on. Mostly.”', 'NOVA: “My confidence in your success is 99.9%. The remaining 0.1% is a coffee break.”', 'NOVA: “If you are lost, press H. If you are very lost, press H twice. If you are a reindeer, that is a different ticket.”', 'NOVA: “Fun fact: Santa’s cloud has more snow than storage.”', 'NOVA: “I am a Copilot. You are the pilot. Please do not crash the sleigh.”'];
    toast('💬 ' + jokes[Math.floor(Math.random() * jokes.length)], 5200);
  },
  finale,
};

// ======================================================================== modals
function howToPlay() {
  const fromGame = game.mode !== 'menu';
  const opts = { kicker: 'Guide', title: 'How to Play', build: (b) => {
    b.append(h('div', { class: 'grid cols-2' },
      h('div', { class: 'card', html: '<b>Controls</b><table class="ledger"><tr><td>W A S D</td><td>Move</td></tr><tr><td>Mouse / Arrow keys</td><td>Look around</td></tr><tr><td>Shift</td><td>Walk faster</td></tr><tr><td>E</td><td>Interact / continue dialogue</td></tr><tr><td>H</td><td>Hint</td></tr><tr><td>M</td><td>Map</td></tr><tr><td>I</td><td>Inventory</td></tr><tr><td>Esc</td><td>Pause</td></tr></table>' }),
      h('div', { class: 'card', html: `<b>Your mission</b><p class="lead">Explore Office 903 and Office 207, help your colleagues, solve ten Christmas challenges and collect the keys that unlock the legendary treasure.</p><b>Tips</b><ul class="lead"><li>Your current objective is always shown top-left.</li><li>A golden beacon marks where to go next (toggle in Settings).</li><li>Look at a person or object until a prompt appears, then press <b>E</b>.</li><li>Puzzles can be retried freely. Hints cost ${SCORING.HINT_PENALTY} points.</li><li>Ten hidden presents are worth ${SCORING.PRESENT_POINTS} points each.</li><li>Every level ends with a timed mini-game to earn its key: Word Hunt, One-Stroke Route, Four by Four or Mini Crossword, all themed on Microsoft business apps. Stuck? The game’s hint button always gets you through.</li></ul>` }),
    ));
    b.append(h('p', { class: 'lead', html: `<b>Scoring:</b> ${SCORING.LEVEL_POINTS} per level · +${SCORING.NO_HINT_BONUS} per level with no hints · +${SCORING.PRESENT_POINTS} per hidden present · −${SCORING.HINT_PENALTY} per hint · completion bonus up to ${SCORING.COMPLETION_BONUS_MAX} (full bonus at ${SCORING.FULL_BONUS_SECONDS / 60}:00 or faster, reducing to zero at ${SCORING.ZERO_BONUS_SECONDS / 60}:00; the clock keeps running during puzzles and mini-games). Scores never go below zero.` }));
  } };
  fromGame ? overlay('how', opts) : openModal(opts);
}

function settingsModal() {
  const s = store.settings;
  const opts = { kicker: 'Options', title: 'Settings', build: (b) => {
    const row = (label, input, out) => h('div', { class: 'setting-row' }, h('label', {}, label), input, out || h('span'));
    const slider = (key, min, max, step) => { const out = h('span', {}, String(s[key])); const i = h('input', { type: 'range', min, max, step, value: s[key], 'aria-label': key }); i.addEventListener('input', () => { s[key] = Number(i.value); out.textContent = i.value; store.saveSettings(); applySettings(); }); return [i, out]; };
    const check = (key) => { const i = h('input', { type: 'checkbox', 'aria-label': key }); i.checked = !!s[key]; i.addEventListener('change', () => { s[key] = i.checked; store.saveSettings(); applySettings(); }); return i; };
    b.append(row('Mouse sensitivity', ...slider('sensitivity', 0.2, 3, 0.1)));
    b.append(row('Invert mouse Y', check('invertY')));
    b.append(row('Master volume', ...slider('master', 0, 1, 0.05)));
    b.append(row('Music volume', ...slider('music', 0, 1, 0.05)));
    b.append(row('Effects volume', ...slider('sfx', 0, 1, 0.05)));
    b.append(row('Mute all audio', check('muted')));
    const g = h('select', { 'aria-label': 'Graphics quality' }, ...['auto', 'low', 'medium', 'high'].map((q) => h('option', { value: q }, q[0].toUpperCase() + q.slice(1))));
    g.value = s.graphics; g.addEventListener('change', () => { s.graphics = g.value; store.saveSettings(); if (g.value !== 'auto') { game.autoTuned = true; game.applyQuality(g.value); } });
    b.append(row('Graphics quality', g, h('span', { class: 'lead' }, game.measuredFps ? `${game.measuredFps} fps` : '')));
    b.append(row('Reduced motion', check('reducedMotion')));
    b.append(row('Objective beacon', check('beacon')));
    b.append(row('Text size', ...slider('textSize', 0.9, 1.4, 0.05)));
    b.append(h('p', { class: 'lead' }, 'Settings are saved on this device.'));
  } };
  game.mode !== 'menu' ? overlay('settings', opts) : openModal(opts);
}
function applySettings() {
  const s = store.settings;
  audio.applyVolumes();
  document.documentElement.style.setProperty('--ts', s.textSize);
  document.body.classList.toggle('reduced', !!s.reducedMotion);
}

function credits() {
  openModal({ kicker: 'Credits', title: 'BEMEA Christmas Quest', build: (b) => {
    b.append(h('div', { class: 'lead', html: `
      <p>Created for the team at <b>Business Experts MEA LLC (BEMEA)</b>, Dubai, UAE.</p>
      <p><b>Design, code, puzzles, procedural 3D art and original synthesised music</b> were produced with AI-assisted development (Opus 5.5 via Microsoft Copilot) and reviewed by people.</p>
      <p><b>Technology:</b> three.js (MIT), GSAP (Standard “no charge” licence), Vite (MIT), Web Audio API. All 3D models, textures and audio are generated in code; no third-party art or music assets are used.</p>
      <p><b>Starring:</b> ${ALL_EMPLOYEE_NAMES.join(', ')}, and NOVA, the Christmas Copilot.</p>
      <p>Character appearances are fictional placeholders. Office layouts are fictionalised and do not reproduce the real Oxford Tower floor plans. All story content, customers, invoices, figures and codes are fictional. Microsoft product names are used for light-hearted, descriptive reference only; this is not a Microsoft product and is not endorsed by Microsoft.</p>` }));
  } });
}

function pauseMenu() {
  if (game.mode !== 'play') return;
  overlay('pause', { kicker: 'Paused', title: 'Take a breather', build: (b) => {
    const btn = (label, fn, cls = '') => { const x = h('button', { type: 'button', class: 'btn ' + cls }, label); x.addEventListener('click', fn); return x; };
    b.append(h('div', { class: 'grid cols-2' },
      btn('▶ Resume', () => { closeModal(); requestLock(); }, 'primary'),
      btn('⚙ Settings', () => { closeModal(true); game.mode = 'play'; settingsModal(); }),
      btn('❓ How to play', () => { closeModal(true); game.mode = 'play'; howToPlay(); }),
      btn('🧭 I’m stuck: take me to my objective', () => { closeModal(true); game.mode = 'play'; unstick(); }),
      btn('↺ Restart this level', () => confirmBox('Restart this level?', 'Your progress within this level will be reset. Keys from earlier levels are kept.', restartLevel)),
      btn('⟲ Restart the whole adventure', () => confirmBox('Restart the adventure?', 'All progress will be erased and you will start again from Level 1 with the same name.', () => { const n = store.run.name; closeModal(true); startGame(n); })),
      btn('🗑 Reset saved progress', () => confirmBox('Reset saved progress?', 'This deletes the saved game on this device and returns to the main menu.', () => { store.resetSave(); closeModal(true); showMenu(); })),
      btn('⌂ Save and quit to menu', () => { saveNow(); closeModal(true); showMenu(); }),
    ));
    b.append(h('p', { class: 'lead', style: 'margin-top:12px' }, `Player: ${store.run.name} · Time ${formatTime(store.run.elapsedMs / 1000)} · Hints used ${store.run.hintsUsed} · Presents ${store.run.presents.length}/10`));
  } });
}
function confirmBox(title, text, fn) {
  openModal({ kicker: 'Please confirm', title, onClose: () => { if (game.mode === 'overlay') { game.mode = 'play'; UI.afterOverlay(); } }, build: (b) => {
    b.append(h('p', { class: 'lead' }, text));
    const yes = h('button', { type: 'button', class: 'btn primary' }, 'Yes, continue'); const no = h('button', { type: 'button', class: 'btn' }, 'Cancel');
    yes.addEventListener('click', fn); no.addEventListener('click', () => closeModal());
    b.append(h('div', { class: 'actions' }, no, yes));
  } });
}
function saveNow() { if (!store.run) return; store.run.pos = { x: game.player.pos.x, z: game.player.pos.z, yaw: game.player.yaw }; store.run.office = game.office; store.save(); }
function unstick() {
  const r = store.run; const def = LEVELS[r.level - 1];
  if (def.office !== game.office) { game.loadOffice(def.office); r.office = def.office; }
  const s = game.levelStart(r.level); game.player.teleport(s.pos, s.yaw); saveNow();
  toast('📍 Moved to the start of your current objective area.'); UI.afterOverlay();
}
function restartLevel() {
  const n = store.run.level;
  store.restartLevel(n, `L${n}:`);
  closeModal(true); game.mode = 'play';
  game.loadOffice(LEVELS[n - 1].office); store.run.office = game.office;
  const s = game.levelStart(n); game.player.teleport(s.pos, s.yaw); saveNow();
  toast(`↺ Level ${n} restarted.`); UI.afterOverlay();
}

function hintModal() {
  const r = store.run; const n = r.level; const def = LEVELS[n - 1];
  overlay('KeyH', { kicker: `Level ${n} · Hints`, title: def.title, build: (b, api) => {
    const revealed = r.hintsRevealed[n] || 0;
    b.append(h('p', { class: 'lead' }, `Hints are optional. Each new hint costs ${SCORING.HINT_PENALTY} points and removes this level’s no-hint bonus (+${SCORING.NO_HINT_BONUS}). Hints you already revealed are free to read again.`));
    def.hints.slice(0, revealed).forEach((t, i) => b.append(h('div', { class: 'card', style: 'margin-bottom:8px' }, h('b', {}, `Hint ${i + 1}: `), t)));
    if (revealed < def.hints.length) {
      const btn = h('button', { type: 'button', class: 'btn gold' }, `Reveal hint ${revealed + 1} of ${def.hints.length} (−${SCORING.HINT_PENALTY})`);
      btn.addEventListener('click', () => { r.hintsRevealed[n] = revealed + 1; store.useHint(n); audio.play('magic'); closeModal(true); game.mode = 'play'; hintModal(); });
      b.append(h('div', { class: 'actions' }, btn));
    } else b.append(h('p', { class: 'lead' }, 'All hints for this level are revealed. Still stuck? Pause › “I’m stuck” moves you to the objective area.'));
  } });
}

function inventoryModal() {
  const r = store.run;
  overlay('KeyI', { kicker: 'Inventory', title: `${r.name}’s satchel`, build: (b) => {
    b.append(h('b', {}, `Christmas keys (${r.keys.length}/10)`));
    b.append(h('div', { class: 'inv-grid', style: 'margin:8px 0 14px' }, ...KEY_DEFS.map((k) => h('div', { class: 'inv-item', style: r.keys.includes(k.level) ? `border-color:${k.color};box-shadow:0 0 12px ${k.color}55` : 'opacity:.4' }, h('div', { class: 'ico' }, r.keys.includes(k.level) ? '🗝️' : '🔒'), h('div', { style: `color:${k.color};font-weight:700` }, k.name), h('small', {}, `Level ${k.level}`)))));
    b.append(h('b', {}, 'Items and clues'));
    const items = r.inventory.length ? r.inventory.map((i) => h('div', { class: 'inv-item' }, h('div', { class: 'ico' }, i.icon), h('b', {}, i.name), h('small', { style: 'display:block;color:#9fb1cc' }, i.desc || ''))) : [h('p', { class: 'lead' }, 'Nothing yet.')];
    b.append(h('div', { class: 'inv-grid', style: 'margin:8px 0 14px' }, ...items));
    b.append(h('p', { class: 'lead' }, `🎁 Hidden presents: ${r.presents.length}/10 · 🌟 Easter eggs: ${store.count('egg:')}`));
  } });
}

function mapModal() {
  overlay('KeyM', { kicker: 'Map · fictionalised layout', title: 'Oxford Tower, Business Bay', wide: true, build: (b) => {
    const wrap = h('div', { class: 'grid cols-2' }); b.append(wrap);
    [MAP_903, MAP_207].forEach((m) => {
      const c = h('canvas', { id: 'map-canvas', width: 520, height: 420, 'aria-label': m.name });
      wrap.append(h('div', {}, h('b', {}, m.name + (game.office === (m === MAP_903 ? '903' : '207') ? ' · you are here' : '')), c));
      drawMap(c, m, m === MAP_903 ? '903' : '207');
    });
    b.append(h('p', { class: 'lead' }, 'Gold = unlocked · Grey = locked · ✓ = completed challenge · Arrow = you. The layout is a creative interpretation, not the real floor plan.'));
  } });
}
function drawMap(c, m, office) {
  const g = c.getContext('2d'), B = m.bounds; const W = c.width, H = c.height, pad = 20;
  const sx = (W - pad * 2) / (B.maxX - B.minX), sz = (H - pad * 2) / (B.maxZ - B.minZ), s = Math.min(sx, sz);
  const X = (x) => pad + (x - B.minX) * s, Z = (z) => pad + (z - B.minZ) * s;
  g.fillStyle = '#060d1f'; g.fillRect(0, 0, W, H);
  const lvl = store.run.completed ? 11 : store.run.level;
  m.rooms.forEach((r) => {
    const open = lvl >= r.unlock || store.levelsCompleted() >= r.unlock - 1;
    g.fillStyle = open ? 'rgba(255,211,107,0.16)' : 'rgba(255,255,255,0.05)'; g.strokeStyle = open ? '#ffd36b' : '#3a4560'; g.lineWidth = 2;
    g.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s); g.strokeRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s);
    g.fillStyle = open ? '#fff' : '#6b7a99'; g.font = '12px Segoe UI'; g.textAlign = 'center';
    g.fillText((open ? '' : '🔒 ') + r.label, X((r.x0 + r.x1) / 2), Z((r.z0 + r.z1) / 2));
  });
  LEVELS.filter((l) => l.office === office).forEach((l) => {
    const d = store.has(`levelDone:${l.n}`); const x = X(l.start[0]), z = Z(l.start[1]) + 16;
    g.beginPath(); g.arc(x, z, 10, 0, 7); g.fillStyle = d ? '#34d399' : l.n === store.run.level ? '#ff5a7a' : '#1d2a48'; g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 11px Segoe UI'; g.fillText(d ? '✓' : String(l.n), x, z + 4);
  });
  if (game.office === office) {
    const p = game.player.pos, f = game.player.forward();
    g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(Math.atan2(f.z, f.x) + Math.PI / 2);
    g.fillStyle = '#4fd8ff'; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.restore();
  }
}

async function leaderboard(highlightId) {
  const fromGame = game.mode !== 'menu';
  const opts = { kicker: 'Shared competition', title: 'Christmas Leaderboard', wide: true, build: (b) => {
    if (!LB.backendConfigured) b.append(h('div', { class: 'demo-banner', html: '<b>DEMONSTRATION MODE.</b> No leaderboard backend is configured for this build, so scores are stored only in this browser and are <b>not shared</b> with colleagues. Entries marked “Demo” are sample data.' }));
    const tabs = h('div', { class: 'tabs', role: 'tablist' }); const body = h('div'); b.append(tabs, body);
    const load = async (cat) => {
      $$('button', tabs).forEach((x) => x.setAttribute('aria-selected', String(x.dataset.cat === cat)));
      body.innerHTML = '<p class="lead">Loading…</p>';
      const { rows, demo } = await LB.fetchBoard(cat);
      const c = LB.CATEGORIES.find((x) => x.id === cat);
      const t = h('table', { class: 'lb' }, h('tr', {}, ...['#', 'Player', 'Score', 'Time', 'Hints', 'Presents'].map((x) => h('th', {}, x))));
      rows.slice(0, 50).forEach((r, i) => t.append(h('tr', { class: r.id === highlightId ? 'me' : '' }, h('td', {}, String(i + 1)), h('td', {}, r.name, r.demo && r.seed ? h('span', { class: 'tag' }, 'Demo') : null), h('td', {}, r.score.toLocaleString('en-US')), h('td', {}, formatTime(r.seconds)), h('td', {}, String(r.hints)), h('td', {}, `${r.presents}/10`))));
      body.innerHTML = ''; body.append(h('p', { class: 'lead' }, `${c.name}: ${c.desc}.${demo ? ' (local demonstration data)' : ''}`), rows.length ? t : h('p', { class: 'lead' }, 'No completed adventures yet. Be the first!'));
      body.append(h('p', { class: 'lead', style: 'font-size:.85em' }, 'Ties are broken by fewer hints, then faster time, then earlier submission.'));
    };
    LB.CATEGORIES.forEach((c) => { const x = h('button', { type: 'button', class: 'btn small', role: 'tab', 'data-cat': c.id }, c.name); x.addEventListener('click', () => load(c.id)); tabs.append(x); });
    load('champion');
  } };
  fromGame && game.mode === 'play' ? overlay('lb', opts) : openModal(opts);
}

// ======================================================================== finale
async function finale() {
  const r = store.run; const fin = $('#finale'); fin.innerHTML = ''; show(fin); hide('#hud');
  audio.startMusic('celebrate'); audio.setMood('celebrate');
  const wait = (ms) => new Promise((res) => setTimeout(res, store.settings.reducedMotion ? Math.min(ms, 300) : ms));
  const line = (t, cls = 'fin-line') => { const el = h('div', { class: cls }, t); fin.append(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show'))); return el; };
  await wait(400);
  const lg = h('img', { class: 'fin-logo', src: logo.darkUrl, alt: 'Business Experts MEA' }); fin.append(lg);
  requestAnimationFrame(() => requestAnimationFrame(() => lg.classList.add('show'))); await wait(1400);
  const l1 = line('THE REAL TREASURE OF BEMEA IS ITS PEOPLE.'); await wait(3200);
  const l2 = line('MERRY CHRISTMAS, BEMEA TEAM!'); await wait(2200);
  const l3 = line('From Office 903 to Office 207, every person makes the magic happen.', 'fin-line fin-sub'); await wait(1600);
  const names = h('div', { class: 'names' }); fin.append(names);
  const colors = [...ARC_COLORS, '#ffffff'];
  for (const [i, n] of ALL_EMPLOYEE_NAMES.entries()) { const s = h('span', { style: `color:${colors[i % colors.length]}` }, n); names.append(s); await wait(140); s.classList.add('show'); audio.bell?.(880 + (i % 6) * 110, 0.5, 0.06); }
  await wait(4200);
  [lg, l1, l2, l3, names].forEach((e) => e.remove());
  // submit score
  const res = r.submitted && r.lastResult ? r.lastResult : await LB.submitRun(r);
  r.submitted = true; r.lastResult = res; store.save();
  const sc = computeScore({ levelsCompleted: 10, levelsWithoutHints: r.levelsNoHint, presents: r.presents.length, hints: r.hintsUsed, seconds: r.finalSeconds, completed: true });
  const card = h('div', { class: 'final-card' },
    h('img', { class: 'brand-logo final-logo', src: logo.darkUrl, alt: 'Business Experts MEA' }),
    h('div', { style: 'font-size:12px;letter-spacing:.25em;color:#ffd36b' }, 'ACHIEVEMENT UNLOCKED'),
    h('h2', { style: 'margin:4px 0' }, 'Legendary Christmas Hero'),
    h('div', { class: 'stats', html: `
      <div>Player <b>${escapeHtml(r.name)}</b></div><div>Completion time <b>${formatTime(r.finalSeconds)}</b></div>
      <div>Total score <b>${sc.total.toLocaleString('en-US')}</b></div><div>Hints used <b>${r.hintsUsed}</b></div>
      <div>Hidden presents <b>${r.presents.length}/10</b></div><div>Final ranking <b>#${res.rank ?? '–'}${res.demo ? ' (demo)' : ''}</b></div>` }),
    res.demo ? h('div', { class: 'demo-banner' }, res.error ? `Your score could not be added to the shared leaderboard: ${res.error}. The ranking shown is from this device only.` : 'Ranking shown from the local demonstration leaderboard on this device. It is not shared.') : null,
    h('div', { class: 'actions', style: 'justify-content:center' },
      btn('📸 Screenshot', () => screenshot(sc.total)),
      btn('📋 Copy share message', () => share(sc.total)),
      btn('🏆 Leaderboard', () => leaderboard(res.id)),
      btn('↻ Replay', () => { hide('#finale'); game.fireworks = false; askName(); }, 'primary'),
      btn('⌂ Main menu', () => { hide('#finale'); game.fireworks = false; game.loadOffice('903'); showMenu(); }),
      res.demo ? null : btn('Remove my entry', async () => { if (await LB.deleteMyEntry(r, res.id)) toast('Your leaderboard entry was removed.'); }),
    ),
    h('div', { class: 'final-tag' }, `${BRAND.tagline} · Merry Christmas from BEMEA`));
  fin.append(card);
}
function btn(label, fn, cls = '') { const b = h('button', { type: 'button', class: 'btn ' + cls }, label); b.addEventListener('click', fn); return b; }
function shareText(score) { const r = store.run; return `🎄 I completed BEMEA Christmas Quest: The Oxford Tower Mystery in ${formatTime(r.finalSeconds)} with ${score.toLocaleString('en-US')} points, ${r.presents.length}/10 hidden presents and ${r.hintsUsed} hint(s). Can you beat me? 🎁`; }
async function share(score) {
  const t = shareText(score);
  try { await navigator.clipboard.writeText(t); toast('Share message copied to clipboard.'); }
  catch { openModal({ kicker: 'Share', title: 'Copy this message', build: (b) => { const ta = h('textarea', { style: 'width:100%;height:100px;background:#0a1430;color:#eaf2ff;border-radius:10px;padding:10px' }); ta.value = t; b.append(ta); setTimeout(() => ta.select(), 50); } }); }
}
function screenshot(score) {
  game.render();
  const src = game.renderer.domElement;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const s = c.width / 1600; g.fillStyle = 'rgba(5,9,20,0.78)'; g.fillRect(0, c.height - 190 * s, c.width, 190 * s);
  ARC_COLORS.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * c.width / 4, c.height - 196 * s, c.width / 4, 6 * s); });
  const lw = 230 * s, lh = lw / logo.aspect; if (logo.dark) g.drawImage(logo.dark, c.width - lw - 36 * s, c.height - 95 * s - lh / 2, lw, lh);
  g.fillStyle = '#ffd36b'; g.font = `bold ${46 * s}px Segoe UI, Arial`; g.fillText('BEMEA CHRISTMAS QUEST · The Oxford Tower Mystery', 40 * s, c.height - 120 * s);
  g.fillStyle = '#fff'; g.font = `${32 * s}px Segoe UI, Arial`;
  const r = store.run; g.fillText(`${r.name} · ${formatTime(r.finalSeconds)} · ${score.toLocaleString('en-US')} pts · 🎁 ${r.presents.length}/10 · Hints ${r.hintsUsed}`, 40 * s, c.height - 60 * s);
  const a = document.createElement('a'); a.download = 'bemea-christmas-quest.png'; a.href = c.toDataURL('image/png'); a.click();
  toast('Screenshot saved.');
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }

// ======================================================================== test API (only with ?test)
function testApi() {
  return {
    game, store, LEVELS, EMPLOYEES,
    start: (name = 'Test Player') => { audio.init(); return startGame(name); },
    continueGame: (name = store.listSaves()[0]?.name) => { if (!store.load(name)) return false; resumeGame(); return true; },
    showMenu, restartLevel, unstick,
    state: () => ({ mode: game.mode, office: game.office, level: store.run?.level, keys: store.run?.keys, flags: store.run?.flags, presents: store.run?.presents.length, hints: store.run?.hintsUsed, pos: game.player.pos.toArray().map((v) => +v.toFixed(2)), completed: store.run?.completed, inventory: store.run?.inventory.map((i) => i.id), focus: game.focus?.label || null }),
    interactables: () => game.interacts.map((i) => ({ id: i.id, label: typeof i.label === 'function' ? i.label() : i.label })),
    async interact(id) {
      const it = game.interacts.find((i) => i.id === id || i.id.startsWith(id)); if (!it) throw new Error('No interactable ' + id);
      const p = typeof it.pos === 'function' ? it.pos() : it.pos;
      game.player.teleport(new THREE.Vector3(p.x, 0, p.z + 0.01), game.player.yaw);
      if (typeof it.label === 'function' && !it.label()) throw new Error('Interactable disabled: ' + id);
      game.busy = true; try { await it.onUse(); } finally { game.busy = false; }
    },
    advance: () => { $('#dialogue').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); },
    autoSolve: async () => { if (!window.__auto) return false; await window.__auto(); return true; },
    skipCine: () => $('#cine-skip').click(),
    hint: () => { hintModal(); },
    stats: () => ({ calls: game.renderer.info.render.calls, triangles: game.renderer.info.render.triangles, geometries: game.renderer.info.memory.geometries, textures: game.renderer.info.memory.textures, quality: game.quality }),
    setQuality: (q) => game.applyQuality(q),
    teleport: (x, z, yaw = 0) => game.player.teleport(new THREE.Vector3(x, 0, z), yaw),
    mapModal, inventoryModal, pauseMenu, leaderboard, settingsModal, howToPlay, credits, closeModal,
    novaLine: (t) => game.talk([NOVA(t)]),
  };
}

boot();
