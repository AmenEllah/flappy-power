import type { Sim } from '../core/sim';
import { encodeReplay, replayOf } from '../core/replay';
import { type Achievement, claimAchievements } from './achievements';
import { SKINS, type Skin } from './cosmetics';
import { countDailyTry, openDaily } from './daily';
import { type Mission, missionLabel, missionMet, newMission, type RunView, settleMission } from './missions';
import type { Lifetime, Save } from './save';

export type Mode = { kind: 'free' } | { kind: 'daily'; key: string } | { kind: 'challenge'; target: number };

export interface RunResult {
  score: number;
  best: number;
  newBest: boolean;
  coins: number;
  missions: { label: string; reward: number }[];
  achievements: Achievement[];
  birds: Skin[];
  challengeWon: boolean;
}

export const runView = (sim: Sim): RunView => ({ ...sim.stats, score: sim.score });

/**
 * Pays one run into the save. A run can be settled twice (crash, revive, crash again),
 * so it remembers what it has already paid.
 */
export class RunLedger {
  private paid: Partial<Record<keyof Lifetime, number>> = {};
  private paidCoins = 0;
  private first = true;
  private doneMissions = new Set<Mission>();
  private readonly startMissions: Mission[];
  private readonly startBest: number;
  private readonly bases: number[];

  constructor(private readonly save: Save, private readonly sim: Sim, private readonly mode: Mode) {
    this.startMissions = [...save.missions];
    this.bases = this.startMissions.map((m) => m.progress);
    this.startBest = mode.kind === 'daily' ? openDaily(save, mode.key).best : save.bestBy[sim.difficulty];
  }

  /** Missions that have just been completed, for a message during the run. */
  freshMissions(): Mission[] {
    const view = runView(this.sim);
    const out = this.startMissions.filter((m) => !this.doneMissions.has(m) && missionMet(m, view));
    for (const m of out) this.doneMissions.add(m);
    return out;
  }

  settle(): RunResult {
    const { save, sim, mode } = this;
    const { stats } = sim;
    const view = runView(sim);
    const totals: Partial<Record<keyof Lifetime, number>> = {
      gates: stats.gates, near: stats.near, coins: stats.coins, orbs: stats.orbs, smashed: stats.smashed, dashes: stats.dashes,
      bosses: stats.bosses, shieldSaves: stats.shieldSaves, revives: stats.revives, ticks: sim.tick,
    };
    for (const [k, v] of Object.entries(totals) as [keyof Lifetime, number][]) {
      save.life[k] += v - (this.paid[k] ?? 0);
      this.paid[k] = v;
    }
    save.coins += sim.coinCount - this.paidCoins;
    this.paidCoins = sim.coinCount;

    const birdsBefore = SKINS.filter((k) => 'score' in k.unlock && save.best >= k.unlock.score).length;
    save.best = Math.max(save.best, sim.score);
    if (mode.kind !== 'daily') save.bestBy[sim.difficulty] = Math.max(save.bestBy[sim.difficulty], sim.score);
    const birds = SKINS.filter((k) => 'score' in k.unlock && save.best >= k.unlock.score).slice(birdsBefore);

    if (this.first) {
      save.life.runs += 1;
      if (mode.kind === 'daily') countDailyTry(save, mode.key);
    }
    if (mode.kind === 'daily') {
      const d = openDaily(save, mode.key);
      if (sim.score > d.best) {
        d.best = sim.score;
        d.replay = encodeReplay(replayOf(sim));
      }
    }
    const challengeWon = mode.kind === 'challenge' && sim.score > mode.target;
    if (challengeWon && this.first) save.life.challengesWon += 1;

    const missions: RunResult['missions'] = [];
    this.startMissions.forEach((m, i) => {
      if (!save.missions.includes(m)) return;
      m.progress = this.bases[i]!;
      settleMission(m, view);
      if (m.progress < m.target) return;
      missions.push({ label: missionLabel(m), reward: m.reward });
      save.coins += m.reward;
      save.missionsDone += 1;
      const at = save.missions.indexOf(m);
      const others = save.missions.filter((x) => x !== m);
      save.missions[at] = newMission([...others, m], save.missionsDone);
    });

    save.runs.push({ score: sim.score, gates: stats.gates, difficulty: sim.difficulty, daily: mode.kind === 'daily', date: Date.now() });
    if (!this.first) {
      // Replace this run's earlier entry instead of listing it twice.
      const i = save.runs.findIndex((r) => r.date === this.stamp);
      if (i >= 0) save.runs.splice(i, 1);
    }
    this.stamp = save.runs[save.runs.length - 1]!.date;
    save.runs.sort((a, b) => b.score - a.score);
    save.runs.length = Math.min(10, save.runs.length);
    this.first = false;

    const achievements = claimAchievements({ save, run: view, difficulty: sim.difficulty, stage: sim.stage });
    const best = Math.max(this.startBest, sim.score);
    return { score: sim.score, best, newBest: sim.score > this.startBest && sim.score > 0, coins: sim.coinCount, missions, achievements, birds, challengeWon };
  }
  private stamp = -1;
}
