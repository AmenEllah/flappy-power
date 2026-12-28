import { describe, expect, it } from 'vitest';
import { Bot } from '../src/core/bot';
import { DIFFICULTY_IDS, GATES_PER_STAGE, GROUND_Y, MIN_GAP, PIPE_W, POWER_MAX } from '../src/core/config';
import { gateSpec } from '../src/core/course';
import { dcos, dsin, mulberry32 } from '../src/core/dmath';
import { decodeReplay, encodeReplay, replayOf, simulate } from '../src/core/replay';
import { Input, Sim, type SimEvent } from '../src/core/sim';

function play(seed: number, o: { slop?: number; ticks?: number; difficulty?: 'chill' | 'classic' | 'insane'; each?: (s: Sim, e: SimEvent[]) => void } = {}) {
  const sim = new Sim({ seed, difficulty: o.difficulty ?? 'classic' });
  const bot = new Bot(o.slop ?? 0, mulberry32(seed));
  for (let i = 0; i < (o.ticks ?? 60 * 240) && sim.phase !== 'dead'; i++) {
    bot.think(sim);
    sim.step();
    o.each?.(sim, sim.drain());
  }
  return sim;
}
const started = () => {
  const s = new Sim({ seed: 1, difficulty: 'classic' });
  s.input(Input.Press);
  s.step();
  s.drain();
  return s;
};

describe('maths', () => {
  it('matches sine and cosine closely', () => {
    for (let x = -20; x < 20; x += 0.037) {
      expect(dsin(x)).toBeCloseTo(Math.sin(x), 5);
      expect(dcos(x)).toBeCloseTo(Math.cos(x), 5);
    }
  });
});

describe('course', () => {
  it('is the same for the same seed and different for another', () => {
    expect(gateSpec(5, 9, 'classic')).toEqual(gateSpec(5, 9, 'classic'));
    expect(gateSpec(5, 9, 'classic').gapY).not.toBe(gateSpec(6, 9, 'classic').gapY);
  });
  it('always leaves a gap on screen that is wide enough', () => {
    for (const d of DIFFICULTY_IDS) {
      for (let seed = 0; seed < 40; seed++) {
        for (let i = 0; i < 200; i++) {
          const g = gateSpec(seed, i, d);
          const narrowest = g.kind === 'crusher' ? g.gap - g.amp : g.gap;
          expect(narrowest).toBeGreaterThanOrEqual(MIN_GAP - 0.001);
          const reach = g.gap / 2 + (g.kind === 'mover' ? g.amp : 0) + Math.abs(g.step) / 2;
          expect(g.gapY - reach).toBeGreaterThan(20);
          expect(g.gapY + reach).toBeLessThan(GROUND_Y - 20);
        }
      }
    }
  });
});

describe('flying', () => {
  it('waits for the first tap', () => {
    const s = new Sim({ seed: 1, difficulty: 'classic' });
    for (let i = 0; i < 100; i++) s.step();
    expect(s.dist).toBe(0);
    expect(s.phase).toBe('ready');
  });
  it('dies on the ground when nobody flaps', () => {
    const s = started();
    const seen: string[] = [];
    for (let i = 0; i < 200; i++) {
      s.step();
      seen.push(...s.drain().map((e) => e.type));
    }
    expect(s.phase).toBe('dead');
    expect(seen.filter((t) => t === 'death')).toHaveLength(1);
  });
  it('a held tap rises higher than a quick tap', () => {
    const peak = (release: boolean) => {
      const s = new Sim({ seed: 1, difficulty: 'classic' });
      s.input(Input.Press);
      if (release) s.input(Input.Release);
      let top = 999;
      for (let i = 0; i < 40; i++) {
        s.step();
        top = Math.min(top, s.y);
      }
      return top;
    };
    expect(peak(false)).toBeLessThan(peak(true) - 5);
  });
});

describe('scoring', () => {
  it('counts each gate once and starts a boss after a full stage', () => {
    let gates = 0;
    let boss = -1;
    play(3, {
      each: (s, ev) => {
        for (const e of ev) {
          if (e.type === 'gate' || (e.type === 'smash' && e.points > 0)) gates += 1;
          if (e.type === 'bossIn' && boss < 0) {
            boss = gates;
            expect(s.stats.gates).toBe(GATES_PER_STAGE);
          }
        }
      },
    });
    expect(boss).toBe(GATES_PER_STAGE);
  });
});

describe('power dash', () => {
  it('needs a full meter', () => {
    const s = started();
    s.power = POWER_MAX - 1;
    s.input(Input.Dash);
    s.step();
    expect(s.dash).toBe(0);
  });
  it('smashes the pipe in the way and survives', () => {
    const s = started();
    s.power = POWER_MAX;
    const g = s.gates[0]!;
    s.dist = g.x - 60;
    s.y = g.gapY + g.gap / 2 + 60;
    s.input(Input.Dash);
    s.step();
    for (let i = 0; i < 30; i++) s.step();
    expect(g.smashed).toBe(true);
    expect(s.phase).toBe('play');
    expect(s.stats.gates).toBe(1);
  });
  it('never ends right in front of a pipe', () => {
    for (let seed = 0; seed < 60; seed++) {
      const s = new Sim({ seed, difficulty: 'classic' });
      s.input(Input.Press);
      s.step();
      s.power = POWER_MAX;
      s.input(Input.Dash);
      s.step();
      while (s.dash > 0) s.step();
      const next = s.gates.find((g) => !g.smashed && g.x + PIPE_W > s.dist)!;
      expect(next.x - s.dist).toBeGreaterThan(80);
    }
  });
});

describe('shield', () => {
  it('takes one hit, then the next one is fatal', () => {
    const s = started();
    s.active.shield = 600;
    const g = s.gates[0]!;
    s.dist = g.x - 6;
    s.y = g.gapY + g.gap / 2 + 60;
    s.step();
    expect(s.phase).toBe('play');
    expect(s.active.shield).toBe(0);
    expect(s.combo).toBe(1);
    expect(s.drain().some((e) => e.type === 'shieldBreak')).toBe(true);
    for (let i = 0; i < 400; i++) s.step();
    expect(s.phase).toBe('dead');
  });
});

describe('revive', () => {
  it('works once', () => {
    const s = started();
    for (let i = 0; i < 200; i++) s.step();
    s.input(Input.Revive);
    s.step();
    expect(s.phase).toBe('play');
    for (let i = 0; i < 400; i++) s.step();
    expect(s.phase).toBe('dead');
    s.input(Input.Revive);
    s.step();
    expect(s.phase).toBe('dead');
  });
});

describe('replay', () => {
  it('reproduces a run exactly after a round trip through text', () => {
    for (const seed of [1, 2, 3, -77, 2 ** 31 - 1]) {
      const run = play(seed, { slop: 20 });
      expect(run.phase).toBe('dead');
      const text = encodeReplay(replayOf(run));
      expect(text).toMatch(/^[\w-]+$/);
      const again = simulate(decodeReplay(text)!);
      expect([again.score, again.tick, again.y, again.dist]).toEqual([run.score, run.tick, run.y, run.dist]);
    }
  });
  it('rejects junk', () => {
    for (const t of ['', 'hello', '!!!!!!!!!!!!!!!!', '____________________', 'A'.repeat(70000)]) expect(decodeReplay(t)).toBeNull();
  });
});
