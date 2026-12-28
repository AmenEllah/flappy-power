import { FLAP, GRAVITY, GROUND_Y, PIPE_W } from './config';
import { Input, type Sim } from './sim';

/** A simple autopilot. It plays the attract mode behind the menu and checks in tests that courses are fair. */
export class Bot {
  /** `slop` adds human-like error in pixels. */
  constructor(private readonly slop = 0, private readonly random: () => number = Math.random, private readonly useDash = true) {}
  private error = 0;

  think(sim: Sim) {
    if (sim.phase === 'ready') {
      sim.input(Input.Press);
      return;
    }
    if (sim.phase !== 'play') return;
    if (this.useDash && sim.charged && (sim.boss ? sim.boss.rx < 240 : this.inDanger(sim))) sim.input(Input.Dash);
    const target = this.target(sim) + this.error;
    // Flap when falling would carry the bird under the target line.
    const nextY = sim.y + sim.vy + GRAVITY;
    if (nextY > target && sim.vy > FLAP * 0.35) {
      sim.input(Input.Press);
      sim.input(Input.Release);
      this.error = (this.random() - 0.5) * 2 * this.slop;
    }
  }

  private inDanger(sim: Sim) {
    const g = sim.gates.find((q) => !q.passed && q.x + PIPE_W > sim.dist);
    return !!g && g.x - sim.dist < 60 && Math.abs(g.gapY - sim.y) > g.gap * 0.45;
  }

  private target(sim: Sim): number {
    if (sim.boss) {
      const cell = sim.orbs.find((o) => o.type === 'cell' && o.x > sim.dist);
      const t = cell && !sim.charged ? cell.y + 18 : 280;
      // Fly each row in the head for a second and keep the closest one that no shot crosses.
      let best = Infinity;
      let bestY = t;
      for (let y = 90; y < GROUND_Y - 40; y += 22) {
        const cost = Math.abs(y - t) + (this.rowIsSafe(sim, y) ? 0 : 5000 + Math.abs(y - sim.y) * -1);
        if (cost < best) {
          best = cost;
          bestY = y;
        }
      }
      return bestY;
    }
    const g = sim.gates.find((q) => !q.passed && q.x + PIPE_W > sim.dist - 14);
    if (!g) return 280;
    let y = g.gapY + Math.min(24, g.gap * 0.17);
    if (g.spec.kind === 'spinner') {
      const above = g.gapY - g.gap / 2 + 74;
      const below = g.gapY + g.gap / 2 - 16;
      y = Math.abs(sim.y - above) < Math.abs(sim.y - below) ? above : below;
    }
    return y;
  }

  private rowIsSafe(sim: Sim, row: number): boolean {
    let y = sim.y;
    let vy = sim.vy;
    for (let i = 1; i < 64; i++) {
      if (y + vy + GRAVITY > row && vy > FLAP * 0.35) vy = FLAP;
      vy += GRAVITY;
      y += vy;
      for (const s of sim.shots) {
        const dx = s.x + s.vx * i - sim.dist;
        const dy = s.y + s.vy * i - y;
        if (dx * dx + dy * dy < (s.r + 15) ** 2) return false;
      }
    }
    return true;
  }
}
