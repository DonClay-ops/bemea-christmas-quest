// Stage-finale mini-games: a five-letter word hunt, a one-stroke path puzzle, a group-of-four
// sorter and a mini crossword. Each opens in a modal that cannot be closed until it is solved
// (the level key depends on it), so every game has a built-in hint that always leads to a
// solution. Hints call `onHint()`, which applies the normal hint penalty for that level.
// `window.__auto` solves the open game through its real controls (used by the automated test).
import { openModal, closeModal, h } from '../ui/ui.js';
import { audio } from '../core/audio.js';
import { formatTime } from '../core/scoring.js';

const BRAND = { red: '#F24F22', green: '#80BA00', blue: '#00A4EE', yellow: '#FFB900' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Seeded random numbers, so every player gets exactly the same puzzle (fair leaderboard).
export function mulberry32(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------ shared shell
function shell({ kicker, title, lead, rules, wide, onHint, hintLabel = 'Hint' }, setup) {
  return new Promise((resolve) => {
    let done = false, timerId = 0, keyHandler = null;
    const t0 = performance.now();
    openModal({
      kicker, title, wide, closable: false,
      build: (body, api) => {
        const clock = h('span', { class: 'mg-clock', 'aria-label': 'Time on this challenge' }, '00:00');
        const hintBtn = h('button', { type: 'button', class: 'btn mg-hint', title: 'Each hint costs 100 points and this level’s no-hint bonus' }, `💡 ${hintLabel} (−100)`);
        const head = h('div', { class: 'mg-head' }, h('p', { class: 'lead', html: lead }), h('div', { class: 'mg-tools' }, clock, hintBtn));
        body.append(head);
        if (rules) body.append(h('details', { class: 'mg-rules' }, h('summary', {}, 'How to play'), h('div', { html: rules })));
        timerId = setInterval(() => { clock.textContent = formatTime((performance.now() - t0) / 1000); }, 250);
        const ctx = {
          api,
          onKey(fn) { keyHandler = (e) => { if (!done) fn(e); }; addEventListener('keydown', keyHandler, true); },
          hint(apply) { hintBtn.onclick = () => { if (done) return; if (apply() !== false) { onHint?.(); audio.play('click'); } }; },
          disableHint() { hintBtn.disabled = true; },
          async win(msg = 'Solved!') {
            if (done) return; done = true; clearInterval(timerId); window.__auto = null;
            if (keyHandler) removeEventListener('keydown', keyHandler, true);
            const secs = (performance.now() - t0) / 1000;
            api.msg(`${msg} Time: ${formatTime(secs)}`, 'ok'); audio.play('success');
            body.querySelector('.mg-stage')?.classList.add('mg-won');
            await wait(1500); closeModal(true); resolve(true);
          },
        };
        setup(body, ctx);
      },
    });
  });
}
const stage = (...kids) => h('div', { class: 'mg-stage' }, ...kids);

// ============================================================ 1. WORD HUNT (five-letter word)
export function wordGame({ kicker, title = 'Word Hunt', answer, category, rows = 6, onHint }) {
  const ANSWER = answer.toUpperCase(), N = ANSWER.length;
  const lead = `Find the hidden ${N}-letter word in ${rows} tries. <b>Clue:</b> ${category}`;
  const rules = `Type any ${N}-letter word and press Enter. <span class="mg-sw" style="background:${BRAND.green}"></span> right letter, right spot · <span class="mg-sw" style="background:${BRAND.yellow}"></span> in the word, wrong spot · <span class="mg-sw" style="background:#3b4660"></span> not in the word.`;
  return shell({ kicker, title, lead, rules, onHint, hintLabel: 'Reveal a letter' }, (body, g) => {
    const board = h('div', { class: 'mg-wboard', style: `--n:${N}` });
    const tiles = [];
    for (let r = 0; r < rows; r++) { const row = h('div', { class: 'mg-wrow' }); tiles.push([]); for (let c = 0; c < N; c++) { const t = h('div', { class: 'mg-wtile' }); tiles[r].push(t); row.append(t); } board.append(row); }
    const known = h('div', { class: 'mg-known', 'aria-live': 'polite' });
    const kb = h('div', { class: 'mg-kb' }); const keyEls = {};
    ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'].forEach((line) => {
      const row = h('div', { class: 'mg-kbrow' });
      [...line].forEach((ch) => {
        const k = ch === '⏎' ? 'ENTER' : ch === '⌫' ? 'BACK' : ch;
        const b = h('button', { type: 'button', class: 'mg-key' + (k.length > 1 ? ' wide' : ''), 'aria-label': k === 'ENTER' ? 'Enter' : k === 'BACK' ? 'Delete' : ch }, k === 'ENTER' ? 'Enter' : ch);
        b.addEventListener('click', () => press(k)); keyEls[k] = b; row.append(b);
      });
      kb.append(row);
    });
    body.append(stage(known, board, kb));
    let r = 0, cur = '', busy = false; const revealed = new Set(); const keyState = {};
    const paint = () => tiles[r]?.forEach((t, i) => { t.textContent = cur[i] || ''; t.classList.toggle('filled', !!cur[i]); });
    const showKnown = () => { known.textContent = revealed.size ? 'NOVA’s hint: ' + [...ANSWER].map((ch, i) => (revealed.has(i) ? ch : '_')).join(' ') : ''; };
    function score(guess) {
      const res = Array(N).fill('absent'), left = {};
      for (let i = 0; i < N; i++) { if (guess[i] === ANSWER[i]) res[i] = 'correct'; else left[ANSWER[i]] = (left[ANSWER[i]] || 0) + 1; }
      for (let i = 0; i < N; i++) if (res[i] !== 'correct' && left[guess[i]]) { res[i] = 'present'; left[guess[i]]--; }
      return res;
    }
    async function submit() {
      if (cur.length < N) { g.api.msg(`Not enough letters: the word has ${N}.`, 'err'); board.children[r].classList.add('shake'); setTimeout(() => board.children[r]?.classList.remove('shake'), 450); return; }
      busy = true; g.api.msg('');
      const guess = cur, res = score(guess), rank = { absent: 0, present: 1, correct: 2 };
      for (let i = 0; i < N; i++) { const t = tiles[r][i]; t.classList.add('flip', res[i]); audio.play('click'); await wait(170); }
      res.forEach((s, i) => { const k = guess[i]; if ((rank[s] ?? 0) >= (rank[keyState[k]] ?? -1)) { keyState[k] = s; keyEls[k].className = 'mg-key ' + s; } });
      if (guess === ANSWER) return g.win(`${ANSWER}! Found in ${r + 1} ${r ? 'tries' : 'try'}.`);
      r++; cur = ''; busy = false;
      if (r === rows) { busy = true; onHint?.(); g.api.msg(`Out of tries. NOVA reveals the word (counts as a hint): ${ANSWER}`, 'err'); await wait(2200); g.win(`The word was ${ANSWER}.`); }
    }
    function press(k) {
      if (busy) return;
      if (k === 'ENTER') return submit();
      if (k === 'BACK') cur = cur.slice(0, -1);
      else if (/^[A-Z]$/.test(k) && cur.length < N) cur += k;
      paint();
    }
    g.onKey((e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key === 'Enter' ? 'ENTER' : e.key === 'Backspace' ? 'BACK' : e.key.length === 1 ? e.key.toUpperCase() : '';
      if (k === 'ENTER' || k === 'BACK' || /^[A-Z]$/.test(k)) { e.preventDefault(); e.stopPropagation(); if (k === 'ENTER' && document.activeElement?.classList.contains('mg-key')) document.activeElement.blur(); press(k); }
    });
    g.hint(() => {
      const i = [...ANSWER].findIndex((_, j) => !revealed.has(j));
      if (i < 0 || revealed.size >= N - 1) { g.api.msg('NOVA has already revealed all she can.', ''); return false; }
      revealed.add(i); showKnown(); if (revealed.size >= N - 1) g.disableHint();
    });
    window.__auto = async () => { cur = ''; for (const ch of ANSWER) { press(ch); await wait(30); } press('ENTER'); };
  });
}

// ============================================================ 2. ONE-STROKE PATH
// A random path that covers every square once (grid "backbite" moves from a snake pattern).
export function makePath(size, seed) {
  const rnd = mulberry32(seed), n = size * size;
  let p = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) p.push(r * size + (r % 2 ? size - 1 - c : c));
  const nb = (i) => { const r = (i / size) | 0, c = i % size, o = []; if (r > 0) o.push(i - size); if (r < size - 1) o.push(i + size); if (c > 0) o.push(i - 1); if (c < size - 1) o.push(i + 1); return o; };
  for (let it = 0; it < n * 80; it++) {
    if (rnd() < 0.5) p.reverse();
    const cands = nb(p[n - 1]).filter((v) => v !== p[n - 2]);
    const v = cands[(rnd() * cands.length) | 0], i = p.indexOf(v);
    p = p.slice(0, i + 1).concat(p.slice(i + 1).reverse());
  }
  return p;
}

export function pathGame({ kicker, title = 'One-Stroke Route', size = 5, checkpoints = 6, seed = 1, lead, onHint }) {
  const n = size * size, sol = makePath(size, seed);
  const cps = Array.from({ length: checkpoints }, (_, j) => sol[Math.round((j * (n - 1)) / (checkpoints - 1))]);
  const cpIndex = new Map(cps.map((c, j) => [c, j]));
  const rules = `Start on <b>1</b> and draw one continuous line through <b>every square</b>, passing the numbers in order and finishing on <b>${checkpoints}</b>. Drag with the mouse, or use the arrow keys. Drag back (or press Backspace) to undo; click a square on your line to cut it there.`;
  return shell({ kicker, title, lead: lead || `Draw one line that fills every square, visiting 1 → ${checkpoints} in order.`, rules, onHint, hintLabel: 'Show next moves' }, (body, g) => {
    const cell = size <= 5 ? 62 : size === 6 ? 54 : 48;
    const grid = h('div', { class: 'mg-pgrid', tabindex: '0', 'aria-label': 'Route grid. Use arrow keys to draw.', style: `--s:${size};--cell:${cell}px` });
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('class', 'mg-psvg'); svg.setAttribute('viewBox', `0 0 ${size * cell} ${size * cell}`);
    svg.innerHTML = `<defs><linearGradient id="mgpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BRAND.red}"/><stop offset=".35" stop-color="${BRAND.yellow}"/><stop offset=".7" stop-color="${BRAND.green}"/><stop offset="1" stop-color="${BRAND.blue}"/></linearGradient></defs><polyline fill="none" stroke="url(#mgpg)" stroke-width="${cell * 0.42}" stroke-linecap="round" stroke-linejoin="round" points=""/>`;
    const line = svg.querySelector('polyline');
    const cells = [];
    for (let i = 0; i < n; i++) {
      const c = h('div', { class: 'mg-pcell', 'data-i': i });
      if (cpIndex.has(i)) c.append(h('span', { class: 'mg-pcp' }, String(cpIndex.get(i) + 1)));
      cells.push(c); grid.append(c);
    }
    grid.append(svg);
    const status = h('div', { class: 'mg-pstatus' });
    body.append(stage(grid, status));
    let path = [];
    const inPath = new Set();
    const nextCp = () => path.filter((c) => cpIndex.has(c)).length;
    const adj = (a, b) => (Math.abs(a - b) === size) || (Math.abs(a - b) === 1 && ((a / size) | 0) === ((b / size) | 0));
    function draw() {
      const ctr = (i) => `${(i % size) * cell + cell / 2},${((i / size) | 0) * cell + cell / 2}`;
      line.setAttribute('points', path.map(ctr).join(' '));
      cells.forEach((c, i) => { c.classList.toggle('on', inPath.has(i)); c.classList.toggle('head', i === path[path.length - 1]); });
      status.textContent = `${path.length} / ${n} squares · next number: ${Math.min(nextCp() + 1, checkpoints)}`;
      if (path.length === n && path[n - 1] === cps[checkpoints - 1]) g.win('Route complete!');
      else if (path[path.length - 1] === cps[checkpoints - 1] && path.length < n) g.api.msg(`You reached ${checkpoints}, but ${n - path.length} square${n - path.length > 1 ? 's are' : ' is'} still empty. Every square must be on the line.`, 'err');
      else g.api.msg('');
    }
    const truncate = (len) => { path.slice(len).forEach((c) => inPath.delete(c)); path = path.slice(0, len); };
    function step(i) {
      if (i == null || i < 0 || i >= n) return;
      if (!path.length) { if (i === cps[0]) { path.push(i); inPath.add(i); } else g.api.msg('Start on square 1.', 'err'); return draw(); }
      const last = path[path.length - 1];
      if (i === last) return;
      if (path.length > 1 && i === path[path.length - 2]) { truncate(path.length - 1); return draw(); }
      if (inPath.has(i) || !adj(last, i)) return;
      if (cpIndex.has(i) && cpIndex.get(i) !== nextCp()) { cells[i].classList.add('bad'); setTimeout(() => cells[i].classList.remove('bad'), 350); g.api.msg(`Numbers go in order: next is ${nextCp() + 1}.`, 'err'); return; }
      path.push(i); inPath.add(i); audio.play('click'); draw();
    }
    let drag = false;
    const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.mg-pcell'); return el && grid.contains(el) ? +el.dataset.i : null; };
    grid.addEventListener('pointerdown', (e) => {
      const i = cellAt(e); if (i == null) return; e.preventDefault(); grid.setPointerCapture(e.pointerId); drag = true; grid.focus();
      if (inPath.has(i)) { truncate(path.indexOf(i) + 1); draw(); } else step(i);
    });
    // Fast mouse moves can skip squares: walk towards the pointer one square at a time.
    function stepToward(t) {
      if (t == null || !path.length) return step(t);
      for (let guard = 0; guard < n; guard++) {
        const last = path[path.length - 1]; if (last === t) return;
        if (path.length > 1 && t === path[path.length - 2]) return step(t);
        const dr = ((t / size) | 0) - ((last / size) | 0), dc = (t % size) - (last % size);
        const next = Math.abs(dr) >= Math.abs(dc) ? last + Math.sign(dr) * size : last + Math.sign(dc);
        const before = path.length; step(next);
        if (path.length !== before + 1) return;
      }
    }
    grid.addEventListener('pointermove', (e) => { if (drag) stepToward(cellAt(e)); });
    const end = () => { drag = false; };
    grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
    g.onKey((e) => {
      const d = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d != null) {
        e.preventDefault(); e.stopPropagation();
        if (!path.length) { step(cps[0]); return; }
        const last = path[path.length - 1], t = last + d;
        if ((d === 1 || d === -1) && ((t / size) | 0) !== ((last / size) | 0)) return;
        step(t);
      } else if (e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); truncate(Math.max(0, path.length - 1)); draw(); }
    });
    g.hint(() => {
      let m = 0; while (m < path.length && path[m] === sol[m]) m++;
      if (m >= n) return false;
      truncate(m); for (const c of sol.slice(m, m + Math.max(4, Math.round(n / 6)))) { path.push(c); inPath.add(c); }
      draw();
    });
    draw();
    window.__auto = async () => { truncate(0); for (const c of sol) { step(c); await wait(8); } };
  });
}

// ============================================================ 3. GROUPS OF FOUR
export function groupsGame({ kicker, title = 'Four by Four', groups, seed = 7, lead, onHint }) {
  const COLORS = [BRAND.yellow, BRAND.green, BRAND.blue, BRAND.red];
  const rules = 'Sixteen tiles hide four groups of four. Select four tiles that belong together and press <b>Submit</b>. Groups are colour-coded from easiest (yellow) to trickiest (red). Watch out for tiles that seem to fit more than one group. Wrong guesses cost only time.';
  return shell({ kicker, title, lead: lead || 'Find the four groups of four.', rules, wide: true, onHint, hintLabel: 'Solve a group' }, (body, g) => {
    const rnd = mulberry32(seed);
    let left = groups.flatMap((gr) => gr.items);
    const shuffle = () => { for (let i = left.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [left[i], left[j]] = [left[j], left[i]]; } };
    shuffle();
    const solvedEl = h('div', { class: 'mg-gsolved' }), tilesEl = h('div', { class: 'mg-gtiles' });
    const mistakesEl = h('span', { class: 'mg-gmiss' });
    const bShuffle = h('button', { type: 'button', class: 'btn' }, 'Shuffle'), bClear = h('button', { type: 'button', class: 'btn' }, 'Deselect all'), bSubmit = h('button', { type: 'button', class: 'btn gold' }, 'Submit');
    body.append(stage(solvedEl, tilesEl, h('div', { class: 'mg-gbar' }, mistakesEl, bShuffle, bClear, bSubmit)));
    const sel = new Set(), tried = new Set(), solved = []; let mistakes = 0;
    const btnFor = {};
    function render() {
      tilesEl.innerHTML = '';
      left.forEach((w) => {
        const b = h('button', { type: 'button', class: 'mg-gtile' + (sel.has(w) ? ' sel' : '') + (w.length > 11 ? ' long' : ''), 'aria-pressed': sel.has(w) ? 'true' : 'false' }, w);
        b.addEventListener('click', () => { if (sel.has(w)) sel.delete(w); else if (sel.size < 4) sel.add(w); audio.play('click'); render(); });
        btnFor[w] = b; tilesEl.append(b);
      });
      bSubmit.disabled = sel.size !== 4; bClear.disabled = !sel.size;
      mistakesEl.textContent = mistakes ? `Wrong guesses: ${mistakes}` : '';
    }
    function solve(gr) {
      const idx = groups.indexOf(gr);
      solved.push(gr); left = left.filter((w) => !gr.items.includes(w)); gr.items.forEach((w) => sel.delete(w));
      solvedEl.append(h('div', { class: 'mg-gband', style: `--c:${COLORS[idx]}` }, h('b', {}, gr.name), h('span', {}, gr.items.join(' · '))));
      render();
      if (solved.length === groups.length) g.win(mistakes ? `All four groups found, with ${mistakes} wrong guess${mistakes > 1 ? 'es' : ''}.` : 'All four groups, no mistakes!');
    }
    bShuffle.addEventListener('click', () => { shuffle(); render(); });
    bClear.addEventListener('click', () => { sel.clear(); render(); });
    bSubmit.addEventListener('click', () => {
      if (sel.size !== 4) return;
      const key = [...sel].sort().join('|');
      if (tried.has(key)) { g.api.msg('You already tried that combination.', 'err'); return; }
      tried.add(key);
      const hit = groups.find((gr) => !solved.includes(gr) && gr.items.every((w) => sel.has(w)));
      if (hit) { g.api.msg(''); audio.play('pickup'); return solve(hit); }
      mistakes++;
      const best = Math.max(...groups.filter((gr) => !solved.includes(gr)).map((gr) => gr.items.filter((w) => sel.has(w)).length));
      g.api.msg(best === 3 ? 'One away…' : 'Not a group. Try another combination.', 'err');
      sel.forEach((w) => btnFor[w]?.classList.add('shake')); setTimeout(() => render(), 450);
    });
    g.hint(() => { const gr = groups.find((x) => !solved.includes(x)); if (!gr) return false; sel.clear(); solve(gr); });
    render();
    window.__auto = async () => {
      for (const gr of groups) { if (solved.includes(gr)) continue; sel.clear(); render(); for (const w of gr.items) { btnFor[w].click(); await wait(20); } bSubmit.click(); await wait(40); }
    };
  });
}

// ============================================================ 4. MINI CROSSWORD
// Lays out the words automatically (deterministic) so they all cross at least one other word.
export function layoutCrossword(words) {
  const list = words.map((w) => ({ ...w, answer: w.answer.toUpperCase().replace(/[^A-Z]/g, '') })).sort((a, b) => b.answer.length - a.answer.length);
  const grid = new Map(), K = (r, c) => r + ',' + c, placed = [];
  const D = { across: [0, 1], down: [1, 0] };
  function fits(word, r, c, dir) {
    const [dr, dc] = D[dir], L = word.length; let cross = 0;
    if (grid.get(K(r - dr, c - dc)) || grid.get(K(r + dr * L, c + dc * L))) return -1;
    for (let i = 0; i < L; i++) {
      const rr = r + dr * i, cc = c + dc * i, cl = grid.get(K(rr, cc));
      if (cl) { if (cl.ch !== word[i] || cl[dir]) return -1; cross++; }
      else if (grid.get(K(rr + dc, cc + dr)) || grid.get(K(rr - dc, cc - dr))) return -1;
    }
    return cross;
  }
  function put(w, r, c, dir) {
    const [dr, dc] = D[dir];
    for (let i = 0; i < w.answer.length; i++) { const k = K(r + dr * i, c + dc * i); const cl = grid.get(k) || { ch: w.answer[i] }; cl[dir] = true; grid.set(k, cl); }
    placed.push({ ...w, r, c, dir });
  }
  const bbox = () => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const k of grid.keys()) { const [r, cc] = k.split(',').map(Number); a = Math.min(a, r); b = Math.max(b, r); c = Math.min(c, cc); d = Math.max(d, cc); } return { a, b, c, d }; };
  put(list[0], 0, 0, 'across');
  let pending = list.slice(1);
  for (let pass = 0; pass < 4 && pending.length; pass++) {
    const still = [];
    for (const w of pending) {
      let best = null;
      for (const [k, cl] of grid) {
        if (cl.across && cl.down) continue;
        const [gr, gc] = k.split(',').map(Number), dir = cl.across ? 'down' : 'across';
        for (let i = 0; i < w.answer.length; i++) {
          if (w.answer[i] !== cl.ch) continue;
          const r = dir === 'down' ? gr - i : gr, c = dir === 'across' ? gc - i : gc;
          const x = fits(w.answer, r, c, dir); if (x <= 0) continue;
          const bb = bbox(), [dr, dc] = D[dir];
          const h2 = Math.max(bb.b, r + dr * (w.answer.length - 1)) - Math.min(bb.a, r), w2 = Math.max(bb.d, c + dc * (w.answer.length - 1)) - Math.min(bb.c, c);
          const s = x * 40 - Math.max(h2, w2) * 6 - (h2 + w2);
          if (!best || s > best.s) best = { s, r, c, dir };
        }
      }
      if (best) put(w, best.r, best.c, best.dir); else still.push(w);
    }
    pending = still;
  }
  const bb = bbox();
  const out = placed.map((p) => ({ ...p, r: p.r - bb.a, c: p.c - bb.c }));
  const starts = [...new Set(out.map((p) => p.r * 1000 + p.c))].sort((x, y) => x - y);
  out.forEach((p) => { p.num = starts.indexOf(p.r * 1000 + p.c) + 1; });
  return { words: out, rows: bb.b - bb.a + 1, cols: bb.d - bb.c + 1, unplaced: pending.map((w) => w.answer) };
}

export function crosswordGame({ kicker, title = 'Mini Crossword', words, lead, onHint }) {
  const L = layoutCrossword(words);
  if (L.unplaced.length) console.warn('Crossword words not placed:', L.unplaced);
  const rules = 'Click a square (click again to switch Across/Down) or a clue, then type. Arrow keys move, Tab jumps to the next clue, Backspace deletes. All the answers are in the <b>word bank</b>: match each one to its clue. A word turns green when it is right. <b>Check</b> marks wrong letters, free of charge. Stuck? <b>Reveal this word</b> fills in the word you have selected.';
  return shell({ kicker, title, lead: lead || 'Fill the grid using the word bank. Every answer is listed below: just match them to the clues.', rules, wide: true, onHint, hintLabel: 'Reveal this word' }, (body, g) => {
    const cell = Math.min(40, Math.floor(520 / Math.max(L.rows, L.cols)));
    const gridEl = h('div', { class: 'mg-xgrid', style: `--r:${L.rows};--c:${L.cols};--cell:${cell}px` });
    const map = new Map(), K = (r, c) => r * 1000 + c;
    L.words.forEach((w, wi) => {
      for (let i = 0; i < w.answer.length; i++) {
        const r = w.r + (w.dir === 'down' ? i : 0), c = w.c + (w.dir === 'across' ? i : 0);
        const cl = map.get(K(r, c)) || { r, c, ch: w.answer[i], val: '' }; cl[w.dir] = wi; map.set(K(r, c), cl);
      }
    });
    for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
      const cl = map.get(K(r, c));
      if (!cl) { gridEl.append(h('div', { class: 'mg-xblank' })); continue; }
      const num = L.words.find((w) => w.r === r && w.c === c)?.num;
      cl.el = h('div', { class: 'mg-xcell' }, num ? h('i', {}, String(num)) : null, h('b', {}));
      cl.el.addEventListener('click', () => select(cl, true));
      gridEl.append(cl.el);
    }
    const clueBar = h('div', { class: 'mg-xbar' });
    const clueLists = h('div', { class: 'mg-xclues' });
    const clueEls = [];
    ['across', 'down'].forEach((dir) => {
      const col = h('div', {}, h('h4', {}, dir === 'across' ? 'Across' : 'Down'));
      L.words.map((w, wi) => ({ w, wi })).filter((x) => x.w.dir === dir).sort((a, b) => a.w.num - b.w.num).forEach(({ w, wi }) => {
        const li = h('button', { type: 'button', class: 'mg-xclue' }, h('b', {}, String(w.num)), ` ${w.clue} (${w.answer.length})`);
        li.addEventListener('click', () => { const first = map.get(K(w.r, w.c)); dir0 = w.dir; select(firstEmpty(wi) || first, false); });
        clueEls[wi] = li; col.append(li);
      });
      clueLists.append(col);
    });
    const bCheck = h('button', { type: 'button', class: 'btn' }, 'Check');
    const bank = h('div', { class: 'mg-xbank', 'aria-label': 'Word bank' }, h('span', { class: 'mg-xbank-t' }, 'Word bank'));
    const bankEls = L.words.map((w, wi) => ({ w, wi })).sort((a, b) => a.w.answer.localeCompare(b.w.answer)).map(({ w, wi }) => { const e = h('span', { class: 'mg-xword' }, w.answer); bank.append(e); return { e, wi }; });
    body.append(stage(clueBar, bank, h('div', { class: 'mg-xwrap' }, h('div', {}, gridEl, h('div', { class: 'mg-xbtns' }, bCheck)), clueLists)));
    let act = null, dir0 = L.words[0].dir;
    const cellsOf = (wi) => { const w = L.words[wi]; return [...w.answer].map((_, i) => map.get(K(w.r + (w.dir === 'down' ? i : 0), w.c + (w.dir === 'across' ? i : 0)))); };
    const firstEmpty = (wi) => cellsOf(wi).find((c) => !c.val);
    function select(cl, fromClick) {
      if (fromClick && act === cl && cl.across != null && cl.down != null) dir0 = dir0 === 'across' ? 'down' : 'across';
      if (cl[dir0] == null) dir0 = dir0 === 'across' ? 'down' : 'across';
      act = cl; paint();
    }
    function paint() {
      const wi = act ? act[dir0] : -1, ws = wi >= 0 ? new Set(cellsOf(wi)) : new Set();
      map.forEach((cl) => { cl.el.classList.toggle('inword', ws.has(cl)); cl.el.classList.toggle('act', cl === act); cl.el.querySelector('b').textContent = cl.val; });
      clueEls.forEach((e, i) => e?.classList.toggle('on', i === wi));
      const solvedW = L.words.map((_, i) => cellsOf(i).every((c) => c.val === c.ch));
      solvedW.forEach((ok, i) => { clueEls[i]?.classList.toggle('done', ok); cellsOf(i).forEach((c) => { if (ok) c.el.classList.add('good'); }); });
      map.forEach((cl) => { if (![cl.across, cl.down].some((x) => x != null && solvedW[x])) cl.el.classList.remove('good'); });
      bankEls.forEach(({ e, wi: i }) => e.classList.toggle('used', solvedW[i]));
      if (wi >= 0) { const w = L.words[wi]; clueBar.innerHTML = ''; clueBar.append(h('b', {}, `${w.num} ${w.dir === 'across' ? 'Across' : 'Down'}`), ` ${w.clue}`); }
    }
    function move(cl, d, dir = dir0) {
      const [dr, dc] = dir === 'across' ? [0, d] : [d, 0];
      return map.get(K(cl.r + dr, cl.c + dc));
    }
    function check(final) {
      const all = [...map.values()];
      if (all.every((c) => c.val === c.ch)) { g.win('Crossword complete!'); return; }
      if (final && all.every((c) => c.val)) g.api.msg('Every square is filled, but something is not right. Press Check to see which letters.', 'err');
    }
    function type(ch) {
      if (!act || act.locked) { if (act) { const n = move(act, 1); if (n) { act = n; paint(); } } return; }
      act.val = ch; act.el.classList.remove('bad');
      const n = move(act, 1); if (n) act = n;
      paint(); check(true);
    }
    g.onKey((e) => {
      if (!act || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); e.stopPropagation(); type(k.toUpperCase()); return; }
      if (k === 'Backspace') {
        e.preventDefault(); e.stopPropagation();
        if (act.val && !act.locked) act.val = ''; else { const p = move(act, -1); if (p) { act = p; if (!p.locked) p.val = ''; } }
        paint(); return;
      }
      const arrows = { ArrowRight: ['across', 1], ArrowLeft: ['across', -1], ArrowDown: ['down', 1], ArrowUp: ['down', -1] }[k];
      if (arrows) {
        e.preventDefault(); e.stopPropagation();
        if (dir0 !== arrows[0] && act[arrows[0]] != null) { dir0 = arrows[0]; paint(); return; }
        let n = move(act, arrows[1], arrows[0]); if (n) { act = n; if (act[dir0] == null) dir0 = arrows[0]; paint(); }
        return;
      }
      if (k === 'Tab') {
        e.preventDefault(); e.stopPropagation();
        const order = L.words.map((w, i) => i).sort((a, b) => (L.words[a].dir === L.words[b].dir ? L.words[a].num - L.words[b].num : L.words[a].dir === 'across' ? -1 : 1));
        const next = order[(order.indexOf(act[dir0]) + (e.shiftKey ? order.length - 1 : 1)) % order.length];
        dir0 = L.words[next].dir; act = firstEmpty(next) || cellsOf(next)[0]; paint();
      }
    });
    bCheck.addEventListener('click', () => {
      let wrong = 0; map.forEach((c) => { if (c.val && c.val !== c.ch) { c.el.classList.add('bad'); wrong++; } });
      g.api.msg(wrong ? `${wrong} letter${wrong > 1 ? 's are' : ' is'} wrong (marked in red).` : 'Everything you have typed so far is correct.', wrong ? 'err' : 'ok');
      setTimeout(() => map.forEach((c) => c.el.classList.remove('bad')), 1600);
    });
    g.hint(() => {
      let wi = act ? act[dir0] : -1;
      if (wi < 0 || cellsOf(wi).every((c) => c.val === c.ch)) wi = L.words.findIndex((_, i) => cellsOf(i).some((c) => c.val !== c.ch));
      if (wi < 0) return false;
      cellsOf(wi).forEach((c) => { c.val = c.ch; c.locked = true; c.el.classList.add('rev'); });
      dir0 = L.words[wi].dir; act = cellsOf(wi)[0]; paint(); check(true);
    });
    select(map.get(K(L.words[0].r, L.words[0].c)), false);
    window.__auto = async () => { map.forEach((c) => { c.val = c.ch; }); paint(); check(true); };
  });
}
