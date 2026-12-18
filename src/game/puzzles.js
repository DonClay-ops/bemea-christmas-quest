// Puzzle library. Every puzzle opens in a keyboard-accessible modal and resolves `true` when
// solved, `false` if the player closes it (progress inside the puzzle is retried freely).
// `window.__auto` is set to a function that solves the open puzzle by clicking the real
// controls; the automated end-to-end test uses it, players never see it.
import { openModal, closeModal, h, $$ } from '../ui/ui.js';
import { audio } from '../core/audio.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function run(opts, setup) {
  return new Promise((resolve) => {
    let done = false;
    openModal({
      ...opts,
      onClose: () => { if (!done) { window.__auto = null; resolve(false); } },
      build: (body, api) => {
        const win = async (msg = 'Solved!') => {
          if (done) return; done = true; api.msg(msg, 'ok'); audio.play('success'); window.__auto = null;
          await wait(900); closeModal(true); resolve(true);
        };
        setup(body, api, win);
      },
    });
  });
}
const click = async (el) => { el.click(); await wait(40); };

// ------------------------------------------------------------ generic: dropdown form
export function formPuzzle({ kicker, title, lead, fields, submitLabel = 'Submit', extra }) {
  return run({ kicker, title }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const sels = fields.map((f) => {
      const s = h('select', { 'aria-label': f.label }, h('option', { value: '' }, '— choose —'), ...f.options.map((o) => h('option', { value: o }, o)));
      body.append(h('label', { class: 'field' }, h('span', {}, f.label), s));
      return s;
    });
    const btn = h('button', { type: 'button', class: 'btn gold' }, submitLabel);
    body.append(h('div', { class: 'actions' }, btn));
    btn.addEventListener('click', () => {
      const wrong = fields.filter((f, i) => sels[i].value !== f.answer);
      if (wrong.length) api.msg(`${wrong.length} field${wrong.length > 1 ? 's are' : ' is'} not right yet. Check your clues and try again.`, 'err');
      else win(extra || 'Solved!');
    });
    window.__auto = async () => { fields.forEach((f, i) => (sels[i].value = f.answer)); await click(btn); };
  });
}

// ------------------------------------------------------------ generic: press in the correct order
export function sequencePuzzle({ kicker, title, lead, items, order, cols = 3 }) {
  return run({ kicker, title }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const prog = h('div', { class: 'row', style: 'min-height:34px;margin-bottom:10px' });
    const grid = h('div', { class: `grid cols-${cols}` });
    body.append(prog, grid);
    let pos = 0;
    const btns = items.map((it) => {
      const b = h('button', { type: 'button', class: 'pick', style: it.color ? `border-left:6px solid ${it.color}` : '' }, it.icon ? h('span', { class: 'big' }, it.icon) : null, it.label, it.sub ? h('small', {}, it.sub) : null);
      b.addEventListener('click', () => {
        if (b.classList.contains('good')) return;
        if (it.id === order[pos]) { b.classList.add('good'); audio.play('click'); prog.append(h('span', { class: 'tag' }, `${pos + 1}. ${it.label}`)); pos++; if (pos === order.length) win(); }
        else { api.msg('Not in that order. The sequence has been reset.', 'err'); pos = 0; prog.innerHTML = ''; btns.forEach((x) => x.classList.remove('good')); b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 500); }
      });
      grid.append(b); return b;
    });
    window.__auto = async () => { for (const id of order) await click(btns[items.findIndex((i) => i.id === id)]); };
  });
}

// ------------------------------------------------------------ generic: keypad
export function keypadPuzzle({ kicker, title, lead, code }) {
  return run({ kicker, title }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const disp = h('div', { class: 'code-display', 'aria-live': 'polite' }, '');
    body.append(disp);
    let val = '';
    const pad = h('div', { class: 'keypad' });
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'];
    const btn = {};
    keys.forEach((k) => {
      const b = h('button', { type: 'button', class: 'btn' + (k === '✓' ? ' gold' : '') , 'aria-label': k === 'C' ? 'Clear' : k === '✓' ? 'Enter' : k }, k);
      b.addEventListener('click', () => press(k)); pad.append(b); btn[k] = b;
    });
    body.append(pad);
    const press = (k) => {
      audio.play('click');
      if (k === 'C') val = '';
      else if (k === '✓') { if (val === code) { disp.style.color = '#34d399'; win('Access granted!'); } else { api.msg('Incorrect code.', 'err'); val = ''; } }
      else if (val.length < code.length) val += k;
      disp.textContent = val.replace(/./g, '•') || '';
      if (val.length) disp.textContent = val;
    };
    const onKey = (e) => { if (!document.contains(pad)) return removeEventListener('keydown', onKey); if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Enter') press('✓'); else if (e.key === 'Backspace') { val = val.slice(0, -1); disp.textContent = val; } };
    addEventListener('keydown', onKey);
    window.__auto = async () => { for (const c of code) await click(btn[c]); await click(btn['✓']); };
  });
}

// ------------------------------------------------------------ generic: match pairs
export function matchPuzzle({ kicker, title, lead, pairs, leftTitle = 'Item', rightTitle = 'Match' }) {
  return run({ kicker, title, wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const right = [...pairs].map((p, i) => ({ ...p, i })).sort((a, b) => (a.r < b.r ? -1 : 1));
    const L = h('div', { class: 'grid' }, h('b', {}, leftTitle)), R = h('div', { class: 'grid' }, h('b', {}, rightTitle));
    body.append(h('div', { class: 'grid cols-2' }, L, R));
    let selL = null; let matched = 0;
    const lb = pairs.map((p, i) => { const b = h('button', { type: 'button', class: 'pick' }, p.l, p.ls ? h('small', {}, p.ls) : null); b.addEventListener('click', () => { if (b.classList.contains('good')) return; lb.forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); selL = i; audio.play('click'); }); L.append(b); return b; });
    const rb = right.map((p) => { const b = h('button', { type: 'button', class: 'pick' }, p.r); b.addEventListener('click', () => {
      if (b.classList.contains('good')) return;
      if (selL === null) return api.msg(`Select an item from "${leftTitle}" first.`);
      if (selL === p.i) { b.classList.add('good'); lb[selL].classList.remove('sel'); lb[selL].classList.add('good'); selL = null; matched++; audio.play('pickup'); api.msg(`${matched} / ${pairs.length} matched`); if (matched === pairs.length) win(); }
      else { b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 450); api.msg('Not a match. Try another one.', 'err'); }
    }); R.append(b); return b; });
    window.__auto = async () => { for (let i = 0; i < pairs.length; i++) { await click(lb[i]); await click(rb[right.findIndex((r) => r.i === i)]); } };
  });
}

// ------------------------------------------------------------ generic: choose the correct set
export function selectPuzzle({ kicker, title, lead, options, correct, submitLabel = 'Validate', invoice = false, cols = 2 }) {
  return run({ kicker, title, wide: invoice }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const wrap = h('div', { class: invoice ? 'invoice' : '' });
    const grid = h('div', { class: `grid cols-${cols}` }); wrap.append(grid); body.append(wrap);
    const sel = new Set();
    const btns = options.map((o) => { const b = h('button', { type: 'button', class: 'pick', 'aria-pressed': 'false' }, o.label ? h('small', {}, o.label) : null, o.text); b.addEventListener('click', () => { sel.has(o.id) ? sel.delete(o.id) : sel.add(o.id); b.classList.toggle('sel'); b.setAttribute('aria-pressed', String(sel.has(o.id))); audio.play('click'); }); grid.append(b); return b; });
    const go = h('button', { type: 'button', class: 'btn gold' }, submitLabel);
    body.append(h('div', { class: 'actions' }, go));
    go.addEventListener('click', () => {
      const ok = correct.length === sel.size && correct.every((c) => sel.has(c));
      if (ok) win(); else { const hits = correct.filter((c) => sel.has(c)).length; api.msg(`Not quite: ${hits} of ${correct.length} correct selection(s), ${sel.size - hits} incorrect. Adjust and validate again.`, 'err'); }
    });
    window.__auto = async () => { for (let i = 0; i < options.length; i++) if (correct.includes(options[i].id) !== sel.has(options[i].id)) await click(btns[i]); await click(go); };
  });
}

// ------------------------------------------------------------ generic: single choice
export function choicePuzzle({ kicker, title, lead, options, answer }) {
  return run({ kicker, title }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    const grid = h('div', { class: 'grid' }); body.append(grid);
    const btns = options.map((o, i) => { const b = h('button', { type: 'button', class: 'pick' }, o); b.addEventListener('click', () => { if (i === answer) { b.classList.add('good'); win(); } else { b.classList.add('bad'); api.msg('Not quite. Think about what this adventure has really been about.', 'err'); } }); grid.append(b); return b; });
    window.__auto = async () => click(btns[answer]);
  });
}

// ------------------------------------------------------------ generic: number entry
export function numberPuzzle({ kicker, title, lead, answer, html, unit = '' }) {
  return run({ kicker, title }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: lead }));
    if (html) body.append(h('div', { html }));
    const inp = h('input', { type: 'number', inputmode: 'numeric', 'aria-label': 'Your answer', style: 'max-width:200px' });
    const go = h('button', { type: 'button', class: 'btn gold' }, 'Submit');
    body.append(h('div', { class: 'row', style: 'margin-top:12px' }, inp, unit ? h('span', {}, unit) : null, go));
    const check = () => { if (Number(inp.value) === answer) win(); else api.msg('That number does not reconcile. Recheck the figures.', 'err'); };
    go.addEventListener('click', check); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
    window.__auto = async () => { inp.value = String(answer); await click(go); };
  });
}

// ------------------------------------------------------------ L3: warehouse scan & sort
export function warehousePuzzle() {
  const gifts = [
    { id: 'g1', icon: '🧸', name: 'Teddy bear', dest: 'DXB' }, { id: 'g2', icon: '🚂', name: 'Toy train', dest: 'LHR' },
    { id: 'g3', icon: '🎮', name: 'Game console', dest: 'BOM' }, { id: 'g4', icon: '🪀', name: 'Yo-yo', dest: 'NPL' },
    { id: 'g5', icon: '📚', name: 'Story books', dest: 'DXB' }, { id: 'g6', icon: '🎨', name: 'Paint set', dest: 'LHR' },
    { id: 'g7', icon: '⚽', name: 'Football', dest: 'BOM' }, { id: 'g8', icon: '🎹', name: 'Keyboard', dest: 'NPL' },
  ];
  const bins = [{ id: 'DXB', name: 'Dock 1 · Dubai' }, { id: 'LHR', name: 'Dock 2 · London' }, { id: 'BOM', name: 'Dock 3 · Mumbai' }, { id: 'NPL', name: 'Dock 4 · North Pole returns' }];
  return run({ kicker: 'Level 3 · Warehouse Management', title: "Santa's Mini Warehouse", wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'Misplaced presents are stuck in the wrong locations. <b>Scan</b> each present with Daniel’s scanner to reveal its destination label, select it, then choose the correct <b>dock</b>. When every present is staged, launch the dispatch sequence.' }));
    const left = h('div', { class: 'grid cols-2' }), binWrap = h('div', { class: 'bins' });
    body.append(h('div', { class: 'warehouse' }, h('div', {}, h('b', {}, 'Misplaced presents'), left), h('div', {}, h('b', {}, 'Dispatch docks'), binWrap)));
    let sel = null; const placed = new Set(); const scanned = new Set();
    const gb = gifts.map((g) => {
      const lab = h('small', {}, 'Label: ▒▒▒ (scan me)');
      const b = h('button', { type: 'button', class: 'pick' }, h('span', { class: 'big' }, g.icon), g.name, lab);
      b.addEventListener('click', () => {
        if (placed.has(g.id)) return;
        if (!scanned.has(g.id)) { scanned.add(g.id); lab.textContent = `Label: XMAS-${g.id.slice(1).padStart(3, '0')} → ${g.dest}`; audio.play('type'); audio.play('click'); api.msg(`Scanned ${g.name}. Now select it again and choose a dock.`); return; }
        gb.forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); sel = g;
      });
      left.append(b); return b;
    });
    const bb = bins.map((d) => { const cont = h('div', { class: 'contents' }); const b = h('button', { type: 'button', class: 'pick bin' }, h('b', {}, d.name), h('small', {}, `Code ${d.id}`), cont);
      b.addEventListener('click', () => {
        if (!sel) return api.msg('Select a scanned present first.');
        if (sel.dest === d.id) { placed.add(sel.id); cont.append(h('span', { class: 'tag' }, sel.icon)); const i = gifts.indexOf(sel); gb[i].classList.remove('sel'); gb[i].classList.add('good', 'locked'); sel = null; audio.play('pickup'); api.msg(`${placed.size} / ${gifts.length} presents staged`); dispatch.disabled = placed.size !== gifts.length; }
        else { api.msg(`Wrong dock: that label says ${sel.dest}.`, 'err'); }
      }); binWrap.append(b); return b; });
    const dispatch = h('button', { type: 'button', class: 'btn primary', disabled: true }, '🚀 Activate dispatch sequence');
    dispatch.addEventListener('click', () => win('Dispatch sequence activated!'));
    body.append(h('div', { class: 'actions' }, dispatch));
    window.__auto = async () => { for (let i = 0; i < gifts.length; i++) { await click(gb[i]); await click(gb[i]); await click(bb[bins.findIndex((b) => b.id === gifts[i].dest)]); } await click(dispatch); };
  });
}

// ------------------------------------------------------------ L4: workflow pipes (rotate tiles)
const N = 1, E = 2, S = 4, W = 8;
const rotMask = (m, r) => { for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };
export function pipesPuzzle() {
  const R = 4, C = 5;
  const path = [[1, 0], [1, 1], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [2, 4]];
  const dirTo = (a, b) => (b[0] < a[0] ? N : b[0] > a[0] ? S : b[1] > a[1] ? E : W);
  const opp = { [N]: S, [S]: N, [E]: W, [W]: E };
  const need = new Map();
  path.forEach((p, i) => { const inD = i === 0 ? W : opp[dirTo(path[i - 1], p)]; const outD = i === path.length - 1 ? E : dirTo(p, path[i + 1]); need.set(p.join(','), inD | outD); });
  const decoy = [N | S, E | W, N | E, S | W, N | E | S, E | S, W | N, N | S | W];
  const labels = { '1,0': '⚡', '2,4': '🎄' };
  const tiles = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const key = `${r},${c}`, sol = need.get(key);
    const base = sol ?? decoy[(r * 7 + c * 3) % decoy.length];
    const scramble = sol ? 1 + ((r * 3 + c * 5) % 3) : (r + c) % 4;
    tiles.push({ r, c, key, mask: rotMask(base, scramble), onPath: !!sol, sol });
  }
  return run({ kicker: 'Level 4 · Power Automate', title: "Repair Santa's Christmas Flow", wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'The flow from the <b>⚡ trigger</b> (“When Christmas Eve starts”) to the <b>🎄 action</b> (“Turn on the Christmas magic”) is broken. Click tiles to rotate them until a glowing connection runs all the way across.' }));
    const grid = h('div', { class: 'pipes', style: `grid-template-columns: repeat(${C}, 64px)` });
    body.append(grid);
    const svgFor = (m) => {
      const seg = []; if (m & N) seg.push('M32 32 L32 0'); if (m & E) seg.push('M32 32 L64 32'); if (m & S) seg.push('M32 32 L32 64'); if (m & W) seg.push('M32 32 L0 32');
      return `<svg viewBox="0 0 64 64"><path d="${seg.join(' ')}" stroke="#5b6b8a" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="32" cy="32" r="6" fill="#5b6b8a"/></svg>`;
    };
    const els = tiles.map((t) => {
      const b = h('button', { type: 'button', class: 'pipe', 'aria-label': `Tile row ${t.r + 1} column ${t.c + 1}`, html: svgFor(t.mask) });
      b.style.position = 'relative';
      b.addEventListener('click', () => { t.mask = rotMask(t.mask, 1); b.innerHTML = svgFor(t.mask); if (labels[t.key]) b.append(h('span', { style: 'position:absolute;left:4px;top:2px;font-size:14px' }, labels[t.key])); audio.play('click'); check(); });
      grid.append(b); return b;
    });
    const at = (r, c) => tiles[r * C + c];
    const check = () => {
      els.forEach((e) => e.classList.remove('lit'));
      const start = at(1, 0); if (!(start.mask & W)) return;
      const seen = new Set(); const q = [start]; let reached = false;
      while (q.length) {
        const t = q.shift(); if (seen.has(t.key)) continue; seen.add(t.key); els[t.r * C + t.c].classList.add('lit');
        if (t.r === 2 && t.c === C - 1 && t.mask & E) reached = true;
        [[N, -1, 0], [E, 0, 1], [S, 1, 0], [W, 0, -1]].forEach(([d, dr, dc]) => { const nr = t.r + dr, nc = t.c + dc; if (!(t.mask & d) || nr < 0 || nc < 0 || nr >= R || nc >= C) return; const n = at(nr, nc); if (n.mask & opp[d]) q.push(n); });
      }
      if (reached) win('Flow connected: Christmas automation is running!');
    };
    els.forEach((e, i) => { if (labels[tiles[i].key]) e.append(h('span', { style: 'position:absolute;left:4px;top:2px;font-size:14px' }, labels[tiles[i].key])); });
    check();
    window.__auto = async () => { for (let i = 0; i < tiles.length; i++) { const t = tiles[i]; if (!t.onPath) continue; let n = 0; while (t.mask !== t.sol && n++ < 4) await click(els[i]); } };
  });
}

// ------------------------------------------------------------ L5: network routing (graph)
export function networkPuzzle() {
  const nodes = { NP: [60, 60, 'North Pole Region'], A: [210, 40, 'Arctic Edge'], B: [180, 170, 'Frost Gateway'], C: [350, 120, 'Aurora Hub'], D: [470, 230, 'Desert Edge'], E: [520, 90, 'Gulf Gateway'], DXB: [640, 200, 'Dubai Office'] };
  const edges = [['NP', 'A', 10], ['NP', 'B', 25], ['A', 'C', 30], ['A', 'B', 10], ['B', 'C', 10], ['B', 'D', 35], ['C', 'E', 15], ['C', 'D', 20], ['D', 'DXB', 10], ['E', 'DXB', 25]];
  const solution = ['NP', 'A', 'B', 'C', 'D', 'DXB']; const budget = 60;
  return run({ kicker: 'Level 5 · Azure Christmas Cloud', title: 'Reconnect the Christmas Cloud', wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: `Build a network route from the <b>North Pole Region</b> to the <b>Dubai Office</b>. Click connected nodes in order. Each link shows its latency, and Mubeen says the total must be <b>${budget} ms or less</b>.` }));
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 700 280'); svg.classList.add('net');
    const lines = {};
    edges.forEach(([a, b, w]) => {
      const [x1, y1] = nodes[a], [x2, y2] = nodes[b];
      const l = document.createElementNS(NS, 'line'); Object.entries({ x1, y1, x2, y2, stroke: '#2b3d63', 'stroke-width': 5 }).forEach(([k, v]) => l.setAttribute(k, v)); svg.append(l);
      const t = document.createElementNS(NS, 'text'); t.setAttribute('x', (x1 + x2) / 2); t.setAttribute('y', (y1 + y2) / 2 - 6); t.setAttribute('fill', '#9fb1cc'); t.setAttribute('font-size', '13'); t.setAttribute('text-anchor', 'middle'); t.textContent = `${w} ms`; svg.append(t);
      lines[a + b] = lines[b + a] = { l, w };
    });
    const nodeEls = {};
    Object.entries(nodes).forEach(([id, [x, y, name]]) => {
      const g = document.createElementNS(NS, 'g'); g.classList.add('node'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', name);
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 16); c.setAttribute('fill', id === 'NP' || id === 'DXB' ? '#ffd36b' : '#1d4f8f'); c.setAttribute('stroke', '#7fd4ff'); c.setAttribute('stroke-width', 2);
      const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x); t.setAttribute('y', y + 34); t.setAttribute('fill', '#eaf2ff'); t.setAttribute('font-size', '13'); t.setAttribute('text-anchor', 'middle'); t.textContent = name;
      g.append(c, t); svg.append(g); nodeEls[id] = { g, c };
      g.addEventListener('click', () => pick(id)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } });
    });
    body.append(svg);
    const status = h('div', { class: 'row', style: 'margin-top:8px' });
    const reset = h('button', { type: 'button', class: 'btn small' }, 'Reset route');
    const undo = h('button', { type: 'button', class: 'btn small' }, 'Undo');
    body.append(h('div', { class: 'row', style: 'justify-content:space-between;margin-top:8px' }, status, h('div', { class: 'row' }, undo, reset)));
    let route = ['NP'], total = 0;
    const draw = () => {
      Object.values(lines).forEach((x) => { x.l.setAttribute('stroke', '#2b3d63'); x.l.setAttribute('stroke-width', 5); });
      for (let i = 1; i < route.length; i++) { const x = lines[route[i - 1] + route[i]]; x.l.setAttribute('stroke', total > budget ? '#ff6b81' : '#4fd8ff'); x.l.setAttribute('stroke-width', 8); }
      Object.entries(nodeEls).forEach(([id, n]) => n.c.setAttribute('stroke-width', route.includes(id) ? 5 : 2));
      status.textContent = `Route: ${route.join(' → ')} · Latency ${total} ms / ${budget} ms`;
    };
    const pick = (id) => {
      const last = route[route.length - 1];
      if (route.includes(id)) return;
      const e = lines[last + id]; if (!e) return api.msg('Those nodes are not directly connected.', 'err');
      route.push(id); total += e.w; audio.play('click'); draw();
      if (id === 'DXB') { if (total <= budget) win(`Connected at ${total} ms. The Christmas Cloud is online!`); else api.msg(`Connected, but ${total} ms is over budget. Undo or reset and find a faster route.`, 'err'); }
    };
    undo.addEventListener('click', () => { if (route.length > 1) { const b = route.pop(); total -= lines[route[route.length - 1] + b].w; draw(); } });
    reset.addEventListener('click', () => { route = ['NP']; total = 0; draw(); });
    draw();
    window.__auto = async () => { reset.click(); for (const id of solution.slice(1)) { nodeEls[id].g.dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(40); } };
  });
}

// ------------------------------------------------------------ L6: poster tile swap
function posterImage() {
  const c = document.createElement('canvas'); c.width = c.height = 600; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 600, 600); gr.addColorStop(0, '#9b0f2e'); gr.addColorStop(1, '#1b1050'); g.fillStyle = gr; g.fillRect(0, 0, 600, 600);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.12})`; g.beginPath(); g.arc((i * 137) % 600, (i * 241) % 600, 2 + (i % 4), 0, 7); g.fill(); }
  g.fillStyle = '#0f4d2e'; g.beginPath(); g.moveTo(300, 120); g.lineTo(430, 420); g.lineTo(170, 420); g.closePath(); g.fill();
  g.fillStyle = '#ffd36b'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 18 : 42; g.lineTo(300 + Math.cos(a) * r, 120 + Math.sin(a) * r); } g.fill();
  ['#ff5a7a', '#7fd4ff', '#ffd36b', '#6bffb0'].forEach((col, i) => { g.fillStyle = col; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(210 + k * 60 + i * 8, 230 + i * 50, 9, 0, 7); g.fill(); } });
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 54px Segoe UI, Arial'; g.fillText('BEMEA', 300, 500);
  g.font = 'bold 30px Segoe UI, Arial'; g.fillStyle = '#ffd36b'; g.fillText('Christmas Campaign', 300, 545);
  g.font = '20px Segoe UI, Arial'; g.fillStyle = '#fff'; g.fillText('Powered by people · Inspired by Microsoft', 300, 580);
  return c.toDataURL();
}
export function posterPuzzle() {
  return run({ kicker: 'Level 6 · Marketing', title: 'Assemble the Christmas Campaign Poster' }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'Angel’s campaign poster got shuffled during the outage. Select two tiles to swap them until the poster is complete.' }));
    const img = posterImage();
    let order = [4, 8, 2, 6, 0, 7, 5, 1, 3];
    const grid = h('div', { class: 'poster' }); body.append(grid);
    const numbers = h('button', { type: 'button', class: 'btn small' }, 'Show tile numbers');
    body.append(h('div', { class: 'actions' }, numbers));
    let showNum = false, sel = null;
    const render = () => {
      grid.innerHTML = '';
      order.forEach((tile, pos) => {
        const b = h('button', { type: 'button', 'aria-label': `Tile ${tile + 1} at position ${pos + 1}`, style: `background-image:url(${img});background-position:${(tile % 3) * 50}% ${Math.floor(tile / 3) * 50}%;color:#fff;font-weight:800;font-size:20px;text-shadow:0 0 6px #000` }, showNum ? String(tile + 1) : '');
        if (sel === pos) b.classList.add('sel');
        b.addEventListener('click', () => {
          audio.play('click');
          if (sel === null) { sel = pos; render(); return; }
          [order[sel], order[pos]] = [order[pos], order[sel]]; sel = null; render();
          if (order.every((t, i) => t === i)) win('Poster assembled!');
        });
        grid.append(b);
      });
    };
    numbers.addEventListener('click', () => { showNum = !showNum; render(); });
    render();
    window.__auto = async () => { for (let i = 0; i < 9; i++) { if (order[i] === i) continue; const j = order.indexOf(i); await click(grid.children[i]); await click(grid.children[j]); } };
  });
}

// ------------------------------------------------------------ L6: pipeline kanban
export function pipelinePuzzle(hasItem) {
  const stages = [
    { id: 'Qualify', q: 'What does Santa actually need?', opts: ['Deliver every present on time, worldwide, in one night', 'A new colour for the sleigh', 'Relocate the North Pole to the Maldives'], a: 0 },
    { id: 'Develop', q: 'Which asset proves the campaign is ready?', item: 'poster', opts: ['The assembled campaign poster', 'A blank slide titled “TBD”', 'A screenshot of the weather'], a: 0 },
    { id: 'Propose', q: 'What goes to Santa now?', item: 'proposal', opts: ['Fazil’s proposal with clear scope and deliverables', 'A one-word email: “Thoughts?”', 'Seven different price lists'], a: 0 },
    { id: 'Negotiate', q: 'Santa asks for a better deal. Best response?', opts: ['Promise unlimited free changes forever', 'A value-based offer with clear scope and a change-request process', 'Ignore the email until January'], a: 1 },
    { id: 'Closed Won', q: 'Final step before Closed Won?', item: 'signature', opts: ['Tasneem’s partnership approval signature', 'A handshake emoji', 'Hope'], a: 0 },
  ];
  return run({ kicker: 'Level 6 · Dynamics 365 Sales', title: "Move Santa's Opportunity to Closed Won", wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'Santa’s biggest deal of the year is stuck. Answer each stage gate correctly to move the opportunity forward. Some gates need an item from your inventory.' }));
    const board = h('div', { class: 'kanban' }); body.append(board);
    const cols = stages.map((s) => { const c = h('div', { class: 'col' }, h('h4', {}, s.id)); board.append(c); return c; });
    const deal = h('div', { class: 'deal' }, '🎅 Santa · Christmas Eve Delivery · AED 2.4M (fictional)');
    const q = h('div', { class: 'card', style: 'margin-top:12px' });
    body.append(q);
    let st = 0;
    const btnsByStage = [];
    const render = () => {
      cols[st].append(deal);
      const s = stages[st]; q.innerHTML = '';
      q.append(h('b', {}, `Stage gate · ${s.id}: `), s.q);
      const grid = h('div', { class: 'grid', style: 'margin-top:8px' }); q.append(grid);
      btnsByStage[st] = s.opts.map((o, i) => { const b = h('button', { type: 'button', class: 'pick' }, o); b.addEventListener('click', () => {
        if (s.item && i === s.a && !hasItem(s.item)) return api.msg(`You need the ${s.item} item first. Explore the sales office.`, 'err');
        if (i !== s.a) { b.classList.add('bad'); return api.msg('The customer is not convinced. Try another approach.', 'err'); }
        audio.play('pickup'); api.msg('');
        if (st === stages.length - 1) { deal.textContent = '🏆 CLOSED WON · Santa · Christmas Eve Delivery'; win('Closed Won! Christmas is in the pipeline.'); }
        else { st++; render(); }
      }); grid.append(b); return b; });
    };
    render();
    window.__auto = async () => { for (let k = st; k < stages.length; k++) await click(btnsByStage[k][stages[k].a]); };
  });
}

// ------------------------------------------------------------ L7: identity verification
export function identityPuzzle({ hasBadge, code, order }) {
  return run({ kicker: 'Level 7 · Microsoft Entra ID (fictional)', title: 'Christmas Vault Lift Access', wide: true }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'This lift uses a playful, fictional “three-factor” check. It is a puzzle, not a real sign-in. Complete all three factors to unlock it.' }));
    const done = { know: false, have: false, are: false };
    const status = (k) => (done[k] ? '✅' : '⬜');
    const wrap = h('div', { class: 'grid cols-3' }); body.append(wrap);
    const kc = h('div', { class: 'card' }), hc = h('div', { class: 'card' }), ac = h('div', { class: 'card' });
    wrap.append(kc, hc, ac);
    let val = '';
    const disp = h('div', { class: 'code-display', style: 'font-size:22px' });
    const keys = {};
    const pad = h('div', { class: 'keypad', style: 'grid-template-columns:repeat(3,48px)' });
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'].forEach((k) => { const b = h('button', { type: 'button', class: 'btn small' + (k === '✓' ? ' gold' : '') }, k); b.addEventListener('click', () => {
      if (done.know) return;
      if (k === 'C') val = ''; else if (k === '✓') { if (val === code) { done.know = true; audio.play('success'); } else { api.msg('Passphrase rejected. Check the symbols in the lobby.', 'err'); val = ''; } } else if (val.length < code.length) val += k;
      disp.textContent = val; paint();
    }); pad.append(b); keys[k] = b; });
    const badgeBtn = h('button', { type: 'button', class: 'btn' }, 'Tap visitor badge');
    badgeBtn.addEventListener('click', () => { if (!hasBadge()) return api.msg('You don’t have a badge. Perhaps someone at reception gave you one?', 'err'); done.have = true; audio.play('pickup'); paint(); });
    const scanBtn = h('button', { type: 'button', class: 'btn' }, 'Start festive face scan');
    const scanBar = h('div', { class: 'bar', style: 'margin-top:8px' }, h('div', { style: 'height:100%;width:0;background:#4fd8ff;transition:width 1.2s' }));
    scanBtn.addEventListener('click', () => { scanBtn.disabled = true; scanBar.firstChild.style.width = '100%'; audio.play('magic'); setTimeout(() => { done.are = true; paint(); }, 1300); });
    const paint = () => {
      kc.innerHTML = ''; kc.append(h('b', {}, `${status('know')} Something you know`), h('p', { class: 'lead', html: `Enter the symbol numbers in this order: <b style="font-size:1.4em">${order}</b>` }), disp, pad);
      hc.innerHTML = ''; hc.append(h('b', {}, `${status('have')} Something you have`), h('p', { class: 'lead' }, 'A badge issued at reception.'), badgeBtn);
      ac.innerHTML = ''; ac.append(h('b', {}, `${status('are')} Something you are`), h('p', { class: 'lead' }, 'A suspiciously festive face.'), scanBtn, scanBar);
      if (done.know && done.have && done.are) win('Identity verified. Access granted. Welcome aboard!');
    };
    paint();
    window.__auto = async () => { for (const c of code) await click(keys[c]); await click(keys['✓']); await click(badgeBtn); await click(scanBtn); await wait(1500); };
  });
}

export function floorPuzzle() {
  return run({ kicker: 'Oxford Tower Lift', title: 'Select a floor' }, (body, api, win) => {
    body.append(h('p', { class: 'lead', html: 'NOVA: “The remaining keys are on the floor of <b>Office 207</b>.”' }));
    const grid = h('div', { class: 'grid cols-4' }); body.append(grid);
    let target;
    ['G', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'].forEach((f) => { const b = h('button', { type: 'button', class: 'pick', style: 'text-align:center;font-size:20px' }, f); if (f === '2') target = b;
      b.addEventListener('click', () => { if (f === '2') win('Going down to Floor 2…'); else if (f === '9') api.msg('You are already on Floor 9.'); else api.msg(`NOVA: “Floor ${f}? Lovely views, but no Christmas keys there.”`); }); grid.append(b); });
    window.__auto = async () => click(target);
  });
}

export const puzzleTestHelpers = { rotMask };
