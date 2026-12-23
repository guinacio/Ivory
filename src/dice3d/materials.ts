import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import type { Face } from '../engine/index.ts';
import { CLUB, type Linear } from '../theme/club.ts';
import { layered, noise, smoothstep } from './noise.ts';
import { SIDES } from './pose.ts';

export const ATLAS_COLUMNS = 3;
export const ATLAS_ROWS = 2;

function toSrgbByte(value: number): number {
  const v = Math.min(1, Math.max(0, value));
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
}

function mix(a: Linear, b: Linear, t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function pipCentres(value: Face): readonly (readonly [number, number])[] {
  const s = CLUB.die.pipSpread;
  const pips: [number, number][] = [];
  if (value % 2 === 1) pips.push([0, 0]);
  if (value >= 2) pips.push([-s, -s], [s, s]);
  if (value >= 4) pips.push([-s, s], [s, -s]);
  if (value === 6) pips.push([-s, 0], [s, 0]);
  return pips;
}

/** Colour, surface direction and roughness for all six sides, in a three by two grid. */
export function paintDie(tile: number): { width: number; height: number; colour: Uint8Array; normal: Uint8Array; gloss: Uint8Array } {
  const width = tile * ATLAS_COLUMNS;
  const height = tile * ATLAS_ROWS;
  const colour = new Uint8Array(width * height * 4);
  const normal = new Uint8Array(width * height * 4);
  const gloss = new Uint8Array(width * height * 4);
  const { dark, light, pip, pipRadius, pipBall, pipRoughness, roughness } = CLUB.die;
  const edge = 1.2 / tile;

  SIDES.forEach((side, index) => {
    const pips = pipCentres(side.value);
    const left = (index % ATLAS_COLUMNS) * tile;
    const top = Math.floor(index / ATLAS_COLUMNS) * tile;
    for (let row = 0; row < tile; row++) {
      for (let column = 0; column < tile; column++) {
        const a = (column + 0.5) / tile - 0.5;
        const b = (row + 0.5) / tile - 0.5;
        const at = side.normal.clone().multiplyScalar(0.5).addScaledVector(side.u, a).addScaledVector(side.v, b);

        // Growth lines run through the solid die, so they meet at the edges.
        const grain = layered(at.x * 3 + at.y * 2 + 9, at.z * 16 + at.y * 11 + 9);
        const fine = noise(at.x * 9 + 40, at.z * 60 + at.y * 42 + 40);
        let shade = mix(dark, light, smoothstep(0.28, 0.66, grain));
        shade = shade.map((c) => c * (0.95 + 0.07 * fine)) as [number, number, number];

        let slopeA = 0;
        let slopeB = 0;
        let rough = 1;
        for (const [pa, pb] of pips) {
          const da = a - pa;
          const db = b - pb;
          const distance = Math.hypot(da, db);
          if (distance > pipRadius + edge) continue;
          const inside = smoothstep(pipRadius + edge, pipRadius - edge, distance);
          shade = mix(shade, pip, inside);
          rough = 1 + (pipRoughness / roughness - 1) * inside;
          const steep = inside / Math.sqrt(pipBall ** 2 - Math.min(distance, pipRadius) ** 2);
          slopeA = da * steep;
          slopeB = db * steep;
        }

        const i = ((top + row) * width + left + column) * 4;
        const length = Math.hypot(slopeA, slopeB, 1);
        for (let c = 0; c < 3; c++) colour[i + c] = toSrgbByte(shade[c]!);
        normal[i] = Math.round((-slopeA / length) * 127.5 + 127.5);
        normal[i + 1] = Math.round((-slopeB / length) * 127.5 + 127.5);
        normal[i + 2] = Math.round((1 / length) * 127.5 + 127.5);
        // Three.js reads roughness from the green channel.
        gloss[i + 1] = Math.round(rough * 255);
        colour[i + 3] = normal[i + 3] = gloss[i + 3] = 255;
      }
    }
  });
  return { width, height, colour, normal, gloss };
}

function texture(data: Uint8Array, width: number, height: number, isColour: boolean): DataTexture {
  const made = new DataTexture(data as Uint8Array<ArrayBuffer>, width, height, RGBAFormat);
  if (isColour) made.colorSpace = SRGBColorSpace;
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.anisotropy = 8;
  made.needsUpdate = true;
  return made;
}

export function dieTextures(): Record<'map' | 'normalMap' | 'roughnessMap', Texture> {
  const { width, height, colour, normal, gloss } = paintDie(320);
  return {
    map: texture(colour, width, height, true),
    normalMap: texture(normal, width, height, false),
    roughnessMap: texture(gloss, width, height, false),
  };
}

function tiled(size: number, paint: (x: number, y: number) => readonly number[]): DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shade = paint(x / size, y / size);
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) data[i + c] = toSrgbByte(shade[c]!);
      data[i + 3] = 255;
    }
  }
  const made = texture(data, size, size, true);
  made.wrapS = made.wrapT = RepeatWrapping;
  return made;
}

/** One tile covers about four dice. */
export function clothTexture(): Texture {
  return tiled(512, (x, y) => {
    const weave =
      noise(x * 256, y * 190, 256, 190) * 0.5 + noise(x * 128 + 0.5, y * 128, 128, 128) * 0.25;
    const nap = noise(x * 6, y * 6, 6, 6) * 0.16 + noise(x * 13, y * 13, 13, 13) * 0.09;
    return mix(CLUB.cloth.dark, CLUB.cloth.light, weave + nap);
  });
}

export function woodTexture(): Texture {
  return tiled(512, (x, y) => {
    const wander = noise(x * 5, y * 4, 5, 4) * 1.7;
    const rings = noise(x * 3 + wander, y * 22 + wander * 1.4, 0, 22);
    const pores = noise(x * 24, y * 256, 24, 256);
    return mix(CLUB.wood.dark, CLUB.wood.light, smoothstep(0.25, 0.7, rings)).map(
      (c) => c * (0.7 + 0.45 * pores),
    );
  });
}

