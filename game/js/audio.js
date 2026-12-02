// All sounds are synthesized locally. The first gesture unlocks the audio garden.
export class GardenAudio {
  constructor() {
    this.muted = false;
    this.context = null;
    this.master = null;
    this.ambienceClock = 0;
    this.musicClock = 0;
    this.note = 0;
  }

  start() {
    try {
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : 0.34;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') this.context.resume();
    } catch (_) { /* Browsers without audio still have a complete garden. */ }
  }

  tone(frequency, duration = 0.2, delay = 0, volume = 0.1, type = 'sine', bend = 1) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, frequency * bend), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  noise(duration, volume, frequency, delay = 0) {
    if (!this.context || this.muted) return;
    const frames = Math.ceil(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.6;
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(this.context.currentTime + delay);
  }

  play(kind) {
    if (!this.context || this.muted) return;
    if (kind === 'water' || kind === 'refill') {
      this.noise(0.6, 0.2, 1300);
      for (let i = 0; i < 5; i++) this.tone(750 + i * 125, 0.12, i * 0.065, 0.045, 'sine', 0.6);
    } else if (kind === 'harvest' || kind === 'coin' || kind === 'order' || kind === 'sell') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.27, i * 0.075, 0.11, 'triangle'));
    } else if (kind === 'nextDay' || kind === 'day' || kind === 'win') {
      [392, 523.25, 587.33, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.55, i * 0.12, 0.1, 'sine'));
    } else if (kind === 'plant' || kind === 'compost' || kind === 'dig') {
      this.noise(0.12, 0.13, 470);
      this.tone(246.94, 0.12, 0, 0.1, 'triangle');
      this.tone(392, 0.24, 0.08, 0.08, 'triangle');
    } else if (kind === 'error') {
      this.tone(196, 0.12, 0, 0.045, 'triangle', 0.85);
    } else {
      this.tone(587.33, 0.09, 0, 0.045, 'sine');
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.context.currentTime, 0.05);
    return this.muted;
  }

  tick(dt) {
    if (!this.context || this.muted || this.context.state !== 'running') return;
    this.ambienceClock += dt;
    this.musicClock += dt;
    if (this.ambienceClock > 8.4) {
      this.ambienceClock = 0;
      this.tone(1600, 0.13, 0, 0.027, 'sine', 1.5);
      this.tone(2050, 0.17, 0.15, 0.022, 'sine', 0.75);
      this.tone(1780, 0.1, 0.39, 0.018, 'sine', 1.3);
    }
    if (this.musicClock > 2.8) {
      this.musicClock = 0;
      const melody = [261.63, 329.63, 392, 329.63, 293.66, 392, 440, 392, 329.63, 261.63, 293.66, 196];
      this.tone(melody[this.note++ % melody.length], 1.5, 0, 0.024, 'sine');
    }
  }
}
