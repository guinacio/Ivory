import { Vector3 } from 'three';
import type { Face } from '../engine/index.ts';
import { restHeight, restingRotation, type Pose } from './pose.ts';

/** Distances are in dice: one unit is the width of a die. */
export const TRAY = { z: 2.2, pitch: 1.08, innerX: 2.74, innerZ: 0.64, rim: 0.23, floor: 0.1, height: 0.34 };

/** Places for loose dice. Far enough apart that dice never touch at any angle. */
export const LOOSE_SLOTS: readonly { x: number; z: number }[] = [
  { x: -2.2, z: -1.75 },
  { x: 0, z: -2.05 },
  { x: 2.2, z: -1.7 },
  { x: -1.15, z: 0 },
  { x: 1.2, z: 0.02 },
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

const TRAY_YAW = [0.03, -0.03, 0.02, -0.035, 0.03];

/** The tray has five places, counted from the left. `trayOrder` says which die goes where. */
export function trayPose(value: Face, place: number): Pose {
  const rotation = restingRotation(value, TRAY_YAW[place]!);
  return {
    position: new Vector3((place - 2) * TRAY.pitch, TRAY.floor + restHeight(rotation), TRAY.z),
    rotation,
  };
}
