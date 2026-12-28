import { describe, expect, it } from 'vitest';
import { Input, Sim } from '../src/core/sim';
import { ACHIEVEMENTS } from '../src/meta/achievements';
import { countDailyTry, dailySeed, dayKey, liveStreak } from '../src/meta/daily';
import { RunLedger } from '../src/meta/ledger';
import { newMission } from '../src/meta/missions';
import { freshSave, migrateV1, owns, repair } from '../src/meta/save';

const deadSim = () => {
  const s = new Sim({ seed: 1, difficulty: 'classic' });
  s.input(Input.Press);
  for (let i = 0; i < 300; i++) s.step();
  return s;
};

describe('saves', () => {
  it('brings version 1 progress across', () => {
    const v1 = { version: 1, coins: 321, best: 47, skin: 3, muted: true, difficulty: 'insane', achievements: ['first10', 'pipes100'], lifetime: { runs: 900, pipes: 9000, shieldSaves: 4 } };
    const s = migrateV1((k) => (k === 'flappy-power-save-v1' ? JSON.stringify(v1) : null))!;
    expect(s).toMatchObject({ coins: 321, best: 47, skin: 'rose', difficulty: 'insane', achievements: ['first10', 'pipes100'] });
    expect(s.settings.music).toBe(0);
    expect(s.life.runs).toBe(0);
    expect(s.life.shieldSaves).toBe(4);
    expect(owns(s, 'skin', 'violet')).toBe(true);
    expect(owns(s, 'skin', 'cyber')).toBe(false);
  });
  it('reads the oldest loose keys too', () => {
    const old: Record<string, string> = { 'flappy-power-best': '22', 'flappy-power-coins': '9', 'flappy-power-skin': '2' };
    expect(migrateV1((k) => old[k] ?? null)).toMatchObject({ best: 22, coins: 9, skin: 'mint' });
    expect(migrateV1(() => null)).toBeNull();
  });
  it('survives damaged data', () => {
    for (const bad of [null, 5, 'x', [], { coins: -4, best: 'NaN', missions: [null, 3], runs: 'no', upgrades: { dash: 99 }, settings: { music: 40 } }]) {
      const s = repair(bad);
      expect(s.coins).toBe(0);
      expect(s.missions).toHaveLength(3);
      expect(s.upgrades.dash).toBeLessThanOrEqual(5);
      expect(s.settings.music).toBeLessThanOrEqual(1);
    }
    const good = freshSave();
    good.coins = 12;
    expect(repair(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });
});

describe('ledger', () => {
  it('pays a revived run once', () => {
    const save = freshSave();
    const sim = deadSim();
    const ledger = new RunLedger(save, sim, { kind: 'free' });
    sim.coinCount = sim.stats.coins = 10;
    sim.stats.gates = 4;
    sim.score = 4;
    ledger.settle();
    const paid = save.coins;
    sim.coinCount = sim.stats.coins = 14;
    sim.stats.gates = 6;
    sim.score = 6;
    const missions = ledger.settle().missions.reduce((n, m) => n + m.reward, 0);
    expect(save.life).toMatchObject({ runs: 1, gates: 6, coins: 14 });
    expect(save.coins).toBe(paid + 4 + missions);
    expect(save.runs).toHaveLength(1);
    expect(save.runs[0]!.score).toBe(6);
    expect(save.bestBy.classic).toBe(6);
  });
  it('keeps total missions across runs and drops one-run ones', () => {
    const save = freshSave();
    save.missions = [
      { id: 'gates', target: 20, progress: 0, reward: 25 },
      { id: 'coinsRun', target: 12, progress: 0, reward: 25 },
      { id: 'dash', target: 1, progress: 0, reward: 25 },
    ];
    const play = () => {
      const sim = deadSim();
      sim.stats.gates = 12;
      sim.stats.coins = 8;
      const l = new RunLedger(save, sim, { kind: 'free' });
      return l.settle();
    };
    expect(play().missions).toEqual([]);
    expect(save.missions[0]!.progress).toBe(12);
    expect(save.missions[1]!.progress).toBe(0);
    expect(play().missions).toEqual([{ label: 'Pass 20 gates', reward: 25 }]);
    expect(save.missions).toHaveLength(3);
    expect(new Set(save.missions.map((m) => m.id)).size).toBe(3);
  });
  it('announces and pays each achievement once', () => {
    const save = freshSave();
    const sim = deadSim();
    sim.score = 12;
    expect(new RunLedger(save, sim, { kind: 'free' }).settle().achievements.map((a) => a.id)).toContain('first10');
    expect(new RunLedger(save, sim, { kind: 'free' }).settle().achievements).toEqual([]);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
  it('unlocks a bird at each score step', () => {
    const save = freshSave();
    const sim = deadSim();
    sim.score = 23;
    expect(new RunLedger(save, sim, { kind: 'free' }).settle().birds.map((b) => b.id)).toEqual(['bubble', 'mint']);
  });
});

describe('daily', () => {
  it('has one seed a day', () => {
    expect(dailySeed('2026-12-28')).toBe(dailySeed('2026-12-28'));
    expect(dailySeed('2026-12-28')).not.toBe(dailySeed('2026-12-29'));
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('counts a streak and breaks it after a missed day', () => {
    const s = freshSave();
    countDailyTry(s, '2026-12-30');
    countDailyTry(s, '2026-12-31');
    countDailyTry(s, '2026-12-31');
    countDailyTry(s, '2027-01-01');
    expect(s.streak.count).toBe(3);
    expect(liveStreak(s, '2027-01-02')).toBe(3);
    expect(liveStreak(s, '2027-01-03')).toBe(0);
    countDailyTry(s, '2027-01-05');
    expect(s.streak.count).toBe(1);
  });
});

it('never offers two missions about the same thing', () => {
  for (let i = 0; i < 300; i++) {
    const list = [newMission([], i % 30)];
    list.push(newMission(list, i % 30));
    list.push(newMission(list, i % 30));
    expect(new Set(list.map((m) => m.id.replace('Run', ''))).size).toBe(3);
  }
});
