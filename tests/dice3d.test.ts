import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LOOSE_SLOTS, SLOT_JITTER, TRAY, scatter, trayPose } from '../src/dice3d/layout.ts';
import { trayOrder } from '../src/dice3d/order.ts';
import { dieGeometry } from '../src/dice3d/geometry.ts';
import { paintDie, pipCentres } from '../src/dice3d/materials.ts';
import { SIDES, readTop, restHeight, restingRotation } from '../src/dice3d/pose.ts';
import { closestApproach, planThrow } from '../src/dice3d/throw.ts';
import { randomSource, type Dice, type Face, type Holds } from '../src/engine/index.ts';

const FACES: Face[] = [1, 2, 3, 4, 5, 6];
const pose = () => ({ position: new Vector3(), rotation: new Quaternion() });

describe('the die', () => {
  it('has opposite sides that add up to seven, and turns the usual way', () => {
    for (const side of SIDES) {
      const back = SIDES.find((s) => s.normal.dot(side.normal) === -1)!;
      expect(side.value + back.value).toBe(7);
      expect(new Vector3().crossVectors(side.u, side.v).dot(side.normal)).toBe(1);
      expect(pipCentres(side.value)).toHaveLength(side.value);
    }
    const [one, two, three] = [1, 2, 3].map((v) => SIDES.find((s) => s.value === v)!.normal);
    expect(new Vector3().crossVectors(one!, two!).dot(three!)).toBe(1);
  });

  it('shows the value it is asked for at any turn', () => {
    for (const value of FACES) {
      for (let yaw = -4; yaw < 4; yaw += 0.3) {
        const rotation = restingRotation(value, yaw);
        expect(readTop(rotation)).toMatchObject({ value });
        expect(readTop(rotation).level).toBeCloseTo(1, 6);
        expect(restHeight(rotation)).toBeCloseTo(0.5, 6);
      }
    }
  });

  it('is a closed shape that fits in its cube and faces outwards', () => {
    const geometry = dieGeometry();
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex()!;
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    let volume = 0;
    for (let i = 0; i < index.count; i += 3) {
      [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index.getX(i + k)));
      volume += a.dot(b.clone().cross(c)) / 6;
    }
    expect(volume).toBeGreaterThan(0.93);
    expect(volume).toBeLessThan(1);
  });

  it('has dark pips in the paint where the pips should be', () => {
    const tile = 64;
    const { colour, width } = paintDie(tile);
    SIDES.forEach((side, i) => {
      const at = (a: number, b: number) => {
        const x = (i % 3) * tile + Math.floor((a + 0.5) * tile);
        const y = Math.floor(i / 3) * tile + Math.floor((b + 0.5) * tile);
        return colour[(y * width + x) * 4]!;
      };
      for (const [a, b] of pipCentres(side.value)) expect(at(a, b)).toBeLessThan(80);
      expect(at(0.12, 0.38)).toBeGreaterThan(180);
    });
  });
});

describe('places', () => {
  it('keep loose dice apart, and clear of the tray', () => {
    const reach = Math.SQRT1_2;
    LOOSE_SLOTS.forEach((a, i) => {
      expect(a.z + SLOT_JITTER + reach).toBeLessThan(TRAY.z - TRAY.innerZ - TRAY.rim);
      for (const b of LOOSE_SLOTS.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.z - b.z) - SLOT_JITTER * 2 * Math.SQRT2).toBeGreaterThan(reach * 2);
      }
    });
  });

  it('fit five dice in the tray without touching', () => {
    for (let i = 0; i < 5; i++) {
      expect(Math.abs(trayPose(1, i).position.x) + 0.55).toBeLessThan(TRAY.innerX);
      if (i) expect(trayPose(1, i).position.x - trayPose(1, i - 1).position.x).toBeGreaterThan(1.05);
    }
  });

  it('sort the dice in the tray by value, and pack the held ones from the left', () => {
    const dice: Dice = [6, 1, 4, 3, 3];
    expect(trayOrder(dice)).toEqual([1, 3, 4, 2, 0]);
    expect(trayOrder(dice, [true, false, true, false, true])).toEqual([4, 2, 0]);
    expect(trayOrder(dice, [false, false, false, false, false])).toEqual([]);
    expect(dice).toEqual([6, 1, 4, 3, 3]);
    for (let bits = 0; bits < 32; bits++) {
      const holds = dice.map((_, i) => (bits & (1 << i)) !== 0) as unknown as Holds;
      const values = trayOrder(dice, holds).map((die) => dice[die]!);
      expect(values).toEqual(dice.filter((_, i) => holds[i]).sort());
    }
  });
});

describe('a throw', () => {
  const throws = Array.from({ length: 150 }, (_, n) => {
    const random = randomSource([n + 1, 0, 0, 0]);
    const places = scatter(random);
    const targets = places
      .slice(0, (n % 5) + 1)
      .map((place) => ({ place, value: (Math.floor(random() * 6) + 1) as Face }));
    return { targets, paths: planThrow(targets, random) };
  });

  it('always lands on the value and place it was given', () => {
    const seen = new Set<Face>();
    for (const { targets, paths } of throws) {
      paths.forEach((path, i) => {
        const end = pose();
        path.poseAt(path.duration, end);
        const top = readTop(end.rotation);
        expect(top.value).toBe(targets[i]!.value);
        expect(top.level).toBeCloseTo(1, 6);
        expect(end.position.x).toBe(targets[i]!.place.x);
        expect(end.position.z).toBe(targets[i]!.place.z);
        seen.add(top.value);
      });
    }
    expect(seen.size).toBe(6);
  });

  it('never goes through the table or jumps', () => {
    let [sunk, step, turn] = [0, 0, 0];
    for (const { paths } of throws) {
      for (const path of paths) {
        const now = pose();
        const before = pose();
        path.poseAt(path.delay, before);
        for (let t = path.delay; t <= path.duration + 0.01; t += 1 / 240) {
          path.poseAt(t, now);
          sunk = Math.max(sunk, restHeight(now.rotation) - now.position.y);
          step = Math.max(step, now.position.distanceTo(before.position));
          turn = Math.max(turn, now.rotation.angleTo(before.rotation));
          before.position.copy(now.position);
          before.rotation.copy(now.rotation);
        }
      }
    }
    expect(sunk).toBeLessThan(1e-9);
    expect(step).toBeLessThan(0.15);
    expect(turn).toBeLessThan(0.15);
  });

  it('keeps the dice clear of each other', () => {
    const gaps = throws.map(({ paths }) => closestApproach(paths));
    expect(Math.min(...gaps)).toBeGreaterThan(1);
  });

  it('takes between one and two seconds', () => {
    for (const { paths } of throws) {
      const longest = Math.max(...paths.map((path) => path.duration));
      expect(longest).toBeGreaterThan(1);
      expect(longest).toBeLessThan(2);
    }
  });
});
