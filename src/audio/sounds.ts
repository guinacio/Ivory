/** All sounds are made in code. Nothing plays, and no audio is set up, before the first click or key. */
export interface Sounds {
  /** Call from a click or key press. Browsers keep audio locked until then. */
  unlock(): void;
  setVolume(volume: number, muted: boolean): void;
  knock(strength: number): void;
  hold(on: boolean): void;
  /** A score is written on the card: a pencil, then a chime. */
  score(points: number): void;
  ivory(): void;
  finish(): void;
}

export function createSounds(): Sounds {
  let context: AudioContext | null = null;
  let output: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let level = 0.7;

  const setLevel = () => {
    if (context && output) output.gain.setTargetAtTime(level * level, context.currentTime, 0.01);
  };

  function tone(frequency: number, after: number, seconds: number, volume: number, type: OscillatorType = 'sine') {
    if (!context || !output || level === 0) return;
    const at = context.currentTime + after;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + seconds);
  }

  /** A short piece of filtered noise. `attack` is how long it takes to reach full volume. */
  function tap(frequency: number, seconds: number, volume: number, after = 0, attack = 0) {
    if (!context || !output || !noise || level === 0) return;
    const at = context.currentTime + after;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 1.4;
    if (attack > 0) {
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + attack);
    } else gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(output);
    source.start(at, Math.random() * 0.5, seconds);
  }

  /** Three quick strokes of a pencil on paper, about as long as writing a number. */
  function pencil() {
    for (const [after, seconds, frequency] of [
      [0, 0.1, 3400],
      [0.1, 0.08, 4300],
      [0.19, 0.13, 3700],
    ] as const) {
      tap(frequency * (0.92 + Math.random() * 0.16), seconds, 0.3, after, seconds * 0.4);
    }
  }

  return {
    unlock() {
      if (typeof AudioContext === 'undefined') return;
      try {
        if (!context) {
          context = new AudioContext();
          output = context.createGain();
          output.gain.value = level * level;
          output.connect(context.destination);
          noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
          const samples = noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        if (context.state !== 'running') void context.resume().catch(() => undefined);
      } catch {
        context = null; // No audio device. The game is silent.
      }
    },
    setVolume(volume, muted) {
      level = muted ? 0 : volume;
      setLevel();
    },
    knock(strength) {
      // Bone on felt over wood: a dull body with a short bright edge.
      const vary = 0.85 + Math.random() * 0.3;
      tap(1900 * vary, 0.035 + strength * 0.02, 0.55 * strength);
      tone(190 * vary, 0, 0.09, 0.5 * strength);
    },
    hold(on) {
      tap(on ? 1100 : 1500, 0.04, 0.4);
      tone(on ? 240 : 320, 0, 0.07, 0.25);
    },
    score(points) {
      pencil();
      tone(points > 0 ? 523 : 196, 0.3, 0.16, 0.16, 'triangle');
      if (points > 0) tone(784, 0.37, 0.22, 0.14, 'triangle');
    },
    ivory() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.6, 0.16, 'triangle'));
    },
    finish() {
      [392, 523, 659].forEach((f, i) => tone(f, i * 0.14, 0.7, 0.14, 'triangle'));
    },
  };
}
