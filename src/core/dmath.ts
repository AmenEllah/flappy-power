/**
 * Deterministic maths for the simulation.
 *
 * Math.sin may differ in the last bits between browsers, which would make a replayed run drift.
 * These helpers only use + - * / and Math.floor, which IEEE 754 defines exactly.
 */
export const TAU = 6.283185307179586;
const PI = 3.141592653589793;

export function dsin(x: number): number {
  let t = x - Math.floor(x / TAU) * TAU;
  let sign = 1;
  if (t > PI) {
    t -= PI;
    sign = -1;
  }
  if (t > PI / 2) t = PI - t;
  const t2 = t * t;
  return sign * t * (1 - (t2 / 6) * (1 - (t2 / 20) * (1 - (t2 / 42) * (1 - t2 / 72))));
}
export const dcos = (x: number) => dsin(x + PI / 2);

export const clamp = (n: number, lo: number, hi: number) => (n < lo ? lo : n > hi ? hi : n);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix a seed with an index so every gate has its own independent random stream. */
export function hash2(seed: number, n: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return h | 0;
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}
