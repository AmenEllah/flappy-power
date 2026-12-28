/** Simulation constants. Lengths are the original game's pixels; time is 60 Hz ticks. y points down. */
export const SIM_VERSION = 1;
export const TICK_MS = 1000 / 60;

export const GROUND_Y = 524;
export const BIRD_R = 15;
export const HIT_PAD = 6;
export const START_Y = 250;

export const GRAVITY = 0.42;
export const FLAP = -7.55;
export const HOLD_BOOST = -0.23;
export const HOLD_TICKS = 12;
export const MAX_FALL = 9.2;
export const BUFFER_TICKS = 8;
export const COOLDOWN_TICKS = 7;

export const PIPE_W = 64;
export const BASE_GAP = 162;
export const MIN_GAP = 104;
export const BASE_SPEED = 2.22;
export const SPEED_RANGE = 1.42;
export const SPAWN_AHEAD = 1250;
export const FIRST_GATE = 420;

export const GATES_PER_STAGE = 14;
export const NEAR_MISS = 12;

export const POWER_MAX = 100;
export const POWER_GATE = 5;
export const POWER_NEAR = 12;
export const POWER_ORB = 10;
export const POWER_COIN = 1;
export const POWER_CELL = 34;
export const DASH_TICKS = 45;
export const DASH_SPEED = 2.8;

export const BOSS_RX = 225;
export const BOSS_R = 44;
export const LUNGE_OUT = 14;
export const LUNGE_BACK = 22;

export const REVIVE_COST = 50;

export type DifficultyId = 'chill' | 'classic' | 'insane';
export const DIFFICULTIES: Record<
  DifficultyId,
  { label: string; blurb: string; speed: number; gap: number; motion: number; coinMult: number }
> = {
  chill: { label: 'Chill', blurb: 'Wide gaps, gentle speed', speed: 0.85, gap: 26, motion: 0.6, coinMult: 1 },
  classic: { label: 'Classic', blurb: 'The real thing', speed: 1, gap: 0, motion: 1, coinMult: 1 },
  insane: { label: 'Insane', blurb: 'Fast, tight, double coins', speed: 1.15, gap: -12, motion: 1.25, coinMult: 2 },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

export type PowerId = 'shield' | 'slow' | 'bonus' | 'shrink' | 'magnet' | 'ghost' | 'double' | 'rocket';
export const POWERUPS: Record<PowerId, { label: string; blurb: string; color: string; ticks: number; weight: number }> = {
  shield: { label: 'Shield', blurb: 'Survives one hit', color: '#38bdf8', ticks: 600, weight: 18 },
  slow: { label: 'Slow time', blurb: 'The whole world slows down', color: '#a78bfa', ticks: 240, weight: 13 },
  bonus: { label: 'Bonus', blurb: 'Three points, times your combo', color: '#ffc21a', ticks: 0, weight: 14 },
  shrink: { label: 'Shrink', blurb: 'Tiny bird, easy gaps', color: '#5ad36f', ticks: 420, weight: 14 },
  magnet: { label: 'Magnet', blurb: 'Pulls coins to you', color: '#f062d8', ticks: 480, weight: 14 },
  ghost: { label: 'Ghost', blurb: 'Fly straight through pipes', color: '#dfe9ff', ticks: 240, weight: 9 },
  double: { label: 'Double', blurb: 'Every point counts twice', color: '#ff8a1f', ticks: 540, weight: 10 },
  rocket: { label: 'Rocket', blurb: 'Blast through everything', color: '#ff4d4d', ticks: 150, weight: 6 },
};
export const POWER_IDS = Object.keys(POWERUPS) as PowerId[];

export type GateKind = 'pipe' | 'mover' | 'crusher' | 'stairs' | 'spinner';

export interface BiomeRules {
  name: string;
  /** Obstacle weights the first time through; later loops mix everything. */
  kinds: Partial<Record<GateKind, number>>;
  /** Chance of a leaping fireball between two gates. */
  lava: number;
  gravity: number;
  hint: string;
}
export const BIOMES: BiomeRules[] = [
  { name: 'Meadow', kinds: { pipe: 1 }, lava: 0, gravity: 1, hint: '' },
  { name: 'Canyon', kinds: { pipe: 1, mover: 2 }, lava: 0, gravity: 1, hint: 'These ones move' },
  { name: 'Neon City', kinds: { pipe: 1, crusher: 2 }, lava: 0, gravity: 1, hint: 'Gaps open and close' },
  { name: 'Snow Peaks', kinds: { pipe: 1, stairs: 2 }, lava: 0, gravity: 1, hint: 'Two in a row' },
  { name: 'Volcano', kinds: { pipe: 2, mover: 1 }, lava: 0.6, gravity: 1, hint: 'Watch the fireballs' },
  { name: 'Orbit', kinds: { pipe: 1, spinner: 2 }, lava: 0, gravity: 0.88, hint: 'Low gravity, spinning gates' },
];

export interface Upgrades {
  /** Longer power-ups. */
  duration: number;
  /** Longer dash. */
  dash: number;
  /** Always-on coin pull. */
  pull: number;
  /** Start with some power. */
  charge: number;
}
export const NO_UPGRADES: Upgrades = { duration: 0, dash: 0, pull: 0, charge: 0 };
export const MAX_UPGRADE = 5;
