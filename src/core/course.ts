import {
  BASE_GAP, BIOMES, DIFFICULTIES, type DifficultyId, GATES_PER_STAGE, type GateKind, GROUND_Y, MIN_GAP,
  POWERUPS, POWER_IDS, type PowerId,
} from './config';
import { clamp, hash2, lerp, mulberry32, type Rng, TAU } from './dmath';

/** What gate number `index` looks like. Depends only on the seed, difficulty and index. */
export interface GateSpec {
  index: number;
  kind: GateKind;
  gapY: number;
  gap: number;
  amp: number;
  phase: number;
  rate: number;
  /** Vertical step to the second column of a staircase. */
  step: number;
  /** Distance to the next gate. */
  spacing: number;
  orb: { type: PowerId; dy: number } | null;
  coins: number;
  coinArc: number;
  lava: { phase: number; height: number } | null;
}

/** 0 at the start, 1 after 65 gates, then creeping up to 1.8. */
export function difficultyAt(gate: number): number {
  return gate <= 65 ? gate / 65 : Math.min(1.8, 1 + (gate - 65) * 0.004);
}

const MARGIN = 54;

function pick<T extends string>(rng: Rng, weights: Partial<Record<T, number>>): T {
  const entries = Object.entries(weights) as [T, number][];
  let total = 0;
  for (const [, w] of entries) total += w;
  let roll = rng() * total;
  for (const [k, w] of entries) {
    roll -= w;
    if (roll < 0) return k;
  }
  return entries[0]![0];
}

const ORB_WEIGHTS = Object.fromEntries(POWER_IDS.map((id) => [id, POWERUPS[id].weight])) as Record<PowerId, number>;
const LATE_KINDS: Record<GateKind, number> = { pipe: 1, mover: 2, crusher: 2, stairs: 2, spinner: 2 };

export function gateSpec(seed: number, index: number, difficulty: DifficultyId): GateSpec {
  const rng = mulberry32(hash2(seed, index));
  const diff = DIFFICULTIES[difficulty];
  const d = difficultyAt(index);
  const stage = Math.floor(index / GATES_PER_STAGE);
  const inStage = index % GATES_PER_STAGE;
  const biome = BIOMES[stage % BIOMES.length]!;
  const loop = Math.floor(stage / BIOMES.length);

  // The first gate of a world is always a plain pipe, so nobody dies to the scenery changing.
  const kind: GateKind = inStage === 0 ? 'pipe' : pick(rng, loop > 0 ? LATE_KINDS : biome.kinds);
  let gap = Math.max(MIN_GAP, BASE_GAP - Math.min(d, 1) * 34 - Math.min(loop, 3) * 3 + diff.gap);
  let amp = 0;
  let step = 0;
  const phase = rng() * TAU;
  let rate = 0;
  const a = rng();
  const b = rng();
  switch (kind) {
    case 'mover':
      amp = lerp(20, 40, a) * diff.motion;
      rate = lerp(0.022, 0.036, b);
      break;
    case 'crusher':
      gap += 24;
      amp = Math.min(gap - MIN_GAP, lerp(26, 38, a) * diff.motion);
      rate = lerp(0.03, 0.045, b);
      break;
    case 'stairs':
      gap += 22;
      step = (b < 0.5 ? -1 : 1) * lerp(28, 48, a) * diff.motion;
      break;
    case 'spinner':
      gap += 124;
      rate = (b < 0.5 ? -1 : 1) * lerp(0.022, 0.032, a) * diff.motion;
      break;
  }

  // A moving pipe must stay on screen at both ends of its travel.
  const reach = gap / 2 + (kind === 'mover' ? amp : 0) + Math.abs(step) / 2;
  const top = MARGIN + reach;
  const bottom = GROUND_Y - MARGIN - reach;
  let gapY = lerp(top, Math.max(top, bottom), rng());
  if (index === 0) gapY = clamp(gapY, 200, 310);

  const orbRoll = rng();
  const orbType = pick(rng, ORB_WEIGHTS);
  const orbDy = (rng() - 0.5) * gap * 0.5;
  const coinRoll = rng();
  const coinCount = 4 + Math.floor(rng() * 3);
  const coinArc = (rng() - 0.5) * 60;
  const lavaRoll = rng();
  const lavaPhase = rng();
  const lavaHeight = lerp(200, 330, rng());
  const hasOrb = orbRoll < 0.3 && kind !== 'spinner' && index > 1;
  const lavaChance = loop > 0 ? 0.2 : biome.lava;
  const hasLava = inStage > 0 && inStage < GATES_PER_STAGE - 1 && lavaRoll < lavaChance;

  return {
    index, kind, gapY, gap, amp, phase, rate, step,
    spacing: 218 + 66 * Math.min(d, 1.5) + (kind === 'stairs' ? 96 : kind === 'spinner' ? 40 : 0),
    orb: hasOrb ? { type: orbType, dy: orbDy } : null,
    coins: !hasOrb && !hasLava && coinRoll < 0.55 && inStage < GATES_PER_STAGE - 1 ? coinCount : 0,
    coinArc,
    lava: hasLava ? { phase: lavaPhase, height: lavaHeight } : null,
  };
}
