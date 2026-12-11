/**
 * audio.js - Tiny WebAudio SFX (no external files).
 */

export class SFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone({ freq = 440, endFreq = null, dur = 0.1, type = 'square', vol = 0.2, attack = 0.01, release = 0.05, when = 0 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.15, vol = 0.15, when = 0, highpass = 800 }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  play(name) {
    if (!this.enabled) return;
    switch (name) {
      case 'kick':
        this.tone({ freq: 180, endFreq: 70, dur: 0.09, type: 'square', vol: 0.18 });
        this.noise({ dur: 0.05, vol: 0.12, highpass: 600 });
        break;
      case 'bounce':
        this.tone({ freq: 320, endFreq: 160, dur: 0.07, type: 'sine', vol: 0.12 });
        break;
      case 'goal':
        this.tone({ freq: 523, endFreq: 1046, dur: 0.12, type: 'square', vol: 0.12, when: 0 });
        this.tone({ freq: 659, endFreq: 1318, dur: 0.12, type: 'square', vol: 0.10, when: 0.08 });
        this.tone({ freq: 784, endFreq: 1568, dur: 0.25, type: 'square', vol: 0.10, when: 0.16 });
        this.noise({ dur: 0.4, vol: 0.08, highpass: 2000, when: 0.05 });
        break;
      case 'whistle':
        this.tone({ freq: 1800, endFreq: 1600, dur: 0.18, type: 'triangle', vol: 0.08 });
        this.tone({ freq: 1800, endFreq: 1600, dur: 0.18, type: 'triangle', vol: 0.08, when: 0.22 });
        break;
      case 'coin':
        this.tone({ freq: 1200, endFreq: 1800, dur: 0.06, type: 'square', vol: 0.08 });
        this.tone({ freq: 1600, endFreq: 2200, dur: 0.1, type: 'square', vol: 0.07, when: 0.05 });
        break;
      case 'power':
        this.tone({ freq: 300, endFreq: 900, dur: 0.18, type: 'sawtooth', vol: 0.07 });
        break;
      case 'freeze':
        this.tone({ freq: 1400, endFreq: 400, dur: 0.25, type: 'triangle', vol: 0.09 });
        this.noise({ dur: 0.12, vol: 0.06, highpass: 4000 });
        break;
      case 'splat':
        this.tone({ freq: 220, endFreq: 90, dur: 0.12, type: 'sawtooth', vol: 0.1 });
        this.noise({ dur: 0.08, vol: 0.1, highpass: 400 });
        break;
      case 'spring':
        this.tone({ freq: 200, endFreq: 900, dur: 0.18, type: 'sine', vol: 0.12 });
        break;
      case 'fire':
        this.noise({ dur: 0.35, vol: 0.18, highpass: 300 });
        this.tone({ freq: 120, endFreq: 60, dur: 0.3, type: 'sawtooth', vol: 0.08 });
        break;
      case 'jump':
        this.tone({ freq: 260, endFreq: 520, dur: 0.08, type: 'sine', vol: 0.07 });
        break;
      case 'post':
        this.tone({ freq: 900, endFreq: 500, dur: 0.12, type: 'triangle', vol: 0.12 });
        break;
      case 'button':
        this.tone({ freq: 440, endFreq: 660, dur: 0.06, type: 'square', vol: 0.06 });
        break;
    }
  }
}
