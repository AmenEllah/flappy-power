import * as C from './config';
import { difficultyAt, gateSpec, type GateSpec } from './course';
import { clamp, dcos, dsin, hash2, lerp, mulberry32, type Rng, smooth, TAU } from './dmath';

export interface SimOptions {
  seed: number;
  difficulty: C.DifficultyId;
  upgrades?: C.Upgrades;
}

export interface Gate {
  id: number;
  spec: GateSpec;
  /** Left edge, in world distance. */
  x: number;
  gapY: number;
  gap: number;
  angle: number;
  /** False for the first column of a staircase: only the second one scores. */
  scores: boolean;
  passed: boolean;
  smashed: boolean;
  clear: number;
}
export interface Coin { id: number; x: number; y: number }
export interface Orb { id: number; x: number; y: number; type: C.PowerId | 'cell'; gate: Gate | null; dy: number; vx: number }
export interface Lava { id: number; x: number; y: number; phase: number; height: number; r: number }
export interface Shot { id: number; x: number; y: number; vx: number; vy: number; r: number }
export type BossAttack = 'aim' | 'fan' | 'wall';
export interface Boss {
  stage: number;
  hp: number;
  maxHp: number;
  /** Distance in front of the bird. */
  rx: number;
  y: number;
  t: number;
  /** Ticks until the next attack; the last 30 are telegraphed. */
  cooldown: number;
  next: BossAttack;
  stun: number;
  cellTimer: number;
  leaving: boolean;
}

export type SimEvent =
  | { type: 'start' }
  | { type: 'flap' }
  | { type: 'gate'; points: number; x: number; y: number; combo: number; mult: number }
  | { type: 'near'; points: number }
  | { type: 'combo'; mult: number }
  | { type: 'coin'; x: number; y: number; value: number; streak: number }
  | { type: 'orb'; power: C.PowerId; x: number; y: number; points: number }
  | { type: 'cell'; x: number; y: number }
  | { type: 'expire'; power: C.PowerId }
  | { type: 'powerFull' }
  | { type: 'dash'; boss: boolean }
  | { type: 'smash'; gate: Gate; points: number }
  | { type: 'pop'; x: number; y: number }
  | { type: 'shieldBreak'; x: number; y: number }
  | { type: 'bossIn'; stage: number }
  | { type: 'bossShoot'; attack: BossAttack }
  | { type: 'bossHit'; hp: number; x: number; y: number }
  | { type: 'bossDown'; stage: number; points: number; x: number; y: number }
  | { type: 'stage'; stage: number }
  | { type: 'death'; cause: 'pipe' | 'ground' | 'lava' | 'shot' | 'spinner' }
  | { type: 'revive' };

export const enum Input { Press, Release, Dash, Revive }
export interface LoggedInput { tick: number; input: Input }

export interface RunStats {
  gates: number;
  near: number;
  coins: number;
  orbs: number;
  shields: number;
  shieldSaves: number;
  smashed: number;
  dashes: number;
  bosses: number;
  maxCombo: number;
  maxMult: number;
  flaps: number;
  powerTypes: C.PowerId[];
  revives: number;
}

export type Phase = 'ready' | 'play' | 'dead';

/**
 * The whole game, without graphics or sound.
 *
 * Feed it with `input()`, advance it with `step()` at 60 Hz, then read the public fields and
 * `drain()` the events. The same options and inputs always give the same run.
 */
export class Sim {
  readonly seed: number;
  readonly difficulty: C.DifficultyId;
  readonly upgrades: C.Upgrades;

  phase: Phase = 'ready';
  tick = 0;
  /** World distance of the bird. */
  dist = 0;
  speed = 0;
  y = C.START_Y;
  vy = 0;

  gates: Gate[] = [];
  coins: Coin[] = [];
  orbs: Orb[] = [];
  lava: Lava[] = [];
  shots: Shot[] = [];
  boss: Boss | null = null;

  score = 0;
  combo = 0;
  coinCount = 0;
  power: number;
  stage = 0;
  dash = 0;
  lunge = 0;
  grace = 0;
  active: Record<C.PowerId, number> = { shield: 0, slow: 0, bonus: 0, shrink: 0, magnet: 0, ghost: 0, double: 0, rocket: 0 };
  stats: RunStats = {
    gates: 0, near: 0, coins: 0, orbs: 0, shields: 0, shieldSaves: 0, smashed: 0, dashes: 0, bosses: 0,
    maxCombo: 0, maxMult: 1, flaps: 0, powerTypes: [], revives: 0,
  };
  readonly log: LoggedInput[] = [];

  private events: SimEvent[] = [];
  private pending: Input[] = [];
  private buffer = 0;
  private cooldown = 0;
  private hold = 0;
  private nextGate = 0;
  private nextGateX = C.FIRST_GATE;
  private ids = 1;
  private coinStreak = 0;
  private lastCoinTick = -999;
  private lungeFrom = 0;
  private bossRng: Rng;

  constructor(o: SimOptions) {
    this.seed = o.seed | 0;
    this.difficulty = o.difficulty;
    this.upgrades = { ...C.NO_UPGRADES, ...o.upgrades };
    this.power = this.upgrades.charge * 15;
    this.bossRng = mulberry32(hash2(this.seed, 0x0b055));
    this.speed = this.cruise();
    this.spawnGates();
  }

  // ---------------------------------------------------------------- reading

  get biome() { return this.stage % C.BIOMES.length; }
  get radius() { return this.active.shrink > 0 ? C.BIRD_R * 0.58 : C.BIRD_R; }
  get mult() { return Math.min(5, 1 + Math.floor(this.combo / 10)); }
  /** How fast the app should run the clock; slow time slows everything, not just the pipes. */
  get timeScale() { return this.active.slow > 0 && this.phase === 'play' ? 0.62 : 1; }
  get charged() { return this.power >= C.POWER_MAX; }
  get dashing() { return this.dash > 0 || this.active.rocket > 0; }
  /** Extra forward offset while striking a boss. */
  get lungeX() {
    if (this.lunge <= 0 || !this.boss) return 0;
    const t = C.LUNGE_OUT + C.LUNGE_BACK - this.lunge;
    const reach = C.BOSS_RX - 26;
    return t < C.LUNGE_OUT ? reach * smooth(t / C.LUNGE_OUT) : reach * (1 - smooth((t - C.LUNGE_OUT) / C.LUNGE_BACK));
  }
  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------------------------------------------------------------- input

  input(i: Input) { this.pending.push(i); }

  private apply(i: Input) {
    switch (i) {
      case Input.Press:
        if (this.phase === 'dead') return;
        this.record(i);
        if (this.phase === 'ready') {
          this.phase = 'play';
          this.emit({ type: 'start' });
        }
        this.buffer = C.BUFFER_TICKS;
        this.hold = C.HOLD_TICKS;
        break;
      case Input.Release:
        // Once the hold boost is used up a release changes nothing, so it need not be recorded.
        if (this.hold > 0 && this.phase === 'play') {
          this.record(i);
          this.hold = 0;
        }
        break;
      case Input.Dash:
        if (this.phase !== 'play' || !this.charged || this.dash > 0 || this.lunge > 0 || this.active.rocket > 0) return;
        if (this.boss && (this.boss.stun > 0 || this.boss.leaving || this.boss.rx > C.BOSS_RX + 40)) return;
        this.record(i);
        this.startDash();
        break;
      case Input.Revive:
        if (this.phase !== 'dead' || this.stats.revives > 0) return;
        this.record(i);
        this.revive();
        break;
    }
  }

  private record(input: Input) { this.log.push({ tick: this.tick, input }); }
  private emit(e: SimEvent) { this.events.push(e); }

  // ---------------------------------------------------------------- stepping

  step() {
    for (const i of this.pending) this.apply(i);
    this.pending.length = 0;
    if (this.phase !== 'play') return;

    this.tick += 1;
    if (this.buffer > 0) this.buffer -= 1;
    if (this.cooldown > 0) this.cooldown -= 1;
    if (this.grace > 0) this.grace -= 1;
    this.tickPowerups();
    this.moveBird();
    this.moveWorld();
    this.scoreGates();
    this.collide();
    if (this.boss) this.stepBoss(this.boss);
    if (!this.boss) this.spawnGates();
    this.cull();
  }

  private cruise() {
    const d = difficultyAt(this.stats.gates);
    return (C.BASE_SPEED + d * C.SPEED_RANGE) * C.DIFFICULTIES[this.difficulty].speed;
  }

  private tickPowerups() {
    for (const id of C.POWER_IDS) {
      if (this.active[id] <= 0) continue;
      this.active[id] -= 1;
      if (this.active[id] === 0) {
        if (id === 'ghost' || id === 'rocket') this.grace = Math.max(this.grace, 30);
        this.emit({ type: 'expire', power: id });
      }
    }
    if (this.dash > 0) {
      this.dash -= 1;
      // Never drop the player right in front of a pipe.
      if (this.dash === 0) {
        if (this.gateWithin(110)) this.dash = 1;
        else this.grace = Math.max(this.grace, 24);
      }
    }
  }

  private gateWithin(ahead: number) {
    return this.gates.some((g) => !g.smashed && g.x + C.PIPE_W > this.dist - C.BIRD_R && g.x < this.dist + ahead);
  }

  private moveBird() {
    if (this.lunge > 0) {
      this.stepLunge();
      return;
    }
    if (this.active.rocket > 0) {
      this.vy = 0;
      this.y += (C.GROUND_Y * 0.45 - this.y) * 0.06;
      return;
    }
    if (this.dash > 0) {
      this.vy = 0;
      return;
    }
    if (this.buffer > 0 && this.cooldown <= 0) {
      this.vy = C.FLAP;
      this.cooldown = C.COOLDOWN_TICKS;
      this.buffer = 0;
      this.stats.flaps += 1;
      this.emit({ type: 'flap' });
    }
    if (this.hold > 0 && this.vy < 0) {
      this.vy += C.HOLD_BOOST;
      this.hold -= 1;
    }
    this.vy = Math.min(C.MAX_FALL, this.vy + C.GRAVITY * C.BIOMES[this.biome]!.gravity);
    this.y += this.vy;

    const r = this.radius;
    if (this.y < r) {
      this.y = r;
      this.vy = Math.max(0, this.vy);
    }
    if (this.y > C.GROUND_Y - r) {
      this.y = C.GROUND_Y - r;
      this.hurt('ground');
    }
  }

  private moveWorld() {
    const target = this.cruise() * (this.active.rocket > 0 ? 2.2 : this.dash > 0 ? C.DASH_SPEED : 1);
    this.speed += (target - this.speed) * 0.2;
    this.dist += this.speed;

    for (const g of this.gates) {
      const s = g.spec;
      const t = s.phase + this.tick * s.rate;
      if (s.kind === 'mover') g.gapY = s.gapY + dsin(t) * s.amp;
      else if (s.kind === 'crusher') g.gap = s.gap - s.amp * (0.5 + 0.5 * dsin(t));
      else if (s.kind === 'spinner') g.angle = t;
    }
    for (const o of this.orbs) {
      if (o.gate) o.y = o.gate.gapY + o.dy;
      else {
        o.x += this.speed + o.vx;
        o.y = o.dy + dsin(this.tick * 0.05) * 26;
      }
    }
    for (const l of this.lava) {
      const u = (this.tick / 130 + l.phase) % 1;
      // Up and down in the first 70% of the cycle, submerged for the rest.
      const k = u / 0.7;
      l.y = k < 1 ? C.GROUND_Y + 24 - 4 * k * (1 - k) * l.height : C.GROUND_Y + 60;
    }
    const pull = this.active.magnet > 0 ? 170 : this.upgrades.pull * 14 + (this.dashing ? 60 : 0);
    if (pull > 0) {
      for (const c of this.coins) {
        const dx = this.dist - c.x;
        const dy = this.y - c.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < (pull + 20) * (pull + 20)) {
          const k = Math.min(1, (this.speed + 6) / Math.max(1, Math.sqrt(d2)));
          c.x += dx * k;
          c.y += dy * k;
        }
      }
    }
    for (const s of this.shots) {
      s.x += this.speed + s.vx;
      s.y += s.vy;
    }
  }

  private scoreGates() {
    for (const g of this.gates) {
      if (g.passed || g.smashed) continue;
      const over = g.x < this.dist + this.radius && g.x + C.PIPE_W > this.dist - this.radius;
      if (over) {
        const r = this.radius;
        g.clear = Math.min(g.clear, this.y - r - (g.gapY - g.gap / 2), g.gapY + g.gap / 2 - (this.y + r));
      }
      if (g.x + C.PIPE_W < this.dist - this.radius) {
        g.passed = true;
        if (g.scores) this.gatePassed(g, 1);
        if (g.clear < C.NEAR_MISS && this.active.ghost <= 0 && !this.dashing && this.grace <= 0) {
          const points = this.active.double > 0 ? 2 : 1;
          this.score += points;
          this.stats.near += 1;
          this.addCombo(1);
          this.addPower(C.POWER_NEAR);
          this.emit({ type: 'near', points });
        }
      }
    }
  }

  private gatePassed(g: Gate, base: number) {
    const points = base * this.mult * (this.active.double > 0 ? 2 : 1);
    this.score += points;
    this.stats.gates += 1;
    if (g.smashed) this.emit({ type: 'smash', gate: g, points });
    else {
      this.addPower(C.POWER_GATE);
      this.emit({ type: 'gate', points, x: g.x + C.PIPE_W / 2, y: g.gapY, combo: this.combo + 1, mult: this.mult });
    }
    this.addCombo(1);
    if (this.stats.gates % C.GATES_PER_STAGE === 0) this.spawnBoss();
  }

  private addCombo(n: number) {
    const before = this.mult;
    this.combo += n;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    this.stats.maxMult = Math.max(this.stats.maxMult, this.mult);
    if (this.mult > before) this.emit({ type: 'combo', mult: this.mult });
  }

  private addPower(n: number) {
    if (this.charged || this.dash > 0 || this.lunge > 0) return;
    this.power = Math.min(C.POWER_MAX, this.power + n);
    if (this.charged) this.emit({ type: 'powerFull' });
  }

  // ---------------------------------------------------------------- collisions

  private collide() {
    if (this.phase !== 'play') return;
    const r = Math.max(4, this.radius - C.HIT_PAD);
    const bx = this.dist;
    const smashing = this.dashing;
    const immune = this.grace > 0 || this.active.ghost > 0 || this.lunge > 0;

    for (const g of this.gates) {
      if (g.smashed) continue;
      if (smashing) {
        if (g.x < bx + 26 && g.x + C.PIPE_W > bx) {
          g.smashed = true;
          this.stats.smashed += 1;
          if (!g.passed && g.scores) {
            g.passed = true;
            this.gatePassed(g, 2);
          } else this.emit({ type: 'smash', gate: g, points: 0 });
        }
        continue;
      }
      const top = g.gapY - g.gap / 2;
      const bottom = g.gapY + g.gap / 2;
      const pipe = hitsRect(bx, this.y, r, g.x, -9999, C.PIPE_W, 9999 + top) || hitsRect(bx, this.y, r, g.x, bottom, C.PIPE_W, 9999);
      const bar = !pipe && g.spec.kind === 'spinner' && hitsBar(bx, this.y, r + SPINNER_THICK, g);
      if (!pipe && !bar) continue;
      if (immune) {
        // Protection never runs out while the bird is inside something solid.
        this.grace = Math.max(this.grace, 2);
        continue;
      }
      if (this.hurt(pipe ? 'pipe' : 'spinner')) {
        g.smashed = true;
        g.passed = true;
        if (g.scores) this.gatePassed(g, 1);
        else this.emit({ type: 'smash', gate: g, points: 0 });
      }
      return;
    }

    for (let i = this.lava.length - 1; i >= 0; i--) {
      const l = this.lava[i]!;
      if (!near(bx - l.x, this.y - l.y, r + l.r)) continue;
      if (smashing || (!immune && this.hurt('lava'))) {
        this.emit({ type: 'pop', x: l.x, y: l.y });
        this.lava.splice(i, 1);
      }
      if ((this.phase as Phase) === 'dead') return;
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]!;
      if (!near(bx + this.lungeX - s.x, this.y - s.y, r + s.r)) continue;
      if (smashing || this.lunge > 0 || (!immune && this.hurt('shot'))) {
        this.emit({ type: 'pop', x: s.x, y: s.y });
        this.shots.splice(i, 1);
      }
      if ((this.phase as Phase) === 'dead') return;
    }

    const grab = this.radius;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i]!;
      if (!near(bx - c.x, this.y - c.y, grab + 11)) continue;
      this.coins.splice(i, 1);
      const value = C.DIFFICULTIES[this.difficulty].coinMult;
      this.coinCount += value;
      this.stats.coins += value;
      this.coinStreak = this.tick - this.lastCoinTick < 40 ? this.coinStreak + 1 : 0;
      this.lastCoinTick = this.tick;
      this.addPower(C.POWER_COIN);
      this.emit({ type: 'coin', x: c.x, y: c.y, value, streak: this.coinStreak });
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]!;
      if (!near(bx - o.x, this.y - o.y, grab + 15)) continue;
      this.orbs.splice(i, 1);
      this.collectOrb(o);
    }
  }

  private collectOrb(o: Orb) {
    if (o.type === 'cell') {
      this.addPower(C.POWER_CELL);
      this.emit({ type: 'cell', x: o.x, y: o.y });
      return;
    }
    this.stats.orbs += 1;
    if (!this.stats.powerTypes.includes(o.type)) this.stats.powerTypes.push(o.type);
    let points = 0;
    if (o.type === 'bonus') {
      points = 3 * this.mult * (this.active.double > 0 ? 2 : 1);
      this.score += points;
    } else {
      const scale = o.type === 'rocket' ? 1 : 1 + this.upgrades.duration * 0.12;
      this.active[o.type] = Math.round(C.POWERUPS[o.type].ticks * scale);
      if (o.type === 'shield') this.stats.shields += 1;
      if (o.type === 'rocket') this.dash = 0;
    }
    this.addPower(C.POWER_ORB);
    this.emit({ type: 'orb', power: o.type, x: o.x, y: o.y, points });
  }

  /** Returns true if a shield took the hit, false if nothing happened or the bird died. */
  private hurt(cause: Extract<SimEvent, { type: 'death' }>['cause']): boolean {
    if (this.grace > 0) {
      if (cause === 'ground') this.vy = C.FLAP * 0.72;
      return false;
    }
    if (this.active.shield > 0) {
      this.active.shield = 0;
      this.grace = 75;
      this.combo = 0;
      this.vy = C.FLAP * 0.72;
      this.stats.shieldSaves += 1;
      this.emit({ type: 'shieldBreak', x: this.dist, y: this.y });
      return true;
    }
    this.phase = 'dead';
    this.emit({ type: 'death', cause });
    return false;
  }

  private revive() {
    this.phase = 'play';
    this.stats.revives += 1;
    this.y = C.GROUND_Y * 0.4;
    this.vy = C.FLAP * 0.6;
    this.grace = 110;
    this.combo = 0;
    this.shots.length = 0;
    this.emit({ type: 'revive' });
  }

  // ---------------------------------------------------------------- dash

  private startDash() {
    this.power = 0;
    this.stats.dashes += 1;
    this.vy = 0;
    if (this.boss) {
      this.lunge = C.LUNGE_OUT + C.LUNGE_BACK;
      this.lungeFrom = this.y;
    } else this.dash = C.DASH_TICKS + this.upgrades.dash * 5;
    this.emit({ type: 'dash', boss: !!this.boss });
  }

  private stepLunge() {
    const b = this.boss;
    this.lunge -= 1;
    const t = C.LUNGE_OUT + C.LUNGE_BACK - this.lunge;
    if (b && t <= C.LUNGE_OUT) this.y = lerp(this.lungeFrom, b.y, smooth(t / C.LUNGE_OUT));
    if (b && t === C.LUNGE_OUT) {
      b.hp -= 1;
      b.stun = 70;
      this.shots.length = 0;
      this.emit({ type: 'bossHit', hp: b.hp, x: this.dist + b.rx, y: b.y });
    }
    this.vy = 0;
    if (this.lunge === 0) {
      this.vy = C.FLAP * 0.5;
      this.grace = Math.max(this.grace, 30);
      if (b && b.hp <= 0) this.bossDefeated(b);
    }
  }

  // ---------------------------------------------------------------- boss

  private spawnBoss() {
    const hp = Math.min(4, 2 + Math.floor(this.stage / 2));
    this.boss = {
      stage: this.stage, hp, maxHp: hp, rx: 900, y: 240, t: 0,
      cooldown: 150, next: this.pickAttack(), stun: 0, cellTimer: 60, leaving: false,
    };
    this.emit({ type: 'bossIn', stage: this.stage });
  }

  private pickAttack(): BossAttack {
    const sets: BossAttack[][] = [['aim'], ['aim', 'fan'], ['wall', 'aim'], ['fan', 'wall'], ['aim', 'fan', 'wall']];
    const set = sets[Math.min(this.stage, sets.length - 1)]!;
    return set[Math.floor(this.bossRng() * set.length)]!;
  }

  private stepBoss(b: Boss) {
    b.t += 1;
    if (b.stun > 0) b.stun -= 1;
    if (this.lunge > 0) return;
    const push = b.stun > 30 ? 60 : 0;
    b.rx += (C.BOSS_RX + push - b.rx) * 0.045;
    if (b.stun <= 0) b.y += (245 + dsin(b.t * 0.021) * 120 - b.y) * 0.08;

    const settled = b.rx < C.BOSS_RX + 20;
    if (settled && b.stun <= 0) {
      b.cooldown -= 1;
      if (b.cooldown <= 0) {
        this.shoot(b);
        b.next = this.pickAttack();
        b.cooldown = Math.max(66, 130 - this.stage * 9);
      }
    }
    b.cellTimer -= 1;
    if (b.cellTimer <= 0 && !this.charged) {
      b.cellTimer = 135;
      this.orbs.push({
        id: this.ids++, x: this.dist + 420, y: 0, dy: lerp(120, 400, this.bossRng()), type: 'cell', gate: null, vx: -3.1,
      });
    }
  }

  private shoot(b: Boss) {
    const v = (2.6 + Math.min(this.stage, 8) * 0.16) * (this.difficulty === 'chill' ? 0.85 : this.difficulty === 'insane' ? 1.12 : 1);
    const x = this.dist + b.rx - 30;
    const add = (y: number, vx: number, vy: number, r = 8) =>
      this.shots.push({ id: this.ids++, x, y, vx, vy, r });
    if (b.next === 'aim') {
      const flight = (b.rx - 30) / v;
      add(b.y, -v, clamp((this.y - b.y) / flight, -2.2, 2.2), 10);
    } else if (b.next === 'fan') {
      // Wide enough that the bird's natural bob fits between two shots.
      for (const a of [-0.55, 0, 0.55]) add(b.y, -v * dcos(a), v * dsin(a));
    } else {
      // A column of shots with one hole, never far from where the bird already is.
      const hole = clamp(this.y + (this.bossRng() - 0.5) * 220, 110, 420);
      for (let y = 30; y < C.GROUND_Y; y += 46) if (Math.abs(y - hole) > 80) add(y, -v * 0.82, 0);
    }
    this.emit({ type: 'bossShoot', attack: b.next });
  }

  private bossDefeated(b: Boss) {
    const points = (10 + 5 * b.stage) * (this.active.double > 0 ? 2 : 1);
    this.score += points;
    this.stats.bosses += 1;
    this.emit({ type: 'bossDown', stage: b.stage, points, x: this.dist + b.rx, y: b.y });
    this.boss = null;
    this.shots.length = 0;
    this.orbs = this.orbs.filter((o) => o.type !== 'cell');
    // A ribbon of coins leads into the next world.
    for (let i = 0; i < 18; i++) {
      this.coins.push({ id: this.ids++, x: this.dist + 170 + i * 24, y: 250 + dsin((i / 18) * TAU) * 70 });
    }
    this.stage += 1;
    this.nextGateX = this.dist + 170 + 18 * 24 + 150;
    this.emit({ type: 'stage', stage: this.stage });
  }

  // ---------------------------------------------------------------- course

  private spawnGates() {
    const stageEnd = (this.stage + 1) * C.GATES_PER_STAGE;
    while (this.nextGate < stageEnd && this.nextGateX < this.dist + C.SPAWN_AHEAD) {
      const spec = gateSpec(this.seed, this.nextGate, this.difficulty);
      this.placeGate(spec, this.nextGateX);
      this.nextGate += 1;
      this.nextGateX += spec.spacing;
    }
  }

  private placeGate(spec: GateSpec, x: number) {
    const make = (gx: number, gapY: number, scores: boolean): Gate => ({
      id: this.ids++, spec, x: gx, gapY, gap: spec.gap, angle: spec.phase, scores, passed: false, smashed: false, clear: 999,
    });
    let endX = x;
    let exitY = spec.gapY;
    if (spec.kind === 'stairs') {
      this.gates.push(make(x, spec.gapY - spec.step / 2, false));
      endX = x + 108;
      exitY = spec.gapY + spec.step / 2;
      this.gates.push(make(endX, exitY, true));
    } else this.gates.push(make(x, spec.gapY, true));

    const gate = this.gates[this.gates.length - 1]!;
    if (spec.orb) {
      this.orbs.push({
        id: this.ids++, x: endX + C.PIPE_W / 2, y: exitY + spec.orb.dy, dy: spec.orb.dy, type: spec.orb.type, gate, vx: 0,
      });
    }
    const nextX = x + spec.spacing;
    if (spec.coins > 0) {
      // Coins trace the way to the next gap, so greed and good flying agree.
      const next = gateSpec(this.seed, spec.index + 1, this.difficulty);
      const nextY = next.kind === 'stairs' ? next.gapY - next.step / 2 : next.gapY;
      const from = endX + C.PIPE_W + 26;
      const to = nextX - 26;
      for (let i = 0; i < spec.coins; i++) {
        const t = i / (spec.coins - 1);
        const y = lerp(exitY, nextY, smooth(t)) + dsin(t * TAU * 0.5) * spec.coinArc;
        this.coins.push({ id: this.ids++, x: lerp(from, to, t), y: clamp(y, 40, C.GROUND_Y - 40) });
      }
    }
    if (spec.lava) {
      this.lava.push({
        id: this.ids++, x: (endX + C.PIPE_W + nextX) / 2, y: C.GROUND_Y + 60, phase: spec.lava.phase, height: spec.lava.height, r: 13,
      });
    }
  }

  private cull() {
    const back = this.dist - 520;
    if (this.gates.length && this.gates[0]!.x + C.PIPE_W < back) this.gates = this.gates.filter((g) => g.x + C.PIPE_W >= back);
    if (this.coins.length && this.coins.some((c) => c.x < back)) this.coins = this.coins.filter((c) => c.x >= back);
    if (this.orbs.some((o) => o.x < back)) this.orbs = this.orbs.filter((o) => o.x >= back);
    if (this.lava.some((l) => l.x < back)) this.lava = this.lava.filter((l) => l.x >= back);
    if (this.shots.some((s) => s.x < back || s.y < -60 || s.y > C.GROUND_Y + 10)) {
      this.shots = this.shots.filter((s) => s.x >= back && s.y >= -60 && s.y <= C.GROUND_Y + 10);
    }
  }
}

export const SPINNER_HALF = 60;
export const SPINNER_THICK = 7;

const near = (dx: number, dy: number, r: number) => dx * dx + dy * dy < r * r;

function hitsRect(cx: number, cy: number, r: number, x: number, y: number, w: number, h: number) {
  const dx = cx - clamp(cx, x, x + w);
  const dy = cy - clamp(cy, y, y + h);
  return dx * dx + dy * dy < r * r;
}

function hitsBar(cx: number, cy: number, r: number, g: Gate) {
  const ox = cx - (g.x + C.PIPE_W / 2);
  const oy = cy - g.gapY;
  const ux = dcos(g.angle);
  const uy = dsin(g.angle);
  const t = clamp(ox * ux + oy * uy, -SPINNER_HALF, SPINNER_HALF);
  return near(ox - ux * t, oy - uy * t, r);
}
