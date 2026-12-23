import { Quaternion, Vector3 } from 'three';
import type { Face } from '../engine/index.ts';

export interface Pose {
  position: Vector3;
  rotation: Quaternion;
}

export const DIE_RADIUS = 0.125;

const UP = new Vector3(0, 1, 0);

/** Each side of the die: its value, its direction, and the axes its pips are drawn along. */
export const SIDES: readonly { value: Face; normal: Vector3; u: Vector3; v: Vector3 }[] = (
  [
    [1, [0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [6, [0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [2, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [5, [0, 0, -1], [0, 1, 0], [1, 0, 0]],
    [3, [1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [4, [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  ] as const
).map(([value, normal, u, v]) => ({
  value,
  normal: new Vector3(...normal),
  u: new Vector3(...u),
  v: new Vector3(...v),
}));

/** The rotation that shows a value on top, turned by `yaw` around the vertical. */
export function restingRotation(value: Face, yaw: number): Quaternion {
  const side = SIDES.find((candidate) => candidate.value === value)!;
  const upright = new Quaternion().setFromUnitVectors(side.normal, UP);
  return new Quaternion().setFromAxisAngle(UP, yaw).multiply(upright);
}

/** The value on top, and how level the die is (1 is flat). */
export function readTop(rotation: Quaternion): { value: Face; level: number } {
  let best = { value: 1 as Face, level: -Infinity };
  for (const side of SIDES) {
    const level = side.normal.clone().applyQuaternion(rotation).y;
    if (level > best.level) best = { value: side.value, level };
  }
  return best;
}

/** Height of the centre when the die touches the table in this rotation. */
export function restHeight(q: Quaternion): number {
  const x = Math.abs(2 * (q.x * q.y + q.w * q.z));
  const y = Math.abs(1 - 2 * (q.x * q.x + q.z * q.z));
  const z = Math.abs(2 * (q.y * q.z - q.w * q.x));
  return (0.5 - DIE_RADIUS) * (x + y + z) + DIE_RADIUS;
}
