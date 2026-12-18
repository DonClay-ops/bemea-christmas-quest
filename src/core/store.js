// Minimal observable game store with localStorage persistence (no external state library needed).
const SAVE_KEY = 'bemea-xmas-quest-save-v1';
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

  hasSave() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return !!(s && s.version === 1); } catch { return false; }
  }
  newRun(name) { this.run = freshRun(name); this.save(); this.emit('run'); }
  load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && s.version === 1) { this.run = { ...freshRun(s.name), ...s }; this.emit('run'); return true; }
    } catch { /* corrupted save: ignore */ }
    return false;
  }
  save() { if (this.run) try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.run)); } catch { /* storage full/blocked */ } }
  resetSave() { localStorage.removeItem(SAVE_KEY); this.run = null; }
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
