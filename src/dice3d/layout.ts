import { Vector3 } from 'three';
import type { Face } from '../engine/index.ts';
import { restHeight, restingRotation, type Pose } from './pose.ts';

/** Distances are in dice: one unit is the width of a die. */
export const TRAY = { z: 1.95, pitch: 1.13, innerX: 2.98, innerZ: 0.66, rim: 0.26, floor: 0.1, height: 0.34 };

/** Places for loose dice. Far enough apart that dice never touch at any angle. */
export const LOOSE_SLOTS: readonly { x: number; z: number }[] = [
  { x: -2.3, z: -1.55 },
  { x: 0, z: -1.95 },
  { x: 2.3, z: -1.5 },
  { x: -1.15, z: -0.12 },
  { x: 1.2, z: -0.1 },
];

export const SLOT_JITTER = 0.1;

export interface LoosePlace {
  x: number;
  z: number;
  yaw: number;
}

/** Gives all five dice a place, so a held die always has room to come back to. */
export function scatter(random: () => number): LoosePlace[] {
  const slots = [...LOOSE_SLOTS];
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  const jitter = () => (random() * 2 - 1) * SLOT_JITTER;
  return slots.map(({ x, z }) => ({
    x: x + jitter(),
    z: z + jitter(),
    yaw: (random() * 2 - 1) * (Math.PI / 4),
  }));
}

export function loosePose(value: Face, place: LoosePlace): Pose {
  const rotation = restingRotation(value, place.yaw);
  return { position: new Vector3(place.x, restHeight(rotation), place.z), rotation };
}

const TRAY_YAW = [0.06, -0.05, 0.03, -0.07, 0.05];

/** Every die has its own place in the tray, so held dice stay in number order. */
export function trayPose(value: Face, die: number): Pose {
  const rotation = restingRotation(value, TRAY_YAW[die]!);
  return {
    position: new Vector3((die - 2) * TRAY.pitch, TRAY.floor + restHeight(rotation), TRAY.z),
    rotation,
  };
}
