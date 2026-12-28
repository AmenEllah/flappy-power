import { SKINS } from '../meta/cosmetics';
import { type Burst, Shape } from './particles';

type Emit = (b: Burst) => void;
/** How one bird marks the air. `fly` runs 60 times a second, `flap` once for each wing beat. */
export interface Signature {
  dash: string[];
  fly(emit: Emit, x: number, y: number, t: number): void;
  flap(emit: Emit, x: number, y: number): void;
}

const chance = (p: number) => Math.random() < p;
/** Evenly spaced points on a circle, for bursts with a clear outline. */
const spokes = (n: number, f: (cos: number, sin: number, i: number) => void) => {
  for (let i = 0; i < n; i++) f(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2), i);
};
const tail = (x: number, y: number) => ({ x: x - 0.45, y: y - 0.05, z: -0.15 });

/** Each bird leaves its own trail: the movement differs as well as the picture. */
export const SIGNATURES: Record<string, Signature> = {
  // A soft band of sunlight, and a sunburst on every flap.
  sunny: {
    dash: ['#fff3b0', '#ffc21a', '#ff7a1f'],
    fly(emit, x, y, t) {
      if (chance(0.55)) emit({ ...tail(x, y), color: ['#ffd84a', '#ffb52e', '#fff0a8'], shape: Shape.Spark, life: 0.55, size: 0.58, add: 0.4, spread: 0.12 });
      if (chance(0.12)) emit({ ...tail(x, y + Math.sin(t * 5) * 0.3), color: '#fffbe0', shape: Shape.Spark, power: 0.5, vy: 0.5, life: 1.1, size: 0.2, add: 1 });
    },
    flap(emit, x, y) {
      spokes(12, (c, s) => emit({ x: x + c * 0.55, y: y + s * 0.55, z: -0.2, color: ['#fff3b0', '#ffc21a'], shape: Shape.Spark, vx: c * 5, vy: s * 5, drag: 4, life: 0.42, size: 0.36, add: 0.9 }));
    },
  },
  // Water: drops are flung out and fall, bubbles rise.
  bubble: {
    dash: ['#ffffff', '#7fd8ff', '#2fb4ff'],
    fly(emit, x, y) {
      if (chance(0.45)) emit({ ...tail(x, y - 0.15), color: ['#2fa6ff', '#8fdcff', '#dff6ff'], shape: Shape.Drop, power: 0.7, vy: 0.6, gravity: 9, drag: 0.4, life: 0.9, size: 0.17 });
      if (chance(0.1)) emit({ ...tail(x, y), color: ['#bfeaff', '#ffffff'], shape: Shape.Bubble, power: 0.5, vy: 1.3, life: 1.3, size: 0.34 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.45, n: 11, color: ['#2fa6ff', '#8fdcff', '#ffffff'], shape: Shape.Drop, power: 3.2, vy: 1.6, gravity: 13, drag: 0.3, life: 0.8, size: 0.2 });
      emit({ x, y: y - 0.45, n: 1, color: '#bfeaff', shape: Shape.Ring, life: 0.35, size: 0.7, grow: 1.6 });
    },
  },
  // Leaves tumble on the wind.
  mint: {
    dash: ['#eaffc8', '#6fe08a', '#17a673'],
    fly(emit, x, y, t) {
      if (chance(0.24)) emit({ ...tail(x, y + Math.sin(t * 7) * 0.35), color: ['#3ecf6d', '#8fe05a', '#1b9e5f', '#d5ef6a'], shape: Shape.Leaf, power: 0.9, vy: Math.cos(t * 7) * 1.4, gravity: 1.1, life: 1.5, size: 0.36 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.2, y: y - 0.25, n: 6, color: ['#3ecf6d', '#8fe05a', '#d5ef6a'], shape: Shape.Leaf, power: 3, vy: -0.6, gravity: 1.5, drag: 2, life: 1.1, size: 0.36 });
    },
  },
  // Petals drift down slowly, with a few hearts on each flap.
  rose: {
    dash: ['#fff0f5', '#ff9ab8', '#ff3f7a'],
    fly(emit, x, y) {
      if (chance(0.26)) emit({ ...tail(x, y), color: ['#ff9ab8', '#ffc6d6', '#ff6f91', '#ffffff'], shape: Shape.Petal, power: 0.9, gravity: 1.5, drag: 2.2, life: 1.8, size: 0.3 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.2, y: y + 0.2, n: 3, color: ['#ff4f7f', '#ff8fb0'], shape: Shape.Heart, power: 1.5, vy: 2.2, life: 0.9, size: 0.36 });
      emit({ x: x - 0.1, y: y - 0.3, n: 4, color: ['#ffc6d6', '#ffffff'], shape: Shape.Petal, power: 2.4, gravity: 2, drag: 2.5, life: 1.2, size: 0.28 });
    },
  },
  // Two strands of stardust wind around each other.
  violet: {
    dash: ['#ffffff', '#cdbaff', '#8f4dff'],
    fly(emit, x, y, t) {
      const w = Math.sin(t * 11) * 0.42;
      emit({ ...tail(x, y + w), color: '#b388ff', shape: Shape.Spark, life: 0.8, size: 0.34, add: 0.85 });
      emit({ ...tail(x, y - w), color: '#ff9df0', shape: Shape.Spark, life: 0.8, size: 0.34, add: 0.85 });
      if (chance(0.09)) emit({ ...tail(x, y), color: ['#ffffff', '#ffe9a3'], shape: Shape.Star, power: 0.8, life: 0.9, size: 0.2 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.3, y: y + 0.1, n: 1, color: '#ffe9a3', shape: Shape.Moon, vy: 1, life: 1, size: 0.46 });
      spokes(7, (c, s) => emit({ x, y, z: -0.2, color: ['#cdbaff', '#ff9df0'], shape: Shape.Star, vx: c * 3.6, vy: s * 3.6, drag: 3, life: 0.6, size: 0.2 }));
    },
  },
  // Twin laser lines and loose pixels.
  cyber: {
    dash: ['#ffffff', '#5df0ff', '#ff3fd0'],
    fly(emit, x, y) {
      emit({ x: x - 0.4, y: y + 0.27, z: -0.15, color: '#2ff0ff', shape: Shape.Square, life: 0.62, size: 0.1, add: 0.5 });
      emit({ x: x - 0.4, y: y - 0.27, z: -0.15, color: '#ff3fd0', shape: Shape.Square, life: 0.62, size: 0.1, add: 0.5 });
      if (chance(0.13)) emit({ ...tail(x, y), color: ['#5df0ff', '#ffffff'], shape: Shape.Square, power: 1, life: 0.7, size: 0.15, spread: 0.5 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.6, n: 2, color: '#5df0ff', shape: Shape.Bolt, power: 1.2, vy: -2.6, life: 0.32, size: 0.62, add: 0.6 });
      emit({ x: x - 0.1, y: y - 0.45, n: 7, color: ['#5df0ff', '#ff3fd0', '#ffffff'], shape: Shape.Square, power: 2.2, vy: -3, life: 0.4, size: 0.13 });
    },
  },
  // Flames in front, smoke behind, embers over the top.
  lava: {
    dash: ['#ffe36b', '#ff7a1f', '#e0201f'],
    fly(emit, x, y) {
      emit({ ...tail(x, y), color: ['#ffb81f', '#ff6a0f', '#f5280a'], shape: Shape.Spark, power: 0.8, vy: 1.1, life: 0.42, size: 0.78, add: 0.3, spread: 0.2 });
      if (chance(0.16)) emit({ ...tail(x - 0.5, y + 0.1), z: -0.5, color: ['#4a2c2a', '#2c2024'], shape: Shape.Smoke, power: 0.5, vy: 1.5, life: 1, size: 0.75, grow: 1.1 });
      if (chance(0.1)) emit({ ...tail(x, y), color: '#ffb02e', shape: Shape.Dot, power: 1.8, vy: 1.6, life: 0.9, size: 0.09, add: 1 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.4, n: 9, color: ['#ffd23f', '#ff6a1f', '#ff3d14'], shape: Shape.Spark, power: 2.4, vy: -2.6, life: 0.4, size: 0.66, add: 0.35 });
    },
  },
  // A slow wave of mist, with small spirits slipping out of it.
  ghost: {
    dash: ['#ffffff', '#c9dcff', '#7da2ff'],
    fly(emit, x, y, t) {
      emit({ ...tail(x, y + Math.sin(t * 6) * 0.26), color: ['#cfe0ff', '#9fb8f5'], shape: Shape.Smoke, vy: Math.cos(t * 6) * 0.7, life: 1.15, size: 0.72, grow: 0.5, add: 0.35 });
      if (chance(0.05)) emit({ ...tail(x, y), color: ['#ffffff', '#cfe0ff'], shape: Shape.Spirit, power: 0.4, vy: 1, life: 1.4, size: 0.4 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.15, y: y - 0.3, n: 2, color: '#dbe7ff', shape: Shape.Ring, vy: -1.2, life: 0.6, size: 0.6, grow: 1.7 });
      emit({ x: x - 0.4, y, n: 1, color: '#ffffff', shape: Shape.Spirit, vy: 1.4, vx: 0.8, life: 1.1, size: 0.46 });
    },
  },
  // Snowflakes and cold breath.
  waddle: {
    dash: ['#ffffff', '#c4ecff', '#5cc3ff'],
    fly(emit, x, y) {
      if (chance(0.32)) emit({ ...tail(x, y), color: ['#ffffff', '#c4ecff', '#8fd6ff'], shape: Shape.Flake, power: 0.9, gravity: 0.9, drag: 1.8, life: 1.7, size: 0.3 });
      if (chance(0.22)) emit({ ...tail(x, y), z: -0.4, color: '#dff4ff', shape: Shape.Smoke, power: 0.4, life: 0.7, size: 0.6, grow: 0.7 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.45, n: 5, color: '#ffffff', shape: Shape.Smoke, power: 1.8, vy: -1, life: 0.5, size: 0.6, grow: 0.7 });
      spokes(6, (c, s) => emit({ x, y: y - 0.2, color: ['#ffffff', '#a8e2ff'], shape: Shape.Flake, vx: c * 3.2, vy: s * 3.2, gravity: 1.5, drag: 2.5, life: 0.8, size: 0.3 }));
    },
  },
  // Notes bounce out in time with the wings.
  tango: {
    dash: ['#fff3c9', '#ff8a00', '#e8336d'],
    fly(emit, x, y, t) {
      if (chance(0.16)) emit({ ...tail(x, y + Math.sin(t * 9) * 0.4), color: ['#ff8a00', '#ff4f7f', '#2fc6a0', '#ffd21f'], shape: Shape.Note, power: 0.3, vy: 1.1, life: 1.3, size: 0.46 });
      // Five faint lines, like the staff the notes sit on.
      if (Math.floor(t * 60) % 2 === 0) for (let i = -2; i <= 2; i++) emit({ x: x - 0.45, y: y + i * 0.13, z: -0.3, color: '#fff3c9', shape: Shape.Dot, life: 0.42, size: 0.045 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y + 0.35, n: 3, color: ['#ff8a00', '#ff4f7f', '#2fc6a0'], shape: Shape.Note, power: 1.8, vy: 2.4, drag: 2, life: 1, size: 0.52 });
    },
  },
  // Building blocks that drop and bounce along the ground.
  cubey: {
    dash: ['#ffffff', '#ff9fd0', '#ff5fb0'],
    fly(emit, x, y) {
      if (chance(0.3)) emit({ ...tail(x, y), color: ['#ff5fb0', '#ffd21f', '#2fb4ff', '#5ad36f', '#a06bff'], shape: Shape.Block, power: 1.3, vy: 1, gravity: 10, drag: 0.2, life: 1.9, size: 0.24 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.4, n: 7, color: ['#ff5fb0', '#ffd21f', '#2fb4ff', '#5ad36f', '#a06bff'], shape: Shape.Block, power: 3, vy: 2.4, gravity: 13, drag: 0.2, life: 1.6, size: 0.26 });
    },
  },
  // Coins spill out and glitter.
  midas: {
    dash: ['#ffffff', '#ffe9a3', '#f5b52a'],
    fly(emit, x, y) {
      if (chance(0.13)) emit({ ...tail(x, y), color: ['#ffc71f', '#ffdf70'], shape: Shape.Coin, power: 0.9, vy: 1.4, gravity: 9, drag: 0.2, life: 1.6, size: 0.28 });
      if (chance(0.5)) emit({ ...tail(x, y), color: ['#fff6d0', '#ffd84a'], shape: Shape.Glint, power: 0.5, life: 0.6, size: 0.32, add: 0.8, spread: 0.6 });
    },
    flap(emit, x, y) {
      emit({ x: x - 0.1, y: y - 0.3, n: 4, color: ['#ffc71f', '#ffdf70'], shape: Shape.Coin, power: 2.4, vy: 2.6, gravity: 12, drag: 0.2, life: 1.3, size: 0.32 });
      emit({ x, y, n: 5, color: '#ffffff', shape: Shape.Glint, power: 2.6, life: 0.45, size: 0.44, add: 0.9 });
    },
  },
};

export const signatureOf = (skin: string): Signature => SIGNATURES[skin] ?? SIGNATURES[SKINS[0]!.id]!;
