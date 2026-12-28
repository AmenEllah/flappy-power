import { DIFFICULTY_IDS, type DifficultyId, MAX_UPGRADE, SIM_VERSION, type Upgrades } from './config';
import { Input, type LoggedInput, Sim } from './sim';

export interface Replay {
  seed: number;
  difficulty: DifficultyId;
  upgrades: Upgrades;
  log: LoggedInput[];
}

export function replayOf(sim: Sim): Replay {
  return { seed: sim.seed, difficulty: sim.difficulty, upgrades: { ...sim.upgrades }, log: sim.log.slice() };
}

/** Steps a second simulation from recorded inputs. */
export class ReplayRunner {
  readonly sim: Sim;
  private next = 0;
  constructor(private readonly replay: Replay) {
    this.sim = new Sim(replay);
  }
  step() {
    const { log } = this.replay;
    while (this.next < log.length && log[this.next]!.tick <= this.sim.tick) this.sim.input(log[this.next++]!.input);
    this.sim.step();
    this.sim.drain();
  }
  get finished() { return this.sim.phase === 'dead' && this.next >= this.replay.log.length; }
}

/** Plays a replay to its end and returns the result, so a shared score is proven, not claimed. */
export function simulate(replay: Replay, maxTicks = 60 * 60 * 30): Sim {
  const r = new ReplayRunner(replay);
  for (let i = 0; i < maxTicks && !r.finished; i++) r.step();
  return r.sim;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Compact URL-safe text: a short header, then one or two bytes for each input. */
export function encodeReplay(r: Replay): string {
  const bytes: number[] = [SIM_VERSION, DIFFICULTY_IDS.indexOf(r.difficulty)];
  for (let s = 0; s < 32; s += 8) bytes.push((r.seed >>> s) & 255);
  const u = r.upgrades;
  bytes.push((u.duration << 4) | u.dash, (u.pull << 4) | u.charge);
  let last = 0;
  for (const { tick, input } of r.log) {
    let v = (tick - last) * 4 + input;
    last = tick;
    while (v > 127) {
      bytes.push((v & 127) | 128);
      v = Math.floor(v / 128);
    }
    bytes.push(v);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = Math.min(4, bytes.length - i + 1);
    for (let k = 0; k < chars; k++) out += B64[(n >> (18 - 6 * k)) & 63];
  }
  return out;
}

/** Returns null for anything that is not a valid replay from this version of the game. */
export function decodeReplay(text: string): Replay | null {
  if (text.length < 11 || text.length > 60000) return null;
  const bytes: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const ch of text) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    acc = ((acc << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >> bits) & 255);
    }
  }
  const difficulty = DIFFICULTY_IDS[bytes[1]!];
  if (bytes[0] !== SIM_VERSION || !difficulty) return null;
  const seed = bytes[2]! | (bytes[3]! << 8) | (bytes[4]! << 16) | (bytes[5]! << 24);
  const upgrades: Upgrades = { duration: bytes[6]! >> 4, dash: bytes[6]! & 15, pull: bytes[7]! >> 4, charge: bytes[7]! & 15 };
  if (Object.values(upgrades).some((n) => n > MAX_UPGRADE)) return null;
  const log: LoggedInput[] = [];
  let tick = 0;
  for (let i = 8; i < bytes.length; ) {
    let v = 0;
    let scale = 1;
    let b: number;
    do {
      if (i >= bytes.length || scale > 2 ** 28) return null;
      b = bytes[i++]!;
      v += (b & 127) * scale;
      scale *= 128;
    } while (b & 128);
    tick += Math.floor(v / 4);
    log.push({ tick, input: (v % 4) as Input });
  }
  return { seed, difficulty, upgrades, log };
}
