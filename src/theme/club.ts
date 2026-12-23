/**
 * The club table look: ivory dice, green baize under a lamp, a wooden tray.
 * Everything the 3D scene needs to know about materials and light is here.
 * Colours and type for the page are in club.css.
 *
 * Colours marked linear are red, green and blue light amounts, not hex values.
 */
export type Linear = readonly [number, number, number];

export const CLUB = {
  die: {
    dark: [0.8, 0.65, 0.41] as Linear,
    light: [0.93, 0.83, 0.61] as Linear,
    pip: [0.026, 0.017, 0.012] as Linear,
    pipRadius: 0.088,
    /** Radius of the ball that cuts the pip. Smaller is deeper. */
    pipBall: 0.13,
    pipSpread: 0.245,
    roughness: 0.5,
    pipRoughness: 0.16,
    glow: 0x4a2a10,
  },
  cloth: { dark: [0.003, 0.075, 0.042] as Linear, light: [0.008, 0.138, 0.082] as Linear },
  wood: { dark: [0.1, 0.028, 0.008] as Linear, light: [0.66, 0.29, 0.085] as Linear },
  felt: 0x5c1a20,
  light: {
    lamp: 0xffe9c9,
    lampPower: 560,
    lampFrom: [-4.4, 10, -3.4],
    sky: 0x8fa3ae,
    ground: 0x2b3a2c,
    skyPower: 0.75,
    exposure: 1.15,
  },
} as const;
