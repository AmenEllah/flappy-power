import { expect, it } from 'vitest';
import { Bot } from '../src/core/bot';
import { mulberry32 } from '../src/core/dmath';
import { type DifficultyId } from '../src/core/config';
import { Sim } from '../src/core/sim';

function run(seed: number, difficulty: DifficultyId, slop: number) {
  const sim = new Sim({ seed, difficulty });
  const bot = new Bot(slop, mulberry32(seed));
  let cause = 'alive';
  const bossTicks: number[] = [];
  let from = 0;
  while (sim.phase !== 'dead' && sim.tick < 60 * 600) {
    bot.think(sim);
    sim.step();
    for (const e of sim.drain()) {
      if (e.type === 'death') cause = sim.boss ? `boss${sim.stage}` : e.cause;
      if (e.type === 'bossIn') from = sim.tick;
      if (e.type === 'bossDown') bossTicks.push(sim.tick - from);
    }
  }
  return { gates: sim.stats.gates, score: sim.score, coins: sim.coinCount, cause, bossTicks, sec: sim.tick / 60 };
}
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;

it('is beatable by a careful pilot and gets harder with difficulty', () => {
  const summary = (d: DifficultyId, slop: number) => {
    const runs = Array.from({ length: 60 }, (_, i) => run(i * 7919 + 13, d, slop));
    const causes: Record<string, number> = {};
    for (const r of runs) causes[r.cause] = (causes[r.cause] ?? 0) + 1;
    const out = {
      d, slop, gates: median(runs.map((r) => r.gates)), max: Math.max(...runs.map((r) => r.gates)), score: median(runs.map((r) => r.score)),
      coins: median(runs.map((r) => r.coins)), sec: Math.round(median(runs.map((r) => r.sec))),
      boss: Math.round(median(runs.flatMap((r) => r.bossTicks)) / 60), causes,
    };
    if (import.meta.env.VITE_BALANCE) console.log(JSON.stringify(out));
    return out;
  };
  const chill = summary('chill', 24);
  const classic = summary('classic', 24);
  const insane = summary('insane', 24);
  const careful = summary('classic', 4);
  expect(chill.gates).toBeGreaterThan(classic.gates);
  expect(classic.gates).toBeGreaterThanOrEqual(insane.gates);
  expect(careful.gates).toBeGreaterThan(28);
}, 60_000);
