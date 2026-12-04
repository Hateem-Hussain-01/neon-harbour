// Web Audio API synthesiser — every sound in the game is generated, no
// audio files, no licences, no downloads.
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('neon-harbour-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture at least once. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngineHum();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('neon-harbour-muted', this.muted ? '1' : '0');
    } catch {
      /* storage unavailable — mute still applies for this session */
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  private startEngineHum(): void {
    if (!this.ctx || !this.master) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  }

  /** Continuous scooter hum; speed 0..1. */
  setEngine(speed: number, boosting: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const target = speed < 0.03 ? 0 : 0.02 + speed * 0.05 + (boosting ? 0.02 : 0);
    this.engineGain.gain.setTargetAtTime(target, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(55 + speed * 110 + (boosting ? 30 : 0), t, 0.1);
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, when = 0): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  pickup(): void {
    this.blip(660, 0.12, 'sine', 0.25);
    this.blip(990, 0.18, 'sine', 0.22, 0.09);
  }

  deliver(): void {
    // Happy little arpeggio.
    [523, 659, 784, 1047].forEach((f, i) => this.blip(f, 0.22, 'triangle', 0.22, i * 0.09));
  }

  crash(): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.18, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    noise.connect(f);
    f.connect(g);
    g.connect(this.master);
    noise.start(t);
    this.blip(90, 0.25, 'square', 0.2);
  }

  siren(): void {
    // Two-tone police whoop.
    this.blip(700, 0.16, 'square', 0.08);
    this.blip(950, 0.16, 'square', 0.08, 0.17);
  }

  busted(): void {
    [400, 350, 300, 220].forEach((f, i) => this.blip(f, 0.2, 'sawtooth', 0.16, i * 0.12));
  }

  tick(): void {
    this.blip(1200, 0.05, 'sine', 0.12);
  }

  click(): void {
    this.blip(800, 0.06, 'sine', 0.15);
  }
}
