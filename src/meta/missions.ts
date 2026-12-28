import type { RunStats } from '../core/sim';

export interface Mission { id: string; target: number; progress: number; reward: number }

/** Everything a mission can measure about the run in progress. */
export interface RunView extends RunStats { score: number }

interface Template {
  id: string;
  label: (n: number) => string;
  /** `total` adds up over many runs; `run` must happen in one. */
  kind: 'total' | 'run';
  tiers: number[];
  read: (r: RunView) => number;
}
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const TEMPLATES: Template[] = [
  { id: 'gates', kind: 'total', tiers: [20, 50, 100, 200, 400], label: (n) => `Pass ${s(n, 'gate')}`, read: (r) => r.gates },
  { id: 'gatesRun', kind: 'run', tiers: [6, 14, 24, 36, 56], label: (n) => `Pass ${s(n, 'gate')} in one run`, read: (r) => r.gates },
  { id: 'score', kind: 'run', tiers: [10, 35, 80, 150, 300], label: (n) => `Score ${n} in one run`, read: (r) => r.score },
  { id: 'near', kind: 'total', tiers: [5, 12, 25, 50, 90], label: (n) => `Skim past ${s(n, 'pipe edge')}`, read: (r) => r.near },
  { id: 'nearRun', kind: 'run', tiers: [2, 4, 6, 9, 13], label: (n) => `Skim ${s(n, 'pipe edge')} in one run`, read: (r) => r.near },
  { id: 'coins', kind: 'total', tiers: [30, 80, 160, 320, 600], label: (n) => `Collect ${s(n, 'coin')}`, read: (r) => r.coins },
  { id: 'coinsRun', kind: 'run', tiers: [12, 25, 45, 70, 110], label: (n) => `Collect ${s(n, 'coin')} in one run`, read: (r) => r.coins },
  { id: 'dash', kind: 'total', tiers: [2, 5, 10, 18, 30], label: (n) => `Use your dash ${n === 1 ? 'once' : `${n} times`}`, read: (r) => r.dashes },
  { id: 'smash', kind: 'total', tiers: [3, 8, 16, 30, 60], label: (n) => `Smash ${s(n, 'pipe')}`, read: (r) => r.smashed },
  { id: 'boss', kind: 'total', tiers: [1, 3, 6, 10, 18], label: (n) => `Beat ${s(n, 'boss', 'bosses')}`, read: (r) => r.bosses },
  { id: 'orbs', kind: 'total', tiers: [4, 10, 20, 40, 70], label: (n) => `Grab ${s(n, 'power-up')}`, read: (r) => r.orbs },
  { id: 'types', kind: 'run', tiers: [2, 3, 4, 5, 6], label: (n) => `Grab ${n} different power-ups in one run`, read: (r) => r.powerTypes.length },
  { id: 'combo', kind: 'run', tiers: [8, 16, 28, 44, 65], label: (n) => `Reach a ${n} combo`, read: (r) => r.maxCombo },
  { id: 'saves', kind: 'total', tiers: [1, 3, 5, 9, 15], label: (n) => `Let a shield save you ${n === 1 ? 'once' : `${n} times`}`, read: (r) => r.shieldSaves },
];
const template = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]!;

export function newMission(current: Mission[], done: number, random: () => number = Math.random): Mission {
  const base = (id: string) => id.replace('Run', '');
  const taken = new Set(current.map((m) => base(m.id)));
  const tier = Math.min(4, Math.floor(done / 4));
  // Bosses only turn up once the player has the hang of it.
  const pool = TEMPLATES.filter((t) => !taken.has(base(t.id)) && !(done < 3 && (t.id === 'boss' || t.id === 'saves')));
  const t = pool[Math.floor(random() * pool.length)]!;
  return { id: t.id, target: t.tiers[tier]!, progress: 0, reward: 25 + tier * 20 };
}

export const missionLabel = (m: Mission) => template(m.id).label(m.target);

/** Progress including the run being played now. */
export function missionProgress(m: Mission, run: RunView | null): number {
  if (!run) return Math.min(m.target, m.progress);
  const t = template(m.id);
  return Math.min(m.target, t.kind === 'total' ? m.progress + t.read(run) : Math.max(m.progress, t.read(run)));
}
export const missionMet = (m: Mission, run: RunView | null) => missionProgress(m, run) >= m.target;

/** How far the finished run got, for the results card. One-run missions show that run's attempt. */
export const missionReached = (m: Mission, run: RunView) => (template(m.id).kind === 'total' ? missionProgress(m, null) : missionProgress(m, run));

/** After a run: keep running totals, forget one-run attempts that fell short. */
export function settleMission(m: Mission, run: RunView): void {
  const t = template(m.id);
  if (missionMet(m, run)) m.progress = m.target;
  else if (t.kind === 'total') m.progress += t.read(run);
}
