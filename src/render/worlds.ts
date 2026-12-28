import { CapsuleGeometry } from 'three';
import type * as THREE from 'three';
import { ball, box, cone, extrude, faceted, merge, part, ring, rock, seeded, softBox, tube, type V3 } from './kit';

/** Colours and light for one world. The view blends between two of these when the world changes. */
export interface Mood {
  sky: [top: string, middle: string, horizon: string];
  sun: string;
  sunPos: V3;
  sunSize: number;
  stars: number;
  aurora: number;
  fog: string;
  fogNear: number;
  fogFar: number;
  light: string;
  lightPower: number;
  ambientSky: string;
  ambientGround: string;
  ambientPower: number;
  bloom: number;
  cloud: string;
  clouds: number;
  ground: string;
  groundB: string;
  lip: string;
  soil: string;
  soilB: string;
  weather: 'pollen' | 'dust' | 'rain' | 'snow' | 'embers' | 'stardust';
}

export interface Prop {
  geo: () => THREE.BufferGeometry;
  /** Unlit, glowing parts of the same object. */
  glow?: () => THREE.BufferGeometry;
  count: number;
  z: [near: number, far: number];
  scale: [number, number];
  y?: [number, number];
  spin?: boolean;
  /** Far shapes ignore shadows. */
  far?: boolean;
}

export interface GateArt {
  /** Built hanging downwards from y = 0, the edge of the gap. Used upside down for the top. */
  lower: () => THREE.BufferGeometry;
  upper?: () => THREE.BufferGeometry;
  glow?: () => THREE.BufferGeometry;
  debris: [string, string];
  rough: number;
  metal: number;
}
export interface World { mood: Mood; props: Prop[]; gate: GateArt }

const LEN = 24;
const R = 0.8;

// ------------------------------------------------------------------ trees and rocks

const roundTree = (trunk: string, a: string, b: string) => () =>
  merge([
    part(tube(0.12, 0.2, 1.3, 8), trunk, { p: [0, 0.6, 0] }),
    part(ball(0.95, 12), a, { p: [0, 1.9, 0], s: [1, 0.95, 1] }, b),
    part(ball(0.62, 10), a, { p: [0.66, 1.55, 0.2] }, b),
    part(ball(0.55, 10), a, { p: [-0.62, 1.6, 0.25] }, b),
    part(ball(0.6, 10), a, { p: [0.1, 2.65, 0] }, b),
  ]);
const pine = (trunk: string, a: string, b: string, snow?: string) => () => {
  const parts = [part(tube(0.1, 0.16, 0.8, 8), trunk, { p: [0, 0.4, 0] })];
  for (let i = 0; i < 4; i++) {
    const r = 1.05 - i * 0.22;
    const y = 1 + i * 0.68;
    parts.push(part(cone(r, 1.15, 9), a, { p: [0, y, 0], r: [0, i, 0] }, b));
    if (snow) parts.push(part(cone(r * 0.72, 0.62, 9), snow, { p: [0, y + 0.29, 0], r: [0, i, 0] }));
  }
  return merge(parts);
};
const stones = (a: string, b: string) => () =>
  merge([
    part(rock(0.5), a, { p: [0, 0.2, 0], s: [1.2, 0.8, 1] }, b),
    part(rock(0.3), a, { p: [0.6, 0.1, 0.3], r: [1, 2, 0] }, b),
    part(rock(0.22), a, { p: [-0.5, 0.08, 0.4], r: [2, 1, 0] }, b),
  ]);
const peak = (a: string, b: string, cap?: string, capAt = 0.62) => () => {
  const g = tube(0.02, 5, 9, 7);
  const parts = [part(faceted(g), a, { p: [0, 4.5, 0] }, b)];
  const side = part(faceted(tube(0.02, 3.4, 5.6, 6)), a, { p: [3.6, 2.8, 0.6], r: [0, 1, 0] }, b);
  parts.push(side);
  if (cap) {
    const h = 9 * (1 - capAt);
    parts.push(part(faceted(tube(0.02, 5 * (1 - capAt) + 0.12, h, 7)), cap, { p: [0, 9 - h / 2 + 0.05, 0] }));
  }
  return merge(parts);
};
const hill = (a: string, b: string) => () => merge([part(ball(5, 18), a, { s: [1.5, 0.62, 0.8] }, b)]);

// ------------------------------------------------------------------ meadow

const flowers = (seed: number) => () => {
  const rnd = seeded(seed);
  const petals = ['#ff6f91', '#ffffff', '#ffc71f', '#b98bff'];
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = (rnd() - 0.5) * 1.6;
    const z = (rnd() - 0.5) * 1;
    const h = 0.25 + rnd() * 0.25;
    parts.push(part(tube(0.02, 0.02, h, 5), '#2f8f3a', { p: [x, h / 2, z] }));
    parts.push(part(ball(0.1, 8), petals[Math.floor(rnd() * 4)]!, { p: [x, h, z], s: [1, 0.6, 1] }));
  }
  return merge(parts);
};
const fence = () => {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) parts.push(part(softBox(0.14, 0.8, 0.1, 0.04, 1), '#e9dcc4', { p: [i * 0.75 - 1.1, 0.4, 0] }, '#fffaf0'));
  parts.push(part(box(3, 0.1, 0.06), '#f4e8d2', { p: [0, 0.32, 0.05] }), part(box(3, 0.1, 0.06), '#fff6e6', { p: [0, 0.6, 0.05] }));
  return merge(parts);
};
const cottage = () =>
  merge([
    part(box(2, 1.3, 1.6), '#ffe9c7', { p: [0, 0.65, 0] }, '#fff8e8'),
    part(extrude([[-1.3, 0], [1.3, 0], [0, 1.1]], 1.9, 0.04), '#d8432f', { p: [0, 1.28, 0] }, '#ff7a52'),
    part(box(0.36, 0.7, 0.1), '#8a4b2a', { p: [-0.4, 0.35, 0.82] }),
    part(box(0.4, 0.36, 0.1), '#7fd3ff', { p: [0.45, 0.75, 0.82] }),
    part(box(0.26, 0.8, 0.26), '#b9502f', { p: [0.6, 2.1, -0.2] }),
  ]);
const windmill = () => {
  const parts = [
    part(tube(0.45, 0.8, 3, 10), '#fff3dc', { p: [0, 1.5, 0] }, '#ffffff'),
    part(cone(0.62, 0.8, 10), '#2f7fd6', { p: [0, 3.35, 0] }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    parts.push(part(box(0.34, 1.7, 0.05), '#ffffff', { p: [Math.cos(a + Math.PI / 2) * 1, 2.8 + Math.sin(a + Math.PI / 2) * 1, 0.7], r: [0, 0, a] }));
  }
  return merge(parts);
};
const meadowPipe = () => {
  const parts = [
    part(tube(R - 0.05, R - 0.05, LEN, 28), '#12964a', { p: [0, -LEN / 2, 0] }, '#2fcf6a'),
    part(tube(R + 0.13, R + 0.13, 0.62, 28), '#17a452', { p: [0, -0.36, 0] }, '#45e081'),
    part(ring(R + 0.03, 0.11, 32), '#6af29d', { p: [0, -0.07, 0], r: [Math.PI / 2, 0, 0] }),
    part(ring(R + 0.03, 0.1, 32), '#0f8441', { p: [0, -0.68, 0], r: [Math.PI / 2, 0, 0] }),
    part(tube(R - 0.12, R - 0.12, 0.02, 24), '#0a4d2a', { p: [0, 0.01, 0] }),
  ];
  // A painted highlight sells the gloss even without reflections.
  parts.push(part(softBox(0.13, LEN - 1.4, 0.05, 0.02, 1), '#a9ffc8', { p: [-0.42, -LEN / 2 - 0.6, R - 0.17], r: [0, -0.55, 0] }));
  const rnd = seeded(5);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI - 0.1;
    const y = -1 - rnd() * 5;
    parts.push(part(ball(0.13, 7), '#0f7f3f', { p: [Math.cos(a) * 0.78, y, Math.sin(a) * 0.78], s: [1.2, 0.7, 0.6] }, '#7bed8f'));
  }
  return merge(parts);
};

// ------------------------------------------------------------------ canyon

const cactus = () => {
  const c = '#2c9a63';
  const d = '#6fdc93';
  const cap = (r: number, h: number, p: V3) => part(new CapsuleGeometry(r, h, 5, 10), c, { p }, d);
  return merge([cap(0.26, 1.7, [0, 1, 0]), cap(0.16, 0.5, [0.55, 1.35, 0]), cap(0.16, 0.6, [-0.52, 1.05, 0]),
    part(tube(0.13, 0.13, 0.5, 8), c, { p: [0.32, 1.1, 0], r: [0, 0, Math.PI / 2] }), part(tube(0.13, 0.13, 0.5, 8), c, { p: [-0.3, 0.8, 0], r: [0, 0, Math.PI / 2] }),
    part(ball(0.13, 8), '#ff5f9e', { p: [0, 2.12, 0] })]);
};
const mesa = (h: number) => () => {
  const parts: THREE.BufferGeometry[] = [];
  const bands = ['#9c3f24', '#c75a2e', '#e07a3f', '#b94f2b', '#f0985a'];
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const t = h / 5;
    const r = 3.4 - i * 0.28 + (i % 2) * 0.18;
    parts.push(part(faceted(tube(r - 0.12, r + 0.1, t, 9)), bands[i]!, { p: [0, y + t / 2, 0], r: [0, i * 0.3, 0] }));
    y += t;
  }
  return merge(parts);
};
const arch = () =>
  merge([
    part(faceted(tube(0.9, 1.3, 5, 7)), '#a8442a', { p: [-3, 2.5, 0] }, '#e2793f'),
    part(faceted(tube(0.8, 1.5, 5, 7)), '#a8442a', { p: [3, 2.5, 0] }, '#e2793f'),
    part(faceted(ring(3, 0.95, 12, Math.PI)), '#d4683a', { p: [0, 4.6, 0] }, '#f2a05f'),
  ]);
const canyonPipe = () => {
  const bands = ['#ffe2ae', '#e8703c', '#ffd08f', '#c94f2f'];
  const parts: THREE.BufferGeometry[] = [];
  let y = -0.62;
  let i = 0;
  while (y > -LEN) {
    const h = [0.9, 0.5, 1.3, 0.35][i % 4]!;
    parts.push(part(faceted(tube(R - 0.06 - (i % 2) * 0.05, R - 0.06 - (i % 2) * 0.05, h, 8)), bands[i % 4]!, { p: [0, y - h / 2, 0], r: [0, Math.PI / 8, 0] }));
    y -= h;
    i += 1;
  }
  parts.push(
    part(faceted(tube(R + 0.16, R + 0.1, 0.62, 8)), '#ffcf8a', { p: [0, -0.31, 0], r: [0, Math.PI / 8, 0] }, '#fff0cc'),
    part(faceted(tube(R + 0.19, R + 0.19, 0.12, 8)), '#1fa5a0', { p: [0, -0.34, 0], r: [0, Math.PI / 8, 0] }),
    part(faceted(tube(R + 0.02, R + 0.02, 0.14, 8)), '#1fa5a0', { p: [0, -1.5, 0], r: [0, Math.PI / 8, 0] }),
  );
  return merge(parts);
};

// ------------------------------------------------------------------ neon city

const tower = (seed: number, w: number, h: number) => ({
  geo: () =>
    merge([
      part(box(w, h, w * 0.8), '#1a1740', { p: [0, h / 2, 0] }, '#35307a'),
      part(box(w * 0.7, 0.5, w * 0.5), '#2a2560', { p: [0, h + 0.25, 0] }),
      part(tube(0.03, 0.03, 1.4, 5), '#6a63b8', { p: [w * 0.2, h + 1, 0] }),
    ]),
  glow: () => {
    const rnd = seeded(seed);
    const parts: THREE.BufferGeometry[] = [];
    const cols = Math.max(2, Math.round(w / 0.42));
    const tones = ['#ffd27a', '#ffd27a', '#7ae7ff', '#ff8ad8'];
    for (let y = 0.6; y < h - 0.3; y += 0.55) {
      for (let c = 0; c < cols; c++) {
        if (rnd() < 0.5) continue;
        parts.push(part(box(0.2, 0.26, 0.02), tones[Math.floor(rnd() * 4)]!, { p: [(c + 0.5) * (w / cols) - w / 2, y, w * 0.4 + 0.01], s: 1 }));
      }
    }
    const neon = rnd() < 0.5 ? '#ff3fa4' : '#27e6ff';
    parts.push(part(box(w + 0.06, 0.07, 0.04), neon, { p: [0, h - 0.05, w * 0.4 + 0.02] }), part(ball(0.07, 6), '#ff4d4d', { p: [w * 0.2, h + 1.7, 0] }));
    return merge(parts);
  },
});
const lamp = {
  geo: () => merge([part(tube(0.04, 0.07, 2.2, 6), '#3a3670', { p: [0, 1.1, 0] }), part(box(0.6, 0.06, 0.1), '#3a3670', { p: [0.25, 2.2, 0] })]),
  glow: () => merge([part(softBox(0.34, 0.08, 0.16, 0.03, 1), '#ffd9a0', { p: [0.4, 2.13, 0] })]),
};
const billboard = {
  geo: () => merge([part(tube(0.06, 0.06, 1.8, 6), '#2b275c', { p: [-0.7, 0.9, 0] }), part(tube(0.06, 0.06, 1.8, 6), '#2b275c', { p: [0.7, 0.9, 0] }), part(softBox(2.4, 1.2, 0.16, 0.06, 1), '#17143a', { p: [0, 2.2, 0] })]),
  glow: () =>
    merge([
      part(ring(0.34, 0.05, 20), '#27e6ff', { p: [-0.55, 2.2, 0.12] }),
      part(cone(0.16, 0.34, 3), '#ffc71f', { p: [-0.05, 2.2, 0.12], r: [0, 0, -Math.PI / 2] }),
      part(box(0.7, 0.08, 0.03), '#ff3fa4', { p: [0.62, 2.4, 0.12] }),
      part(box(0.5, 0.08, 0.03), '#ff3fa4', { p: [0.52, 2.18, 0.12] }),
      part(box(0.62, 0.08, 0.03), '#ff3fa4', { p: [0.58, 1.96, 0.12] }),
    ]),
};
const cityPipe = () =>
  merge([
    part(softBox(R * 2 - 0.1, LEN, R * 2 - 0.1, 0.06, 1), '#2b6fd0', { p: [0, -LEN / 2, 0] }, '#49b8ff'),
    part(softBox(R * 2 + 0.26, 0.5, R * 2 + 0.26, 0.08, 1), '#7a5cff', { p: [0, -0.27, 0] }, '#c9b8ff'),
  ]);
const cityPipeGlow = () => {
  const rnd = seeded(77);
  const parts: THREE.BufferGeometry[] = [];
  for (let y = -1.05; y > -LEN; y -= 0.62) {
    for (let c = 0; c < 3; c++) if (rnd() < 0.68) parts.push(part(box(0.3, 0.32, 0.02), rnd() < 0.8 ? '#ffe9a0' : '#ff9fe0', { p: [(c - 1) * 0.47, y, R - 0.03] }));
  }
  const f = R + 0.14;
  for (const y of [-0.05, -0.5]) {
    parts.push(part(box(f * 2, 0.07, 0.05), '#27e6ff', { p: [0, y, f] }), part(box(0.05, 0.07, f * 2), '#27e6ff', { p: [f, y, 0] }), part(box(0.05, 0.07, f * 2), '#27e6ff', { p: [-f, y, 0] }));
  }
  return merge(parts);
};

// ------------------------------------------------------------------ snow

const snowman = () =>
  merge([
    part(ball(0.5, 12), '#dcecff', { p: [0, 0.42, 0] }, '#ffffff'), part(ball(0.36, 12), '#e6f2ff', { p: [0, 1.05, 0] }, '#ffffff'), part(ball(0.26, 12), '#eef6ff', { p: [0, 1.52, 0] }, '#ffffff'),
    part(cone(0.06, 0.32, 6), '#ff8a1f', { p: [0.1, 1.52, 0.32], r: [Math.PI / 2, 0, -0.4] }),
    part(ball(0.04, 6), '#1b2440', { p: [-0.06, 1.62, 0.24] }), part(ball(0.04, 6), '#1b2440', { p: [0.13, 1.62, 0.22] }),
    part(ring(0.28, 0.07, 14), '#e0344b', { p: [0, 1.3, 0], r: [Math.PI / 2, 0, 0] }),
  ]);
const iceShard = () =>
  merge([
    part(faceted(cone(0.4, 2.2, 5)), '#4db4ee', { p: [0, 1, 0], r: [0, 0, 0.12] }, '#e4f8ff'),
    part(faceted(cone(0.28, 1.4, 5)), '#4db4ee', { p: [0.42, 0.6, 0.1], r: [0, 1, -0.3] }, '#d6f3ff'),
    part(faceted(cone(0.24, 1.1, 5)), '#4db4ee', { p: [-0.4, 0.5, 0.2], r: [0, 2, 0.4] }, '#d6f3ff'),
  ]);
const icePillar = (upper: boolean) => () => {
  const parts = [
    part(faceted(tube(R - 0.08, R - 0.08, LEN, 7)), '#0f5fae', { p: [0, -LEN / 2, 0] }, '#2f9fe6'),
    part(faceted(tube(R + 0.1, R + 0.02, 0.6, 7)), '#3f9fe0', { p: [0, -0.32, 0], r: [0, 0.3, 0] }, '#9fe0ff'),
  ];
  const rnd = seeded(9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    if (upper) parts.push(part(cone(0.1, 0.4 + rnd() * 0.35, 6), '#b8ecff', { p: [Math.cos(a) * 0.72, 0.1 + 0.05, Math.sin(a) * 0.72] }, '#ffffff'));
    else parts.push(part(ball(0.32, 8), '#e3f1ff', { p: [Math.cos(a) * 0.62, -0.06, Math.sin(a) * 0.62], s: [1, 0.45 + rnd() * 0.35, 1] }, '#ffffff'));
  }
  if (!upper) parts.push(part(ball(0.75, 14), '#eef6ff', { p: [0, -0.06, 0], s: [1, 0.26, 1] }, '#ffffff'));
  for (let i = 0; i < 6; i++) parts.push(part(faceted(box(0.12, 1.4 + rnd(), 0.06)), '#c9f1ff', { p: [(rnd() - 0.5) * 0.9, -1.8 - i * 2.4, R - 0.2], r: [0, 0, 0.35] }));
  return merge(parts);
};

// ------------------------------------------------------------------ volcano

const volcanoPeak = {
  geo: () => merge([part(faceted(tube(1.3, 6, 9, 9)), '#2a1218', { p: [0, 4.5, 0] }, '#5c2a2a')]),
  glow: () => {
    const parts = [part(tube(1.2, 1.2, 0.1, 9), '#ff7a1f', { p: [0, 9, 0] })];
    const rnd = seeded(3);
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * 0.7;
      const l = 3 + rnd() * 5;
      // Lay the stream on the slope, then turn it to its place around the cone.
      const stream = box(0.4, l, 0.2).rotateX(-0.481).translate(0, 9 - l * 0.443, 1.3 + l * 0.232).rotateY(Math.PI / 2 - a);
      parts.push(part(stream, '#ff4a12', {}, '#ffb02e'));
    }
    return merge(parts);
  },
};
const basalt = () => {
  const parts: THREE.BufferGeometry[] = [];
  const rnd = seeded(21);
  for (let i = 0; i < 7; i++) {
    const h = 0.5 + rnd() * 1.6;
    parts.push(part(faceted(tube(0.3, 0.3, h, 6)), '#22161f', { p: [Math.cos(i) * 0.5 * (i ? 1 : 0), h / 2, Math.sin(i) * 0.5 * (i ? 1 : 0)] }, '#5a3f4e'));
  }
  return merge(parts);
};
const lavaPool = {
  geo: () => merge([part(ring(0.95, 0.16, 14), '#2a1820', { r: [Math.PI / 2, 0, 0], s: [1.4, 1, 1] }, '#4d2f38')]),
  glow: () => merge([part(tube(0.95, 0.95, 0.06, 18), '#ff5a14', { s: [1.4, 1, 1] }, '#ffa02e')]),
};
const deadTree = () =>
  merge([
    part(tube(0.05, 0.16, 1.8, 6), '#1d1216', { p: [0, 0.9, 0] }),
    part(tube(0.02, 0.07, 1, 5), '#1d1216', { p: [0.35, 1.6, 0], r: [0, 0, -0.8] }),
    part(tube(0.02, 0.06, 0.9, 5), '#1d1216', { p: [-0.3, 1.4, 0], r: [0, 0, 0.9] }),
  ]);
const volcanoPipe = () => {
  const parts: THREE.BufferGeometry[] = [];
  const rnd = seeded(31);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = i === 6 ? 0 : 0.5;
    const top = -rnd() * 0.22;
    parts.push(part(faceted(tube(0.31, 0.31, LEN, 6)), '#4a3040', { p: [Math.cos(a) * r, top - LEN / 2, Math.sin(a) * r] }, '#8f6678'));
  }
  parts.push(part(faceted(tube(R + 0.12, R + 0.06, 0.4, 6)), '#5c3c4c', { p: [0, -0.62, 0], r: [0, Math.PI / 6, 0] }, '#b08898'));
  return merge(parts);
};
const volcanoPipeGlow = () => {
  const parts = [part(faceted(tube(R + 0.14, R + 0.14, 0.09, 6)), '#ff6a1f', { p: [0, -0.62, 0], r: [0, Math.PI / 6, 0] })];
  const rnd = seeded(12);
  for (let i = 0; i < 16; i++) {
    const y = -1.4 - i * 1.4;
    const x = (rnd() - 0.5) * 0.9;
    parts.push(part(box(0.07, 0.9, 0.05), '#ff4a12', { p: [x, y, 0.74 - Math.abs(x) * 0.18], r: [0, 0, 0.5] }, '#ffb02e'));
    parts.push(part(box(0.06, 0.6, 0.05), '#ff5a14', { p: [x + 0.14, y - 0.5, 0.74 - Math.abs(x) * 0.18], r: [0, 0, -0.6] }, '#ffc04a'));
  }
  return merge(parts);
};

// ------------------------------------------------------------------ orbit

const crystal = {
  geo: () => merge([part(rock(0.4), '#4a4470', { p: [0, 0.1, 0], s: [1.4, 0.6, 1.2] }, '#8a80c0')]),
  glow: () => merge([
    part(faceted(cone(0.2, 1.3, 5)), '#8a4dff', { p: [0, 0.8, 0] }, '#e0b8ff'), part(faceted(cone(0.15, 0.9, 5)), '#5a6dff', { p: [0.3, 0.55, 0.1], r: [0, 0, -0.4] }, '#b8d4ff'),
    part(faceted(cone(0.13, 0.7, 5)), '#c44dff', { p: [-0.28, 0.5, 0], r: [0, 0, 0.4] }, '#ffc8ff'),
  ]),
};
const crater = () => merge([part(ring(0.9, 0.22, 16), '#565080', { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.8] }, '#9c94cf'), part(tube(0.8, 0.8, 0.04, 16), '#3d3862', { p: [0, 0.02, 0] })]);
const dome = {
  geo: () => merge([part(tube(1.5, 1.6, 0.35, 20), '#c9cfe6', { p: [0, 0.17, 0] }, '#ffffff'), part(ball(1.35, 18), '#5a7ad0', { p: [0, 0.3, 0], s: [1, 0.85, 1] }, '#bfe0ff'), part(tube(0.04, 0.04, 1.2, 5), '#c9cfe6', { p: [0, 1.9, 0] })]),
  glow: () => merge([part(ring(1.52, 0.05, 28), '#27e6ff', { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0] }), part(ball(0.08, 6), '#ff5f9e', { p: [0, 2.5, 0] })]),
};
const asteroid = () => merge([part(rock(1, 1), '#4b4670', { s: [1.3, 0.9, 1] }, '#a59cd6')]);
const planet = () => merge([part(ball(5, 32), '#e0609a', {}, '#ffc48a'), part(ring(8, 0.5, 60), '#ffd9b0', { r: [1.25, 0.25, 0], s: [1, 1, 0.12] }), part(ring(6.9, 0.3, 60), '#c98ae0', { r: [1.25, 0.25, 0], s: [1, 1, 0.12] })]);
const moon = () => merge([part(ball(2.4, 24), '#6d7bd0', {}, '#c9e4ff')]);
const orbitPipe = () => {
  const parts = [part(tube(R - 0.16, R - 0.16, LEN, 24), '#8d95b8', { p: [0, -LEN / 2, 0] }, '#eef1ff'), part(tube(R + 0.12, R + 0.02, 0.5, 24), '#c3cae4', { p: [0, -0.3, 0] }, '#ffffff')];
  for (let y = -2; y > -LEN; y -= 2.1) parts.push(part(tube(R - 0.02, R - 0.02, 0.8, 24), '#5b5f8c', { p: [0, y, 0] }, '#8f94c9'));
  return merge(parts);
};
const orbitPipeGlow = () => {
  const parts = [part(ring(R + 0.1, 0.06, 36), '#c46bff', { p: [0, -0.1, 0], r: [Math.PI / 2, 0, 0] })];
  for (let y = -2; y > -LEN; y -= 2.1) parts.push(part(ring(R, 0.035, 30), '#5de1ff', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  return merge(parts);
};

// ------------------------------------------------------------------ the six worlds

export const WORLDS: World[] = [
  {
    mood: {
      sky: ['#2a8cf0', '#74c8ff', '#fff2cf'], sun: '#fff4c2', sunPos: [0.42, 0.44, -1], sunSize: 0.05, stars: 0, aurora: 0,
      fog: '#cfeaff', fogNear: 45, fogFar: 150, light: '#fff0d0', lightPower: 3.1, ambientSky: '#a8dcff', ambientGround: '#7fbf5a', ambientPower: 1.4, bloom: 0.07,
      cloud: '#ffffff', clouds: 1, ground: '#6fd04f', groundB: '#5fc244', lip: '#8ae65f', soil: '#a8643a', soilB: '#84482a', weather: 'pollen',
    },
    props: [
      { geo: roundTree('#8a5a34', '#2f9e4a', '#8fe35f'), count: 16, z: [-4, -15], scale: [0.8, 1.35] },
      { geo: roundTree('#7a4a2c', '#e58a2f', '#ffd76a'), count: 5, z: [-6, -17], scale: [0.8, 1.2] },
      { geo: flowers(4), count: 14, z: [2.9, -4], scale: [0.8, 1.2] },
      { geo: fence, count: 6, z: [-2.6, -2.9], scale: [0.9, 0.9] },
      { geo: stones('#8b93a8', '#dfe5f0'), count: 6, z: [2.4, -7], scale: [0.5, 0.9] },
      { geo: cottage, count: 3, z: [-9, -16], scale: [1.1, 1.5] },
      { geo: windmill, count: 2, z: [-16, -22], scale: [1.4, 1.8] },
      { geo: hill('#3fae4e', '#93e07a'), count: 9, z: [-24, -44], scale: [0.7, 1.3], far: true },
      { geo: peak('#5f8fc4', '#a9d2f2', '#ffffff', 0.7), count: 8, z: [-75, -100], scale: [1.6, 2.6], far: true },
    ],
    gate: { lower: meadowPipe, debris: ['#2fcf6a', '#12964a'], rough: 0.28, metal: 0 },
  },
  {
    mood: {
      sky: ['#5a2f8f', '#ff7a4f', '#ffd98a'], sun: '#ffe0a0', sunPos: [0.2, 0.2, -1], sunSize: 0.1, stars: 0, aurora: 0,
      fog: '#ffb27a', fogNear: 38, fogFar: 135, light: '#ffc890', lightPower: 3.2, ambientSky: '#ff9f8a', ambientGround: '#b8613a', ambientPower: 1.35, bloom: 0.32,
      cloud: '#ffc3a0', clouds: 0.7, ground: '#e8a159', groundB: '#dd9049', lip: '#f7bd74', soil: '#b8532f', soilB: '#8c3822', weather: 'dust',
    },
    props: [
      { geo: cactus, count: 12, z: [-3.4, -13], scale: [0.8, 1.4] },
      { geo: stones('#a34a2a', '#f0a067'), count: 14, z: [2.8, -10], scale: [0.5, 1.2] },
      { geo: mesa(5), count: 7, z: [-20, -38], scale: [0.8, 1.4], far: true },
      { geo: mesa(8), count: 7, z: [-50, -80], scale: [1.4, 2.4], far: true },
      { geo: arch, count: 2, z: [-15, -20], scale: [0.9, 1.2] },
    ],
    gate: { lower: canyonPipe, debris: ['#ffe2ae', '#e8703c'], rough: 0.85, metal: 0 },
  },
  {
    mood: {
      sky: ['#0b0a2e', '#3a1f7a', '#ff5fa8'], sun: '#ffd0f0', sunPos: [-0.32, 0.46, -1], sunSize: 0.045, stars: 0.7, aurora: 0,
      fog: '#7a3a9c', fogNear: 34, fogFar: 98, light: '#b8a8ff', lightPower: 2.1, ambientSky: '#6a5fe0', ambientGround: '#d0408f', ambientPower: 1.5, bloom: 0.5,
      cloud: '#7a4fc0', clouds: 0.4, ground: '#3a3478', groundB: '#322c6a', lip: '#5b53b0', soil: '#231f52', soilB: '#17143a', weather: 'rain',
    },
    props: [
      { ...tower(1, 2.2, 5), count: 7, z: [-17, -24], scale: [0.8, 1.1], far: true },
      { ...tower(2, 1.8, 7), count: 9, z: [-26, -36], scale: [0.9, 1.2], far: true },
      { ...tower(3, 3, 10), count: 12, z: [-40, -58], scale: [1, 1.5], far: true },
      { ...tower(4, 3.4, 13), count: 10, z: [-62, -84], scale: [1.4, 2], far: true },
      { ...lamp, count: 7, z: [-2.6, -2.8], scale: [1, 1] },
      { ...billboard, count: 3, z: [-4.5, -6], scale: [0.9, 1.1] },
    ],
    gate: { lower: cityPipe, glow: cityPipeGlow, debris: ['#3a8fe8', '#c9b8ff'], rough: 0.4, metal: 0.3 },
  },
  {
    mood: {
      sky: ['#123a78', '#3f97d6', '#ffe6d8'], sun: '#ffffff', sunPos: [-0.4, 0.3, -1], sunSize: 0.05, stars: 0.15, aurora: 1,
      fog: '#b8d8f0', fogNear: 40, fogFar: 135, light: '#fff0dc', lightPower: 2.3, ambientSky: '#8cc4f5', ambientGround: '#a8c0e8', ambientPower: 1.25, bloom: 0.14,
      cloud: '#f3faff', clouds: 0.9, ground: '#eef6ff', groundB: '#dfecfb', lip: '#ffffff', soil: '#7fa8cc', soilB: '#527ba6', weather: 'snow',
    },
    props: [
      { geo: pine('#5a3d2c', '#1f6d5a', '#3aa07a', '#ffffff'), count: 24, z: [-3.8, -18], scale: [0.75, 1.5] },
      { geo: snowman, count: 3, z: [-2.6, -4], scale: [0.9, 1.1] },
      { geo: iceShard, count: 9, z: [2.7, -9], scale: [0.4, 1.1] },
      { geo: hill('#b8d6f0', '#ffffff'), count: 8, z: [-24, -40], scale: [0.7, 1.2], far: true },
      { geo: peak('#4f7fae', '#8fbbe0', '#ffffff', 0.42), count: 12, z: [-48, -90], scale: [1.4, 2.8], far: true },
    ],
    gate: { lower: icePillar(false), upper: icePillar(true), debris: ['#8fdcff', '#e8faff'], rough: 0.18, metal: 0.05 },
  },
  {
    mood: {
      sky: ['#2a0f2c', '#8a2030', '#ff8a35'], sun: '#ff9a4a', sunPos: [0.34, 0.12, -1], sunSize: 0.0, stars: 0.1, aurora: 0,
      fog: '#a83a24', fogNear: 34, fogFar: 125, light: '#ffc8a8', lightPower: 3.2, ambientSky: '#d0708a', ambientGround: '#ff7a3f', ambientPower: 1.9, bloom: 0.65,
      cloud: '#4a2530', clouds: 0.8, ground: '#6a4552', groundB: '#5d3b48', lip: '#966474', soil: '#33202a', soilB: '#ff5a1a', weather: 'embers',
    },
    props: [
      { geo: basalt, count: 14, z: [-3.4, -14], scale: [0.7, 1.6] },
      { ...lavaPool, count: 8, z: [-1.6, -9], scale: [0.6, 1.2], y: [0.03, 0.03] },
      { geo: deadTree, count: 9, z: [-3.4, -12], scale: [0.8, 1.6] },
      { geo: stones('#2a1a22', '#6a4854'), count: 8, z: [2.7, -6], scale: [0.5, 0.9] },
      { ...volcanoPeak, count: 5, z: [-34, -60], scale: [0.9, 1.6], far: true },
      { geo: peak('#2a141c', '#5a2a30'), count: 9, z: [-62, -90], scale: [1.4, 2.4], far: true },
    ],
    gate: { lower: volcanoPipe, glow: volcanoPipeGlow, debris: ['#6d4a58', '#ff6a1f'], rough: 0.8, metal: 0 },
  },
  {
    mood: {
      sky: ['#05041a', '#1c1250', '#6a3fb0'], sun: '#ffffff', sunPos: [0.45, 0.86, -1], sunSize: 0.018, stars: 1, aurora: 0.35,
      fog: '#2a1c66', fogNear: 45, fogFar: 190, light: '#fff2ff', lightPower: 2.9, ambientSky: '#7a6cf0', ambientGround: '#a04fd0', ambientPower: 1.25, bloom: 0.6,
      cloud: '#8a6be0', clouds: 0, ground: '#857cb8', groundB: '#786fac', lip: '#aaa1dc', soil: '#5a5290', soilB: '#3d376a', weather: 'stardust',
    },
    props: [
      { ...crystal, count: 14, z: [-3, -13], scale: [0.7, 1.6] },
      { geo: crater, count: 9, z: [2.2, -10], scale: [0.5, 1.4] },
      { ...dome, count: 3, z: [-6, -12], scale: [0.9, 1.4] },
      { geo: asteroid, count: 12, z: [-16, -45], scale: [0.4, 1.7], y: [5, 20], spin: true, far: true },
      { geo: peak('#4a4280', '#8f84d0'), count: 8, z: [-40, -70], scale: [0.7, 1.3], far: true },
      { geo: planet, count: 1, z: [-95, -95], scale: [2.1, 2.1], y: [30, 30], far: true },
      { geo: moon, count: 1, z: [-80, -80], scale: [1.4, 1.4], y: [42, 42], far: true },
    ],
    gate: { lower: orbitPipe, glow: orbitPipeGlow, debris: ['#eef1ff', '#c46bff'], rough: 0.3, metal: 0.35 },
  },
];
