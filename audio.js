/**
 * Mondrian Blocks Audio Engine
 * Pure Web Audio API Procedural Synthesizer & Piet Mondrian Ambient Jazz Chords
 */

class MondrianAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.isMuted = false;
    this.isMusicPlaying = false;
    this.musicTimer = null;
    this.chordIndex = 0;
    this.sfxEnabled = true;
    this.musicEnabled = true;

    // Piet Mondrian "Broadway Boogie Woogie" Jazz Chords (Frequencies in Hz)
    // Warm Jazz 7th and 9th chord voicings
    this.chords = [
      // Fmaj9: F3, C4, E4, G4, A4
      [174.61, 261.63, 329.63, 392.00, 440.00],
      // Dm9: D3, A3, C4, E4, F4
      [146.83, 220.00, 261.63, 329.63, 349.23],
      // Gm7: G3, Bb3, D4, F4, Bb4
      [196.00, 233.08, 293.66, 349.23, 466.16],
      // C13: C3, Bb3, E4, A4, D5
      [130.81, 233.08, 329.63, 440.00, 587.33],
      // Am7: A2, G3, C4, E4, G4
      [110.00, 196.00, 261.63, 329.63, 392.00],
      // Bbmaj7: Bb2, F3, A3, D4, F4
      [116.54, 174.61, 220.00, 293.66, 349.23]
    ];
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.8, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
    this.sfxGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
    this.musicGain.connect(this.masterGain);
  }

  ensureContext() {
    if (!this.ctx) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // --- Sound Effects ---

  // Tactile wood/acrylic block pickup
  playPickup() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(580, t + 0.08);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.12);
  }

  // Satisfying solid block snap into board
  playSnap() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    // Low resonant body
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(180, t);
    osc1.frequency.exponentialRampToValueAtTime(65, t + 0.12);
    gain1.gain.setValueAtTime(0.6, t);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(t);
    osc1.stop(t + 0.12);

    // High snappy click
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(720, t);
    osc2.frequency.exponentialRampToValueAtTime(240, t + 0.05);
    gain2.gain.setValueAtTime(0.4, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(t);
    osc2.stop(t + 0.05);
  }

  // Piece rotate click
  playRotate() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.setValueAtTime(780, t + 0.03);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.09);
  }

  // Invalid placement bump
  playInvalid() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.15);

    // Soft lowpass filter to prevent harshness
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.15);
  }

  // Hint sparkling chime
  playHint() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  // Victorious Fanfare & Chimes
  playVictory() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const chords = [
      { t: 0.0, freqs: [261.63, 329.63, 392.00] },       // C
      { t: 0.16, freqs: [293.66, 369.99, 440.00] },      // D
      { t: 0.32, freqs: [329.63, 415.30, 493.88] },      // E
      { t: 0.52, freqs: [392.00, 493.88, 587.33, 783.99] } // G major / octave
    ];

    chords.forEach(c => {
      const t = this.ctx.currentTime + c.t;
      c.freqs.forEach(freq => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(t);
        osc.stop(t + 0.6);
      });
    });
  }

  // General UI button click
  playClick() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.04);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.04);
  }

  // --- Piet Mondrian Procedural Ambient Jazz Engine ---

  startMusic() {
    this.ensureContext();
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;
    this.playNextJazzMeasure();
  }

  stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic() {
    if (this.isMusicPlaying) {
      this.stopMusic();
      return false;
    } else {
      this.startMusic();
      return true;
    }
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  playNextJazzMeasure() {
    if (!this.isMusicPlaying || !this.ctx) return;

    const chord = this.chords[this.chordIndex];
    this.chordIndex = (this.chordIndex + 1) % this.chords.length;

    const t = this.ctx.currentTime;
    const measureDuration = 3.6; // 3.6 seconds per jazz bar (approx 66 BPM)

    // Warm Lowpass Filter for that vintage lofi record / Rhodes piano feel
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.Q.setValueAtTime(1.2, t);

    const barGain = this.ctx.createGain();
    barGain.gain.setValueAtTime(0.0, t);
    barGain.gain.linearRampToValueAtTime(0.4, t + 0.3);
    barGain.gain.setValueAtTime(0.4, t + measureDuration - 0.6);
    barGain.gain.linearRampToValueAtTime(0.0, t + measureDuration);

    filter.connect(barGain);
    barGain.connect(this.musicGain);

    // Play chord tones with subtle electric piano harmonic overtones
    chord.forEach((freq, i) => {
      // Arpeggiate slightly for fluid acoustic jazz feeling
      const noteDelay = i * 0.07;
      const noteTime = t + noteDelay;

      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      // Warm mellow timbre
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      noteGain.gain.setValueAtTime(0.12 / Math.sqrt(chord.length), noteTime);
      noteGain.gain.exponentialRampToValueAtTime(0.001, noteTime + measureDuration);

      osc.connect(noteGain);
      noteGain.connect(filter);

      osc.start(noteTime);
      osc.stop(noteTime + measureDuration);
    });

    // Gentle rhythmic walking upright bass note
    const bassFreq = chord[0] / 2;
    const bassOsc = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(bassFreq, t);

    bassGain.gain.setValueAtTime(0.28, t);
    bassGain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);

    bassOsc.connect(bassGain);
    bassGain.connect(this.musicGain);

    bassOsc.start(t);
    bassOsc.stop(t + 1.2);

    // Schedule next measure
    this.musicTimer = setTimeout(() => {
      this.playNextJazzMeasure();
    }, measureDuration * 1000 - 150);
  }
}

window.mondrianAudio = new MondrianAudio();

