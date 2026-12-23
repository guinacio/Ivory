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
    dark: [0.71, 0.55, 0.33] as Linear,
    light: [0.88, 0.78, 0.58] as Linear,
    pip: [0.026, 0.017, 0.012] as Linear,
    pipRadius: 0.088,
    /** Radius of the ball that cuts the pip. Smaller is deeper. */
    pipBall: 0.13,
    pipSpread: 0.245,
    roughness: 0.34,
    clearcoat: 0.5,
    glow: 0x4a2a10,
  },
  cloth: { dark: [0.004, 0.046, 0.029] as Linear, light: [0.011, 0.098, 0.063] as Linear },
  wood: { dark: [0.085, 0.03, 0.012] as Linear, light: [0.34, 0.145, 0.05] as Linear },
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
