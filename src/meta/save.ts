import { type DifficultyId, DIFFICULTY_IDS, MAX_UPGRADE, NO_UPGRADES, type Upgrades } from '../core/config';
import { HATS, type HatId, SKINS, TRAILS, type TrailId } from './cosmetics';
import { type Mission, newMission } from './missions';

export type Quality = 'auto' | 'high' | 'medium' | 'low';
export interface Settings {
  music: number;
  sfx: number;
  shake: boolean;
  flash: boolean;
  haptics: boolean;
  dashOnLeft: boolean;
  quality: Quality;
}
export interface Lifetime {
  runs: number;
  gates: number;
  near: number;
  coins: number;
  orbs: number;
  smashed: number;
  dashes: number;
  bosses: number;
  shieldSaves: number;
  revives: number;
  ticks: number;
  challengesWon: number;
}
export interface RunRecord { score: number; gates: number; difficulty: DifficultyId; daily: boolean; date: number }

export interface Save {
  version: 2;
  coins: number;
  /** Highest score ever, on any difficulty. Unlocks birds. */
  best: number;
  bestBy: Record<DifficultyId, number>;
  difficulty: DifficultyId;
  skin: string;
  hat: HatId;
  trail: TrailId;
  owned: string[];
  upgrades: Upgrades;
  achievements: string[];
  missions: Mission[];
  missionsDone: number;
  life: Lifetime;
  runs: RunRecord[];
  daily: { key: string; best: number; tries: number; replay: string };
  streak: { count: number; last: string };
  settings: Settings;
  taught: string[];
}

export const SAVE_KEY = 'flappy-power-save-v2';
const V1_KEY = 'flappy-power-save-v1';

export function freshSave(): Save {
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s: Save = {
    version: 2, coins: 0, best: 0, bestBy: { chill: 0, classic: 0, insane: 0 }, difficulty: 'classic',
    skin: 'sunny', hat: 'none', trail: 'none', owned: [], upgrades: { ...NO_UPGRADES }, achievements: [], missions: [], missionsDone: 0,
    life: { runs: 0, gates: 0, near: 0, coins: 0, orbs: 0, smashed: 0, dashes: 0, bosses: 0, shieldSaves: 0, revives: 0, ticks: 0, challengesWon: 0 },
    runs: [], daily: { key: '', best: 0, tries: 0, replay: '' }, streak: { count: 0, last: '' },
    settings: { music: 0.7, sfx: 0.9, shake: !calm, flash: !calm, haptics: true, dashOnLeft: false, quality: 'auto' },
    taught: [],
  };
  while (s.missions.length < 3) s.missions.push(newMission(s.missions, 0));
  return s;
}

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

/** Fills gaps and drops nonsense, so an old or damaged save can never stop the game from starting. */
export function repair(raw: unknown): Save {
  const s = freshSave();
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Partial<Save>;
  s.coins = Math.floor(num(r.coins));
  s.best = Math.floor(num(r.best));
  for (const d of DIFFICULTY_IDS) s.bestBy[d] = Math.floor(num(r.bestBy?.[d]));
  if (r.difficulty && DIFFICULTY_IDS.includes(r.difficulty)) s.difficulty = r.difficulty;
  s.owned = Array.isArray(r.owned) ? r.owned.filter((x) => typeof x === 'string') : [];
  if (SKINS.some((k) => k.id === r.skin)) s.skin = r.skin!;
  if (HATS.some((k) => k.id === r.hat)) s.hat = r.hat!;
  if (TRAILS.some((k) => k.id === r.trail)) s.trail = r.trail!;
  for (const k of Object.keys(s.upgrades) as (keyof Upgrades)[]) s.upgrades[k] = Math.min(MAX_UPGRADE, Math.floor(num(r.upgrades?.[k])));
  s.achievements = Array.isArray(r.achievements) ? r.achievements.filter((x) => typeof x === 'string') : [];
  s.missionsDone = Math.floor(num(r.missionsDone));
  if (Array.isArray(r.missions)) {
    const ok = r.missions.filter((m) => m && typeof m.id === 'string' && num(m.target, -1) > 0);
    s.missions = ok.slice(0, 3).map((m) => ({ id: m.id, target: m.target, progress: num(m.progress), reward: num(m.reward, 25) }));
    while (s.missions.length < 3) s.missions.push(newMission(s.missions, s.missionsDone));
  }
  for (const k of Object.keys(s.life) as (keyof Lifetime)[]) s.life[k] = Math.floor(num(r.life?.[k]));
  if (Array.isArray(r.runs)) s.runs = r.runs.filter((x) => x && Number.isFinite(x.score)).slice(0, 10);
  if (r.daily && typeof r.daily.key === 'string') {
    s.daily = { key: r.daily.key, best: num(r.daily.best), tries: num(r.daily.tries), replay: typeof r.daily.replay === 'string' ? r.daily.replay : '' };
  }
  if (r.streak && typeof r.streak.last === 'string') s.streak = { count: num(r.streak.count), last: r.streak.last };
  if (r.settings) {
    const t = r.settings;
    s.settings.music = Math.min(1, num(t.music, s.settings.music));
    s.settings.sfx = Math.min(1, num(t.sfx, s.settings.sfx));
    for (const k of ['shake', 'flash', 'haptics', 'dashOnLeft'] as const) if (typeof t[k] === 'boolean') s.settings[k] = t[k];
    if (['auto', 'high', 'medium', 'low'].includes(t.quality)) s.settings.quality = t.quality;
  }
  s.taught = Array.isArray(r.taught) ? r.taught.filter((x) => typeof x === 'string') : [];
  return s;
}

/**
 * Brings version 1 progress across: best score, coins, bird, achievements and preferences.
 * Lifetime runs and pipes start again, because version 1 added to them on every pipe and the totals are wrong.
 */
export function migrateV1(get: (k: string) => string | null): Save | null {
  let raw: Record<string, any> | null = null;
  try {
    raw = JSON.parse(get(V1_KEY) ?? 'null');
  } catch {
    raw = null;
  }
  const legacyBest = Number(get('flappy-power-best') ?? 0) || 0;
  const legacyCoins = Number(get('flappy-power-coins') ?? 0) || 0;
  if (!raw && !legacyBest && !legacyCoins) return null;
  const s = freshSave();
  s.best = Math.floor(Math.max(num(raw?.best), legacyBest));
  s.coins = Math.floor(raw ? num(raw.coins) : legacyCoins);
  const d = raw?.difficulty ?? get('flappy-power-diff');
  if (DIFFICULTY_IDS.includes(d)) s.difficulty = d;
  s.bestBy.classic = s.best;
  const skin = SKINS[Number(raw?.skin ?? get('flappy-power-skin') ?? 0)];
  if (skin && 'score' in skin.unlock && skin.unlock.score <= s.best) s.skin = skin.id;
  if (Array.isArray(raw?.achievements)) s.achievements = raw.achievements.filter((x: unknown) => typeof x === 'string');
  s.life.coins = s.coins;
  s.life.shieldSaves = Math.floor(num(raw?.lifetime?.shieldSaves));
  s.life.revives = Math.floor(num(raw?.lifetime?.revives));
  if (raw?.muted === true || get('flappy-power-muted') === '1') {
    s.settings.music = 0;
    s.settings.sfx = 0;
  }
  if (typeof raw?.settings?.shake === 'boolean') s.settings.shake = raw.settings.shake;
  if (typeof raw?.settings?.flash === 'boolean') s.settings.flash = raw.settings.flash;
  return s;
}

/** Players sent here from the old address bring their version 1 save in the link (see index.html). */
export function carriedSave(hash: string): Record<string, string> | null {
  if (!hash.startsWith('#v1=')) return null;
  try {
    const o = JSON.parse(decodeURIComponent(hash.slice(4)));
    return o && typeof o === 'object' ? o : null;
  } catch {
    return null;
  }
}

/** Storage can be blocked (private windows, embedded frames). The game then runs without saving. */
export function loadSave(): Save {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (text) return repair(JSON.parse(text));
    const carried = carriedSave(location.hash);
    if (carried) history.replaceState(null, '', location.pathname + location.search);
    const old = migrateV1((k) => localStorage.getItem(k) ?? carried?.[k] ?? null);
    if (old) return old;
  } catch {
    /* fall through to a new save */
  }
  return freshSave();
}
export function storeSave(s: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* nothing to do */
  }
}

export function owns(s: Save, kind: 'skin' | 'hat' | 'trail', id: string): boolean {
  if (id === 'none') return true;
  if (kind === 'skin') {
    const u = SKINS.find((k) => k.id === id)?.unlock;
    if (u && 'score' in u) return s.best >= u.score;
  }
  return s.owned.includes(`${kind}:${id}`);
}
