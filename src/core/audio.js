// All audio is synthesised at runtime with the Web Audio API (original, no licensed samples).
// The AudioContext is only created after a user gesture to respect autoplay policies.
import { store } from './store.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

class AudioEngine {
  constructor() { this.ctx = null; this.musicOn = false; this.mood = 'calm'; this._step = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.music = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.music.connect(this.master); this.sfx.connect(this.master);
    // gentle reverb-ish feedback delay for sparkle
    const delay = this.ctx.createDelay(); delay.delayTime.value = 0.28;
    const fb = this.ctx.createGain(); fb.gain.value = 0.28;
    const wet = this.ctx.createGain(); wet.gain.value = 0.25;
    this.music.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = store.settings;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05);
    this.music.gain.setTargetAtTime(s.music * 0.35, t, 0.05);
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
  }

  tone(freq, dur = 0.3, { type = 'sine', vol = 0.3, attack = 0.005, dest, when = 0, slide = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  bell(freq, dur = 1.2, vol = 0.18, dest, when = 0) {
    this.tone(freq, dur, { vol, dest, when });
    this.tone(freq * 2.01, dur * 0.6, { vol: vol * 0.35, dest, when });
    this.tone(freq * 3.0, dur * 0.3, { vol: vol * 0.15, dest, when });
  }
  noise(dur = 0.1, { vol = 0.2, freq = 800, q = 1, type = 'bandpass', when = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // ---- SFX library ----
  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'step': this.noise(0.08, { vol: 0.12, freq: 300 + Math.random() * 120, q: 0.8, type: 'lowpass' }); break;
      case 'stepHard': this.noise(0.045, { vol: 0.1, freq: 1500 + Math.random() * 500, q: 1.2 }); this.noise(0.09, { vol: 0.1, freq: 240, type: 'lowpass' }); break;
      case 'click': this.tone(1200, 0.05, { type: 'square', vol: 0.05 }); break;
      case 'type': this.tone(1800 + Math.random() * 400, 0.02, { type: 'square', vol: 0.02 }); break;
      case 'talk': this.tone(520 + Math.random() * 80, 0.08, { type: 'triangle', vol: 0.05 }); break;
      case 'pickup': [72, 76, 79].forEach((n, i) => this.bell(NOTE(n), 0.5, 0.15, null, i * 0.07)); break;
      case 'present': [79, 83, 86, 91].forEach((n, i) => this.bell(NOTE(n), 0.6, 0.14, null, i * 0.06)); break;
      case 'error': this.tone(180, 0.25, { type: 'sawtooth', vol: 0.06, slide: 0.7 }); break;
      case 'success': [60, 64, 67, 72, 76].forEach((n, i) => this.bell(NOTE(n), 0.9, 0.16, null, i * 0.09)); break;
      case 'key': [72, 79, 84, 88, 91, 96].forEach((n, i) => this.bell(NOTE(n), 1.4, 0.14, null, i * 0.08)); break;
      case 'door': this.noise(0.6, { vol: 0.12, freq: 500, q: 0.5, type: 'lowpass' }); this.tone(90, 0.5, { vol: 0.05 }); break;
      case 'magic': for (let i = 0; i < 8; i++) this.bell(NOTE(84 + Math.floor(Math.random() * 12)), 0.7, 0.07, null, i * 0.05); break;
      case 'elevatorDing': this.bell(NOTE(81), 1.5, 0.2); this.bell(NOTE(77), 1.8, 0.2, null, 0.35); break;
      case 'elevatorHum': this.tone(70, 4.5, { type: 'sawtooth', vol: 0.03, attack: 0.6 }); this.noise(4.5, { vol: 0.05, freq: 200, type: 'lowpass' }); break;
      case 'vault': this.tone(60, 1.2, { type: 'square', vol: 0.06, slide: 2 }); this.noise(1.0, { vol: 0.1, freq: 400 }); break;
      case 'whoosh': this.noise(0.9, { vol: 0.15, freq: 1200, q: 0.4 }); break;
      case 'chest': this.tone(50, 3, { type: 'sawtooth', vol: 0.05, attack: 0.5, slide: 1.5 }); this.noise(2.5, { vol: 0.08, freq: 300, type: 'lowpass' }); break;
      case 'firework': this.noise(0.5, { vol: 0.2, freq: 2000, q: 0.3, type: 'highpass' }); this.tone(100, 0.4, { vol: 0.1, slide: 0.3 }); break;
      default: break;
    }
  }

  // ---- Original procedural festive music (bell arpeggios over a I-vi-IV-V progression) ----
  startMusic(mood = 'calm') {
    if (!this.ctx) return;
    this.mood = mood;
    if (this.musicOn) return;
    this.musicOn = true;
    this._next = this.ctx.currentTime + 0.1;
    this._timer = setInterval(() => this._schedule(), 100);
  }
  setMood(m) { this.mood = m; }
  stopMusic() { this.musicOn = false; clearInterval(this._timer); }
  _schedule() {
    if (!this.musicOn || !this.ctx) return;
    const tempo = this.mood === 'celebrate' ? 0.18 : this.mood === 'magic' ? 0.24 : 0.3;
    const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [57, 60, 64], [62, 65, 69], [55, 59, 62]];
    const melody = [76, 79, 81, 79, 76, 74, 72, 74, 76, 76, 74, 72, 74, 79, 77, 76];
    while (this._next < this.ctx.currentTime + 0.4) {
      const s = this._step;
      const bar = Math.floor(s / 8) % chords.length;
      const ch = chords[bar];
      const w = this._next - this.ctx.currentTime;
      if (s % 8 === 0) this.tone(NOTE(ch[0] - 12), tempo * 7, { type: 'triangle', vol: 0.12, dest: this.music, when: w, attack: 0.05 });
      this.bell(NOTE(ch[s % 3] + 12), tempo * 3, 0.05, this.music, w);
      if (this.mood !== 'calm' && s % 2 === 0) {
        this.bell(NOTE(melody[(s / 2) % melody.length]), tempo * 3, 0.07, this.music, w);
      }
      if (this.mood === 'celebrate' && s % 4 === 2) this.noise(0.05, { vol: 0.04, freq: 6000, type: 'highpass', when: w });
      this._step++;
      this._next += tempo;
    }
  }
}

export const audio = new AudioEngine();
