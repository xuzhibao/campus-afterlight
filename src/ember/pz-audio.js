// Zero-dependency WebAudio API procedural survival sound engine for Campus Afterlight (余烬校园).
// Inspired by procedural WebAudio sound synthesis in Der Koloss CE (MIT) & Claude Zombies (MIT).

export class PzSoundEngine {
  constructor() {
    this.enabled = true;
    this.volume = 0.7;
    this.ctx = null;
    this.masterGain = null;
    this.history = [];
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch {}
    }
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (this.masterGain) this.masterGain.gain.value = this.volume;
  }

  _record(kind, meta = {}) {
    this.history.push({ kind, time: Date.now(), ...meta });
    if (this.history.length > 64) this.history.shift();
  }

  playStep(crouching = false) {
    this._record('step', { crouching });
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'step' };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(crouching ? 68 : 95, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.06);
      gain.gain.setValueAtTime(crouching ? 0.04 : 0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {}
    return { ok: true, synthesized: true, kind: 'step' };
  }

  playSwing(hit = false) {
    this._record('swing', { hit });
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'swing', hit };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = hit ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(hit ? 190 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(hit ? 42 : 75, now + 0.16);
      gain.gain.setValueAtTime(hit ? 0.24 : 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {}
    return { ok: true, synthesized: true, kind: 'swing', hit };
  }

  playGunshot(suppressed = false) {
    this._record('gunshot', { suppressed });
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'gunshot', suppressed };
    try {
      const now = ctx.currentTime;
      const dur = suppressed ? 0.09 : 0.24;
      const bufSize = Math.max(256, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (suppressed ? 0.025 : 0.07)));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = suppressed ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(suppressed ? 1400 : 920, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(suppressed ? 0.15 : 0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      noise.connect(filter).connect(gain).connect(this.masterGain || ctx.destination);
      noise.start(now);
    } catch {}
    return { ok: true, synthesized: true, kind: 'gunshot', suppressed };
  }

  playZombieGroan() {
    this._record('zombie_groan');
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'zombie_groan' };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(88, now);
      osc.frequency.linearRampToValueAtTime(64, now + 0.35);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(filter).connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {}
    return { ok: true, synthesized: true, kind: 'zombie_groan' };
  }

  playSiren() {
    this._record('siren');
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'siren' };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.linearRampToValueAtTime(920, now + 0.25);
      osc.frequency.linearRampToValueAtTime(580, now + 0.5);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.54);
    } catch {}
    return { ok: true, synthesized: true, kind: 'siren' };
  }

  playLoot() {
    this._record('loot');
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'loot' };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
      gain.gain.setValueAtTime(0.10, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
    return { ok: true, synthesized: true, kind: 'loot' };
  }

  playTvTune() {
    this._record('tv_tune');
    const ctx = this._ensureCtx();
    if (!ctx) return { ok: true, synthesized: false, kind: 'tv_tune' };
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1046, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {}
    return { ok: true, synthesized: true, kind: 'tv_tune' };
  }
}

export const pzAudio = new PzSoundEngine();
