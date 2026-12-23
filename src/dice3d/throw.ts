import { Quaternion, Vector3 } from 'three';
import type { Face } from '../engine/index.ts';
import { loosePose, type LoosePlace } from './layout.ts';
import { restHeight, type Pose } from './pose.ts';

/**
 * A throw is worked out backwards. The resting pose is known, so each die's path
 * is described by how much rotation is left before it gets there. That makes the
 * result certain: when the time is up, no rotation is left.
 */

export interface Knock {
  readonly at: number;
  readonly strength: number;
}

export interface ThrowPath {
  /** Seconds, including any wait before the die leaves the hand. */
  readonly duration: number;
  readonly delay: number;
  readonly start: Vector3;
  readonly knocks: readonly Knock[];
  poseAt(time: number, out: Pose): void;
}

export interface ThrowTarget {
  readonly value: Face;
  readonly place: LoosePlace;
}

const UP = new Vector3(0, 1, 0);
const DEGREE = Math.PI / 180;
const HAND_X = -7;
/** Centres at least this far apart look clear of each other in the air. */
const CLEAR = 1.2;
const ATTEMPTS = 60;

interface Segment {
  seconds: number;
  /** Tumble left at the start of the segment, in radians. */
  tumble: number;
  /** Turn around the vertical left at the start of the segment. */
  spin: number;
  /** Part of the journey left at the start of the segment, 1 to 0. */
  distance: number;
  /** Height of the hop. */
  hop: number;
  kind: 'air' | 'tip' | 'rock';
}

function pathTo(target: ThrowTarget, delay: number, random: () => number): ThrowPath {
  const end = loosePose(target.value, target.place);
  const vary = (value: number, by: number) => value * (1 + (random() * 2 - 1) * by);
  const start = new Vector3(HAND_X, vary(2.4, 0.2), end.position.z * 0.55 + (random() - 0.5) * 1.6 - 0.3);
  const direction = new Vector3(end.position.x - start.x, 0, end.position.z - start.z).normalize();
  const axis = new Vector3().crossVectors(UP, direction);

  const tip = vary(50, 0.12) * DEGREE;
  const skip = tip + vary(125, 0.2) * DEGREE;
  const bounce = skip + vary(230, 0.2) * DEGREE;
  const flight = bounce + vary(330, 0.2) * DEGREE;
  const spin = (random() * 2 - 1) * 150 * DEGREE;
  const segments: Segment[] = [
    { seconds: vary(0.36, 0.08), tumble: flight, spin, distance: 1, hop: 0.35, kind: 'air' },
    { seconds: vary(0.36, 0.1), tumble: bounce, spin: spin * 0.45, distance: 0.4, hop: vary(0.72, 0.25), kind: 'air' },
    { seconds: vary(0.22, 0.1), tumble: skip, spin: spin * 0.14, distance: 0.13, hop: vary(0.2, 0.3), kind: 'air' },
    { seconds: vary(0.19, 0.1), tumble: tip, spin: spin * 0.03, distance: 0.035, hop: 0, kind: 'tip' },
    { seconds: 0.13, tumble: 0, spin: 0, distance: 0, hop: 0, kind: 'rock' },
  ];

  const starts: number[] = [];
  let clock = delay;
  for (const segment of segments) {
    starts.push(clock);
    clock += segment.seconds;
  }

  const turn = new Quaternion();
  const rotationFor = (tumble: number, spinLeft: number, out: Quaternion) =>
    out
      .setFromAxisAngle(UP, -spinLeft)
      .multiply(turn.setFromAxisAngle(axis, -tumble))
      .multiply(end.rotation);

  const heights = segments.map((segment, i) =>
    i === 0 ? start.y : restHeight(rotationFor(segment.tumble, segment.spin, new Quaternion())),
  );

  return {
    delay,
    duration: clock,
    start,
    knocks: [
      { at: starts[1]!, strength: 1 },
      { at: starts[2]!, strength: 0.6 },
      { at: starts[3]!, strength: 0.3 },
      { at: starts[4]!, strength: 0.45 },
    ],
    poseAt(time, out) {
      if (time >= clock) {
        out.position.copy(end.position);
        out.rotation.copy(end.rotation);
        return;
      }
      let i = segments.length - 1;
      while (i > 0 && time < starts[i]!) i--;
      const segment = segments[i]!;
      const next = segments[i + 1];
      const u = Math.min(1, Math.max(0, (time - starts[i]!) / segment.seconds));

      if (segment.kind === 'rock') {
        // A last small rock back onto the face, gone by the end.
        const rock = Math.sin(u * Math.PI) * (1 - u) * 4 * DEGREE;
        rotationFor(rock, 0, out.rotation);
        out.position.set(end.position.x, restHeight(out.rotation), end.position.z);
        return;
      }

      // A tipping die starts slowly on its edge and falls faster and faster.
      const eased = segment.kind === 'tip' ? u * u : u;
      const blend = (from: number, to: number) => from + (to - from) * eased;
      const tumble = blend(segment.tumble, next!.tumble);
      const left = blend(segment.distance, next!.distance);
      rotationFor(tumble, blend(segment.spin, next!.spin), out.rotation);
      const floor = restHeight(out.rotation);
      const height =
        segment.kind === 'tip'
          ? floor
          : heights[i]! + (heights[i + 1]! - heights[i]!) * u + 4 * segment.hop * u * (1 - u);
      out.position.set(
        end.position.x + (start.x - end.position.x) * left,
        Math.max(floor, height),
        end.position.z + (start.z - end.position.z) * left,
      );
    },
  };
}

/** Smallest distance between any two dice while they are over the table. */
export function closestApproach(paths: readonly ThrowPath[]): number {
  const poses = paths.map(() => ({ position: new Vector3(), rotation: new Quaternion() }));
  const end = Math.max(0, ...paths.map((path) => path.duration));
  let closest = Infinity;
  for (let time = 0; time <= end; time += 1 / 60) {
    paths.forEach((path, i) => path.poseAt(time, poses[i]!));
    for (let i = 0; i < poses.length; i++) {
      for (let j = 0; j < i; j++) {
        if (time < paths[i]!.delay || time < paths[j]!.delay) continue;
        closest = Math.min(closest, poses[i]!.position.distanceTo(poses[j]!.position));
      }
    }
  }
  return closest;
}

/** Plans one throw. Tries a few variations and takes the first where no dice collide. */
export function planThrow(targets: readonly ThrowTarget[], random: () => number): ThrowPath[] {
  // The die that travels furthest leaves first, so the others do not have to pass it.
  const order = targets.map((_, i) => i).sort((a, b) => targets[b]!.place.x - targets[a]!.place.x);
  let best: ThrowPath[] = [];
  let bestGap = -1;
  for (let attempt = 0; attempt < ATTEMPTS && bestGap < CLEAR; attempt++) {
    const paths = targets.map((target, i) =>
      pathTo(target, order.indexOf(i) * 0.085 + random() * 0.03, random),
    );
    const gap = closestApproach(paths);
    if (gap > bestGap) {
      best = paths;
      bestGap = gap;
    }
  }
  return best;
}
