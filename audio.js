// Procedural Web Audio API sound engine for Penalty Shootout
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.noiseBuffer = null;
    this.ambienceNode = null;
    this.ambienceGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);
      this.createNoiseBuffer();
      this.startAmbience();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  startAmbience() {
    if (!this.ctx || !this.noiseBuffer || this.ambienceNode) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();

    this.ambienceNode = src;
    this.ambienceGain = gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playKick(power = 0.7) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Punchy low thud
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140 + power * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    oscGain.gain.setValueAtTime(0.65 + power * 0.25, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);

    // Leather snap
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 900 + power * 500;
      f.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(f);
      f.connect(g);
      g.connect(this.master);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  playWhistle(double = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const blow = (start, dur) => {
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(2820, start);
      lfo.frequency.value = 34;
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
      gain.gain.setValueAtTime(0.14, start + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + dur + 0.02);
      lfo.stop(start + dur + 0.02);
    };

    blow(now, 0.22);
    if (double) {
      blow(now + 0.3, 0.34);
    }
  }

  playNetSwish() {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(2100, now);
    f.frequency.exponentialRampToValueAtTime(700, now + 0.28);
    f.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    n.start(now);
    n.stop(now + 0.34);
  }

  playPostClang() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [512, 790, 1185, 1690];
    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.45);
      g.gain.setValueAtTime(0.24 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48 - idx * 0.06);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  playSave() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 1100;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.master);
      n.start(now);
      n.stop(now + 0.08);
    }
  }

  playCrowdCheer(intensity = 1) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(650, now);
    f.frequency.linearRampToValueAtTime(1150, now + 0.35);
    f.frequency.linearRampToValueAtTime(780, now + 1.4);
    f.Q.value = 0.6;
    const g = this.ctx.createGain();
    const peak = 0.24 * Math.min(1.4, intensity);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.18);
    g.gain.setValueAtTime(peak * 0.85, now + 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    n.start(now);
    n.stop(now + 1.8);
  }

  playCrowdGroan() {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(520, now);
    f.frequency.linearRampToValueAtTime(280, now + 0.9);
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    n.connect(f);
    f.connect(g);
    g.connect(this.master);
    n.start(now);
    n.stop(now + 1.05);
  }

  playVictory() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      g.gain.setValueAtTime(0.001, now + i * 0.12);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.12 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.55);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.6);
    });
    this.playCrowdCheer(1.35);
  }
}

window.soundEngine = new SoundEngine();
