import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Path,
  Shape,
  Vector3,
} from 'three';
import { TRAY } from './layout.ts';
import { ATLAS_COLUMNS, ATLAS_ROWS } from './materials.ts';
import { DIE_RADIUS, SIDES } from './pose.ts';

const CURVE_STEPS = 6;

/** Positions along one edge of a side, closer together where the edge curves. */
function edgeSteps(): number[] {
  const flat = 0.5 - DIE_RADIUS;
  const curve = Array.from({ length: CURVE_STEPS }, (_, i) => {
    const angle = (Math.PI / 4) * (1 - i / CURVE_STEPS);
    return flat + DIE_RADIUS * Math.tan(angle);
  });
  const high = [flat, ...curve.reverse()];
  return [...high.map((v) => -v).reverse(), ...high];
}

/** A cube with rounded edges. Its texture coordinates match the grid drawn by paintDie. */
export function dieGeometry(): BufferGeometry {
  const steps = edgeSteps();
  const count = steps.length;
  const inner = 0.5 - DIE_RADIUS;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  SIDES.forEach((side, index) => {
    const first = positions.length / 3;
    for (const b of steps) {
      for (const a of steps) {
        const cube = side.normal.clone().multiplyScalar(0.5).addScaledVector(side.u, a).addScaledVector(side.v, b);
        const core = cube.clone().clamp(new Vector3(-inner, -inner, -inner), new Vector3(inner, inner, inner));
        const normal = cube.sub(core).normalize();
        const point = core.addScaledVector(normal, DIE_RADIUS);
        positions.push(...point.toArray());
        normals.push(...normal.toArray());
        uvs.push(
          ((index % ATLAS_COLUMNS) + point.dot(side.u) + 0.5) / ATLAS_COLUMNS,
          (Math.floor(index / ATLAS_COLUMNS) + point.dot(side.v) + 0.5) / ATLAS_ROWS,
        );
      }
    }
    for (let row = 0; row < count - 1; row++) {
      for (let column = 0; column < count - 1; column++) {
        const i = first + row * count + column;
        indices.push(i, i + 1, i + count + 1, i, i + count + 1, i + count);
      }
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function roundedRectangle<T extends Path>(path: T, halfX: number, halfZ: number, radius: number): T {
  path.moveTo(-halfX + radius, -halfZ);
  path.lineTo(halfX - radius, -halfZ);
  path.quadraticCurveTo(halfX, -halfZ, halfX, -halfZ + radius);
  path.lineTo(halfX, halfZ - radius);
  path.quadraticCurveTo(halfX, halfZ, halfX - radius, halfZ);
  path.lineTo(-halfX + radius, halfZ);
  path.quadraticCurveTo(-halfX, halfZ, -halfX, halfZ - radius);
  path.lineTo(-halfX, -halfZ + radius);
  path.quadraticCurveTo(-halfX, -halfZ, -halfX + radius, -halfZ);
  return path;
}

/** The wooden rim of the tray, lying flat with its base on the table. */
export function trayGeometry(): BufferGeometry {
  const bevel = 0.045;
  const outer = roundedRectangle(
    new Shape(),
    TRAY.innerX + TRAY.rim - bevel,
    TRAY.innerZ + TRAY.rim - bevel,
    0.12,
  );
  outer.holes.push(roundedRectangle(new Path(), TRAY.innerX + bevel, TRAY.innerZ + bevel, 0.07));
  const geometry = new ExtrudeGeometry(outer, {
    depth: TRAY.height - bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}
