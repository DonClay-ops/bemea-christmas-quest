// Big-screen party leaderboard. Open the game with ?board on a TV or projector at the
// Christmas party: it shows a podium plus places 4-10, refreshes on its own, rotates through
// the four award categories and makes new finishers glow when they appear.
import { h } from './ui.js';
import { formatTime } from '../core/scoring.js';
import * as LB from '../leaderboard/leaderboard.js';
import { logo, BRAND } from '../brand/brand.js';

const ROTATE_MS = 20000;

export function partyBoard() {
  document.title = 'BEMEA Christmas Quest · Live Leaderboard';
  const root = h('div', { id: 'party-board' }); document.body.append(root);
  const snow = h('canvas', { class: 'snow', 'aria-hidden': 'true' }); root.append(snow); letItSnow(snow);
  const head = h('div', { class: 'pb-head' },
    h('img', { src: logo.darkUrl, alt: 'Business Experts MEA' }),
    h('div', {}, h('h1', {}, 'Christmas Quest Leaderboard'), h('div', { class: 'pb-sub', id: 'pb-cat' }, '')));
  const banner = h('div');
  const body = h('div', { class: 'pb-body' });
  const foot = h('div', { class: 'pb-foot' }, h('span', { id: 'pb-upd' }, ''), h('span', {}, `${BRAND.tagline} · Merry Christmas, BEMEA!`));
  root.append(head, h('div', { class: 'pb-arcs' }), banner, body, foot);

  const seen = new Set(); let first = true; let ci = 0;
  async function draw() {
    const cat = LB.CATEGORIES[ci % LB.CATEGORIES.length];
    const { rows, demo } = await LB.fetchBoard(cat.id);
    banner.innerHTML = demo ? '<div class="demo-banner"><b>DEMONSTRATION MODE.</b> No shared leaderboard is configured for this build, so only this browser’s scores are shown.</div>' : '';
    root.querySelector('#pb-cat').textContent = `${cat.name} · ${cat.desc}`;
    const fresh = (r) => !first && !seen.has(r.id);
    const stat = (r) => (cat.id === 'fastest' ? formatTime(r.seconds) : cat.id === 'puzzle' ? `${r.hints} hint${r.hints === 1 ? '' : 's'}` : cat.id === 'treasure' ? `🎁 ${r.presents}/10` : `${r.score.toLocaleString('en-US')} pts`);
    const pod = (r, n) => h('div', { class: `pod p${n}${r ? '' : ' empty'}${r && fresh(r) ? ' fresh' : ''}` },
      h('div', { class: 'nm' }, r ? r.name : '—'), h('div', { class: 'sc' }, r ? stat(r) : ''), h('div', { class: 'blk' }, String(n)));
    const podium = h('div', { class: 'podium' }, pod(rows[1], 2), pod(rows[0], 1), pod(rows[2], 3));
    const list = h('ol', {}, ...rows.slice(3, 10).map((r) => h('li', { class: fresh(r) ? 'fresh' : '' },
      h('span', {}, r.name), h('span', { class: 't' }, `${formatTime(r.seconds)} · ${r.hints}h · 🎁${r.presents}`), h('span', { class: 's' }, stat(r)))));
    if (rows.length <= 3) list.append(h('li', { style: 'opacity:.6' }, h('span', {}, rows.length ? 'Who will be next?' : 'No finishers yet. Be the first!'), h('span'), h('span')));
    body.replaceChildren(podium, list);
    rows.forEach((r) => seen.add(r.id)); first = false;
    root.querySelector('#pb-upd').textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · refreshes every ${ROTATE_MS / 1000} s`;
  }
  const tick = async () => { try { await draw(); } catch (e) { console.warn(e); } ci++; setTimeout(tick, ROTATE_MS); };
  tick();
}

function letItSnow(c) {
  const g = c.getContext('2d'); const flakes = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2, s: 0.02 + Math.random() * 0.05 }));
  const fit = () => { c.width = innerWidth; c.height = innerHeight; }; fit(); addEventListener('resize', fit);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.75)';
    for (const f of flakes) {
      if (!reduce) { f.y += f.s * dt * 3; f.x += Math.sin(now / 1500 + f.r) * 0.0004; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); } }
      g.beginPath(); g.arc(f.x * c.width, f.y * c.height, f.r, 0, 7); g.fill();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
