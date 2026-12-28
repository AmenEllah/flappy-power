import { hashString } from '../core/dmath';
import type { Save } from './save';

export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const dayIndex = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y!, m! - 1, d!) / 86400000);
};
export const dailySeed = (key: string) => hashString(`flappy-power:${key}`);
export const dailyNumber = (key: string) => dayIndex(key) - dayIndex('2026-06-01');

/** Starts a new day's record if the stored one is old. */
export function openDaily(s: Save, key = dayKey()): Save['daily'] {
  if (s.daily.key !== key) s.daily = { key, best: 0, tries: 0, replay: '' };
  return s.daily;
}
export function countDailyTry(s: Save, key: string) {
  openDaily(s, key).tries += 1;
  if (s.streak.last === key) return;
  s.streak.count = s.streak.last && dayIndex(key) - dayIndex(s.streak.last) === 1 ? s.streak.count + 1 : 1;
  s.streak.last = key;
}
export function liveStreak(s: Save, key = dayKey()): number {
  return s.streak.last && dayIndex(key) - dayIndex(s.streak.last) <= 1 ? s.streak.count : 0;
}
export function untilTomorrow(now = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const min = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}
