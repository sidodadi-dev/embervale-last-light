// Embervale — all sound is synthesized with WebAudio, no audio files.
// A short envelope around an oscillator (or filtered noise) is enough for
// chops, pickups, thuds and the low drone of a Gloaming.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  /** Browsers only allow audio after a user gesture: call from the first click or key. */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone({ frequency = 440, endFrequency = null, duration = 0.12, type = 'sine', volume = 0.5, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  noise({ duration = 0.15, volume = 0.3, lowpass = 1200, delay = 0 }) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  chop() {
    this.noise({ duration: 0.08, volume: 0.5, lowpass: 900 });
    this.tone({ frequency: 180, endFrequency: 90, duration: 0.09, type: 'triangle', volume: 0.4 });
  }

  pickup() {
    this.tone({ frequency: 660, duration: 0.09, type: 'sine', volume: 0.45 });
    this.tone({ frequency: 990, duration: 0.12, type: 'sine', volume: 0.35, delay: 0.07 });
  }

  eat() {
    this.tone({ frequency: 320, endFrequency: 520, duration: 0.12, type: 'sine', volume: 0.4 });
    this.tone({ frequency: 520, endFrequency: 760, duration: 0.12, type: 'sine', volume: 0.3, delay: 0.1 });
  }

  build() {
    this.noise({ duration: 0.12, volume: 0.4, lowpass: 700 });
    this.tone({ frequency: 220, endFrequency: 160, duration: 0.14, type: 'triangle', volume: 0.4, delay: 0.05 });
  }

  swing() {
    this.noise({ duration: 0.1, volume: 0.25, lowpass: 2400 });
  }

  hit() {
    this.tone({ frequency: 140, endFrequency: 60, duration: 0.16, type: 'sawtooth', volume: 0.4 });
    this.noise({ duration: 0.1, volume: 0.3, lowpass: 500 });
  }

  hurt() {
    this.tone({ frequency: 220, endFrequency: 110, duration: 0.22, type: 'sawtooth', volume: 0.45 });
  }

  gloamingDie() {
    this.tone({ frequency: 480, endFrequency: 90, duration: 0.35, type: 'sine', volume: 0.4 });
  }

  nightfall() {
    this.tone({ frequency: 196, duration: 0.5, type: 'triangle', volume: 0.35 });
    this.tone({ frequency: 147, duration: 0.7, type: 'triangle', volume: 0.3, delay: 0.25 });
  }

  /** A soft crackle while a campfire burns nearby; called sparingly by the loop. */
  fireCrackle() {
    this.noise({ duration: 0.06, volume: 0.12, lowpass: 1600 });
  }

  dawn() {
    this.tone({ frequency: 392, duration: 0.3, type: 'sine', volume: 0.35 });
    this.tone({ frequency: 523, duration: 0.3, type: 'sine', volume: 0.35, delay: 0.15 });
    this.tone({ frequency: 659, duration: 0.45, type: 'sine', volume: 0.35, delay: 0.3 });
  }

  win() {
    [523, 659, 784, 1047].forEach((frequency, i) => {
      this.tone({ frequency, duration: 0.4, type: 'triangle', volume: 0.35, delay: i * 0.16 });
    });
  }

  lose() {
    [392, 330, 262, 196].forEach((frequency, i) => {
      this.tone({ frequency, duration: 0.45, type: 'triangle', volume: 0.35, delay: i * 0.2 });
    });
  }
}
