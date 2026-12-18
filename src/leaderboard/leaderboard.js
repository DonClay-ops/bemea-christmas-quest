// Leaderboard client. Uses Supabase PostgREST RPC functions (see supabase/schema.sql) when
// VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set at build time. Otherwise it falls back
// to a LOCAL DEMONSTRATION board stored in this browser only (clearly labelled, not shared).
import { computeScore, compareEntries } from '../core/scoring.js';

const SB_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';
export const backendConfigured = !!(SB_URL && KEY);
const DEMO_KEY = 'bemea-xmas-demo-leaderboard-v1';

export const CATEGORIES = [
  { id: 'champion', name: 'Christmas Champion', desc: 'Highest overall score' },
  { id: 'fastest', name: 'Fastest Explorer', desc: 'Shortest completion time' },
  { id: 'puzzle', name: 'Puzzle Master', desc: 'Fewest hints used' },
  { id: 'treasure', name: 'Treasure Hunter', desc: 'Most hidden presents' },
];

async function rpc(name, body) {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    // Legacy "anon" keys are JWTs (start with eyJ) and also go in Authorization; the newer
    // "publishable" keys (sb_publishable_...) belong only in the apikey header.
    headers: { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function startRun(displayName, pin) {
  if (!backendConfigured) return null;
  try { const r = await rpc('start_run', { p_display_name: displayName, p_pin: pin || null }); const row = Array.isArray(r) ? r[0] : r; return { runId: row.run_id, token: row.run_token }; }
  catch (e) { console.warn('Leaderboard start_run failed; continuing offline.', e); return null; }
}

export function sortFor(category, rows) {
  const r = [...rows];
  if (category === 'fastest') r.sort((a, b) => a.seconds - b.seconds || a.submittedAt - b.submittedAt);
  else if (category === 'puzzle') r.sort((a, b) => a.hints - b.hints || a.seconds - b.seconds || a.submittedAt - b.submittedAt);
  else if (category === 'treasure') r.sort((a, b) => b.presents - a.presents || a.seconds - b.seconds || a.submittedAt - b.submittedAt);
  else r.sort(compareEntries);
  return r;
}

function demoRows() {
  let rows;
  try { rows = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { rows = null; }
  if (!Array.isArray(rows)) {
    const seed = [['Demo · Elf Jingle', 1100, 1, 6], ['Demo · Rudolph R.', 1500, 0, 9], ['Demo · Snowflake', 2100, 3, 4]];
    rows = seed.map(([name, seconds, hints, presents], i) => {
      const s = computeScore({ levelsCompleted: 10, levelsWithoutHints: 10 - hints, presents, hints, seconds, completed: true });
      return { id: 'seed' + i, name, seconds, hints, presents, score: s.total, submittedAt: i, demo: true, seed: true };
    });
    localStorage.setItem(DEMO_KEY, JSON.stringify(rows));
  }
  return rows;
}

export async function submitRun(run) {
  const seconds = Math.floor(run.finalSeconds ?? run.elapsedMs / 1000);
  const payload = { levelsCompleted: 10, levelsWithoutHints: run.levelsNoHint, presents: run.presents.length, hints: run.hintsUsed, seconds, completed: true };
  let error = null;
  if (backendConfigured && run.runId) {
    try {
      const r = await rpc('submit_run', { p_run_id: run.runId, p_token: run.runToken, p_levels_no_hint: payload.levelsWithoutHints, p_presents: payload.presents, p_hints: payload.hints, p_client_seconds: seconds });
      const row = Array.isArray(r) ? r[0] : r;
      return { demo: false, score: row.score, seconds: row.seconds, rank: row.rank_position };
    } catch (e) {
      console.warn('Leaderboard submit failed, saving to local demo board.', e);
      const m = String(e?.message || e);
      error = /implausibly fast/i.test(m) ? 'the server only accepts runs of 8 minutes or longer'
        : /token|not found|already/i.test(m) ? 'this run was continued on another computer or already submitted'
        : 'the shared leaderboard could not be reached';
    }
  } else if (backendConfigured) error = 'this run was started offline';
  const score = computeScore(payload).total;
  const rows = demoRows().filter((x) => x.id !== run.startedAt + run.name);
  const entry = { id: run.startedAt + run.name, name: run.name, seconds, hints: payload.hints, presents: payload.presents, score, submittedAt: Date.now(), demo: true };
  rows.push(entry); localStorage.setItem(DEMO_KEY, JSON.stringify(rows));
  const rank = sortFor('champion', rows).findIndex((x) => x.id === entry.id) + 1;
  return { demo: true, score, seconds, rank, id: entry.id, error };
}

export async function fetchBoard(category = 'champion') {
  if (backendConfigured) {
    try {
      const rows = await rpc('get_leaderboard', { p_category: category, p_limit: 50 });
      return { demo: false, rows: rows.map((r) => ({ id: r.run_id, name: r.display_name, score: r.score, seconds: r.seconds, hints: r.hints, presents: r.presents, submittedAt: Date.parse(r.finished_at) })) };
    } catch (e) { console.warn('Leaderboard fetch failed; showing local demo board.', e); }
  }
  return { demo: true, rows: sortFor(category, demoRows()) };
}

export async function deleteMyEntry(run, demoId) {
  if (backendConfigured && run?.runId) {
    try { await rpc('delete_my_entry', { p_run_id: run.runId, p_token: run.runToken }); return true; } catch (e) { console.warn(e); return false; }
  }
  const rows = demoRows().filter((x) => x.id !== demoId); localStorage.setItem(DEMO_KEY, JSON.stringify(rows)); return true;
}
export function clearDemoBoard() { localStorage.removeItem(DEMO_KEY); }

// ------------------------------------------------------------ continue on any computer
// The game state (flags, keys, time, etc.) is saved against the run on the server. The player's
// name + PIN finds it again; the PIN is checked by the server (bcrypt) and wrong PINs are rate limited.
export async function saveProgress(run, { keepalive = false } = {}) {
  if (!backendConfigured || !run?.runId || !run.runToken || run.completed) return false;
  const { runToken, pinHash, ...state } = run;
  try {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/save_progress`, {
      method: 'POST', keepalive,
      headers: { apikey: KEY, ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_run_id: run.runId, p_token: runToken, p_state: state }),
    });
    return res.ok;
  } catch { return false; }
}

// Returns { runId, token, state } or null when the name/PIN is not recognised. Throws with a
// readable message when the server refuses (for example after too many wrong PINs).
export async function loadProgress(displayName, pin) {
  if (!backendConfigured) return null;
  let r;
  try { r = await rpc('load_progress', { p_display_name: displayName, p_pin: pin }); }
  catch (e) {
    const m = /Too many wrong PINs[^"]*/.exec(String(e.message));
    throw new Error(m ? m[0] : 'Could not reach the online save. Check your connection and try again.');
  }
  const row = Array.isArray(r) ? r[0] : r;
  return row ? { runId: row.run_id, token: row.run_token, state: row.state } : null;
}
