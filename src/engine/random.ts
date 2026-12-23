import type { Face, RandomState } from './types.ts';

/** One step of sfc32. Pure: returns the value and the next state. */
export function nextUint32(state: RandomState): { value: number; state: RandomState } {
  const [a, b, c, d] = state;
  const value = (((a + b) | 0) + d) >>> 0;
  const rotated = (c << 21) | (c >>> 11);
  return {
    value,
    state: [(b ^ (b >>> 9)) >>> 0, (c + (c << 3)) >>> 0, (rotated + value) >>> 0, (d + 1) >>> 0],
  };
}

/** The first outputs of sfc32 follow the seed closely, so they are thrown away. */
export function seedRandom(seed: RandomState): RandomState {
  let state = seed;
  for (let i = 0; i < 15; i++) state = nextUint32(state).state;
  return state;
}

/** Largest multiple of six that fits in 32 bits. Values at or above it are redrawn. */
const FACE_LIMIT = 4294967292;

export function faceFrom(value: number): Face | null {
  return value < FACE_LIMIT ? (((value % 6) + 1) as Face) : null;
}

export function nextFace(state: RandomState): { face: Face; state: RandomState } {
  let step = nextUint32(state);
  let face = faceFrom(step.value);
  while (face === null) {
    step = nextUint32(step.state);
    face = faceFrom(step.value);
  }
  return { face, state: step.state };
}

/** A number source for callers outside the engine that need repeatable numbers in [0, 1). */
export function randomSource(seed: RandomState): () => number {
  let state = seedRandom(seed);
  return () => {
    const step = nextUint32(state);
    state = step.state;
    return step.value / 4294967296;
  };
}
