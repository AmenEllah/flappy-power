import type { DifficultyId } from '../core/config';
import type { RunView } from './missions';
import type { Save } from './save';
import { SKINS } from './cosmetics';

export interface AchievementView { save: Save; run: RunView | null; difficulty: DifficultyId; stage: number }
export interface Achievement {
  id: string;
  name: string;
  goal: string;
  coins: number;
  /** Current value and target; done when value reaches target. */
  read: (v: AchievementView) => [number, number];
}
const run = (v: AchievementView, f: (r: RunView) => number) => (v.run ? f(v.run) : 0);

/** The first group keeps its version 1 ids, so earned ones stay earned. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first10', name: 'Double digits', goal: 'Score 10', coins: 20, read: (v) => [Math.max(v.save.best, run(v, (r) => r.score)), 10] },
  { id: 'first50', name: 'High flyer', goal: 'Score 50', coins: 50, read: (v) => [Math.max(v.save.best, run(v, (r) => r.score)), 50] },
  { id: 'score200', name: 'Stratosphere', goal: 'Score 200', coins: 150, read: (v) => [Math.max(v.save.best, run(v, (r) => r.score)), 200] },
  { id: 'pipes100', name: 'Centurion', goal: 'Pass 100 gates', coins: 40, read: (v) => [v.save.life.gates, 100] },
  { id: 'pipes1000', name: 'Pipe dream', goal: 'Pass 1,000 gates', coins: 200, read: (v) => [v.save.life.gates, 1000] },
  { id: 'combo10', name: 'Combo king', goal: 'Reach a 10 combo', coins: 20, read: (v) => [run(v, (r) => r.maxCombo), 10] },
  { id: 'mult5', name: 'Maxed out', goal: 'Reach the ×5 multiplier', coins: 100, read: (v) => [run(v, (r) => r.maxMult), 5] },
  { id: 'allPowers', name: 'Collector', goal: 'Grab 6 different power-ups in one run', coins: 80, read: (v) => [run(v, (r) => r.powerTypes.length), 6] },
  { id: 'frugal', name: 'Minimalist', goal: 'Score 10 with 25 flaps or fewer', coins: 60, read: (v) => [run(v, (r) => (r.flaps <= 25 ? Math.min(r.score, 10) : 0)), 10] },
  { id: 'coins200', name: 'Coin collector', goal: 'Collect 200 coins', coins: 30, read: (v) => [v.save.life.coins, 200] },
  { id: 'rich', name: 'Dragon hoard', goal: 'Collect 2,000 coins', coins: 200, read: (v) => [v.save.life.coins, 2000] },
  { id: 'nightOwl', name: 'Night owl', goal: 'Reach Neon City', coins: 60, read: (v) => [v.stage, 2] },
  { id: 'orbit', name: 'Escape velocity', goal: 'Reach Orbit', coins: 200, read: (v) => [v.stage, 5] },
  { id: 'lap', name: 'Round the world', goal: 'Beat all six bosses in one run', coins: 500, read: (v) => [run(v, (r) => r.bosses), 6] },
  { id: 'boss1', name: 'Giant slayer', goal: 'Beat a boss', coins: 40, read: (v) => [v.save.life.bosses, 1] },
  { id: 'boss25', name: 'Boss of bosses', goal: 'Beat 25 bosses', coins: 200, read: (v) => [v.save.life.bosses, 25] },
  { id: 'smash50', name: 'Demolition', goal: 'Smash 50 pipes', coins: 80, read: (v) => [v.save.life.smashed, 50] },
  { id: 'near50', name: 'Too close', goal: 'Skim 50 pipe edges', coins: 60, read: (v) => [v.save.life.near, 50] },
  { id: 'shieldSave', name: 'Close call', goal: 'Let shields save you 5 times', coins: 40, read: (v) => [v.save.life.shieldSaves, 5] },
  { id: 'revive1', name: 'Rise again', goal: 'Come back from a crash', coins: 20, read: (v) => [v.save.life.revives, 1] },
  { id: 'runs50', name: 'Dedicated', goal: 'Fly 50 runs', coins: 60, read: (v) => [v.save.life.runs, 50] },
  { id: 'insane1', name: 'Daredevil', goal: 'Score 10 on Insane', coins: 80, read: (v) => [Math.max(v.save.bestBy.insane, v.difficulty === 'insane' ? run(v, (r) => r.score) : 0), 10] },
  { id: 'daily1', name: 'Daily flyer', goal: 'Fly a daily course', coins: 20, read: (v) => [v.save.streak.count, 1] },
  { id: 'streak7', name: 'Creature of habit', goal: 'Fly the daily 7 days in a row', coins: 250, read: (v) => [v.save.streak.count, 7] },
  { id: 'rival', name: 'Friendly rival', goal: 'Beat a challenge ghost', coins: 80, read: (v) => [v.save.life.challengesWon, 1] },
  { id: 'aviary', name: 'Full aviary', goal: 'Own every bird', coins: 500, read: (v) => [SKINS.filter((k) => ('score' in k.unlock ? v.save.best >= k.unlock.score : v.save.owned.includes(`skin:${k.id}`))).length, SKINS.length] },
];

export function claimAchievements(v: AchievementView): Achievement[] {
  const won: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (v.save.achievements.includes(a.id)) continue;
    const [now, goal] = a.read(v);
    if (now < goal) continue;
    v.save.achievements.push(a.id);
    v.save.coins += a.coins;
    won.push(a);
  }
  return won;
}
