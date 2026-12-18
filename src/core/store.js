// Minimal observable game store with localStorage persistence (no external state library needed).
// One saved game per display name, so several colleagues can share a computer. Each save is
// protected by the player's 4-digit PIN (only a hash of it is stored).
const SAVES_KEY = 'bemea-xmas-quest-saves-v2';
export const nameKey = (n) => String(n || '').trim().toLowerCase();

export async function hashPin(name, pin) {
  const txt = `bemea-xmas|${nameKey(name)}|${pin}`;
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 2166136261; for (const ch of txt) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return 'f' + (h >>> 0).toString(16);
  }
}
const SETTINGS_KEY = 'bemea-xmas-quest-settings-v1';

export const DEFAULT_SETTINGS = {
  sensitivity: 1.0,
  invertY: false,
  master: 0.8,
  music: 0.5,
  sfx: 0.8,
  muted: false,
  graphics: 'auto', // auto | low | medium | high
  reducedMotion: false,
  beacon: true, // objective beacon for players new to 3D games
  textSize: 1.0,
};

function freshRun(name = 'Player') {
  return {
    version: 1,
    name,
    level: 1,
    flags: [],
    keys: [],
    inventory: [],
    presents: [],
    hintsUsed: 0,
    hintsByLevel: {},
    hintsRevealed: {},
    levelsNoHint: 0,
    elapsedMs: 0,
    levelStartMs: {},
    completed: false,
    finalSeconds: null,
    office: '903',
    pos: null,
    runId: null,
    runToken: null,
    submitted: false,
    startedAt: Date.now(),
  };
}

export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}

class Store {
  constructor() {
    this.run = null;
    this.settings = loadSettings();
    this.listeners = new Set();
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data); }

  readSaves() {
    try { const s = JSON.parse(localStorage.getItem(SAVES_KEY)); if (s && s.slots) return s; } catch { /* corrupted: start fresh */ }
    return { slots: {} };
  }
  hasSave() { return Object.keys(this.readSaves().slots).length > 0; }
  listSaves() {
    return Object.values(this.readSaves().slots).map((r) => ({ name: r.name, level: r.level, completed: r.completed, savedAt: r.savedAt || r.startedAt })).sort((a, b) => b.savedAt - a.savedAt);
  }
  findSave(name) { return this.readSaves().slots[nameKey(name)] || null; }
  newRun(name, pinHash = null) { this.run = freshRun(name); this.run.pinHash = pinHash; this.save(); this.emit('run'); }
  useRun(run) { this.run = { ...freshRun(run.name), ...run }; this.save(); this.emit('run'); }
  load(name) {
    const r = this.findSave(name); if (!r || r.version !== 1) return false;
    this.run = { ...freshRun(r.name), ...r }; this.emit('run'); return true;
  }
  save() {
    if (!this.run) return;
    this.run.savedAt = Date.now();
    const s = this.readSaves(); s.slots[nameKey(this.run.name)] = this.run;
    try { localStorage.setItem(SAVES_KEY, JSON.stringify(s)); } catch { /* storage full/blocked */ }
    this.emit('saved');
  }
  resetSave() {
    if (this.run) { const s = this.readSaves(); delete s.slots[nameKey(this.run.name)]; localStorage.setItem(SAVES_KEY, JSON.stringify(s)); }
    this.run = null;
  }
  saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); this.emit('settings'); }

  has(flag) { return this.run?.flags.includes(flag); }
  set(flag) {
    if (!this.run || this.has(flag)) return false;
    this.run.flags.push(flag); this.save(); this.emit('flag', flag); return true;
  }
  count(prefix) { return this.run ? this.run.flags.filter((f) => f.startsWith(prefix)).length : 0; }
  addItem(item) {
    if (!this.run.inventory.find((i) => i.id === item.id)) { this.run.inventory.push(item); this.save(); this.emit('inventory'); }
  }
  hasItem(id) { return !!this.run?.inventory.find((i) => i.id === id); }
  removeItem(id) { this.run.inventory = this.run.inventory.filter((i) => i.id !== id); this.save(); this.emit('inventory'); }
  addKey(key) {
    if (!this.run.keys.includes(key)) { this.run.keys.push(key); this.save(); this.emit('keys'); }
  }
  addPresent(id) {
    if (this.run.presents.includes(id)) return false;
    this.run.presents.push(id); this.save(); this.emit('presents'); return true;
  }
  useHint(level) {
    this.run.hintsUsed += 1;
    this.run.hintsByLevel[level] = (this.run.hintsByLevel[level] || 0) + 1;
    this.save(); this.emit('hints');
  }
  completeLevel(level) {
    if (this.has(`levelDone:${level}`)) return false;
    this.set(`levelDone:${level}`);
    if (!this.run.hintsByLevel[level]) this.run.levelsNoHint += 1;
    this.run.level = Math.min(10, level + 1);
    this.save(); this.emit('level', this.run.level); return true;
  }
  levelsCompleted() { return this.count('levelDone:'); }

  // Restarting a level clears flags/items/hint reveals belonging to that level only.
  restartLevel(level, levelFlagPrefix) {
    const r = this.run;
    r.flags = r.flags.filter((f) => !f.startsWith(levelFlagPrefix));
    r.inventory = r.inventory.filter((i) => i.level !== level);
    r.keys = r.keys.filter((k) => k !== level);
    r.pos = null;
    this.save(); this.emit('run');
  }
}

export const store = new Store();
