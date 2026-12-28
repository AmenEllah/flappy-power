import { describe, expect, it } from 'vitest';
import { SKINS } from '../src/meta/cosmetics';
import type { Burst } from '../src/render/particles';
import { SIGNATURES } from '../src/render/signature';

/** What a bird puts in the air in two seconds of flight, as a sorted list of shape and colour. */
function recipe(id: string): string {
  const seen = new Set<string>();
  const emit = (b: Burst) => { for (const c of [b.color].flat()) seen.add(`${b.shape}:${c}`); };
  for (let i = 0; i < 600; i++) SIGNATURES[id]!.fly(emit, 0, 5, i / 60);
  SIGNATURES[id]!.flap(emit, 0, 5);
  return [...seen].sort().join(' ');
}

describe('flight effects', () => {
  it('gives every bird one, and no two alike', () => {
    expect(Object.keys(SIGNATURES).sort()).toEqual(SKINS.map((s) => s.id).sort());
    expect(new Set(SKINS.map((s) => recipe(s.id))).size).toBe(SKINS.length);
    expect(new Set(SKINS.map((s) => s.effect)).size).toBe(SKINS.length);
    expect(new Set(SKINS.map((s) => SIGNATURES[s.id]!.dash.join())).size).toBe(SKINS.length);
  });
  it('keeps every trail light enough for a phone', () => {
    for (const s of SKINS) {
      let alive = 0;
      const emit = (b: Burst) => { alive += (b.n ?? 1) * (b.life ?? 0.7) * 0.8; };
      for (let i = 0; i < 600; i++) SIGNATURES[s.id]!.fly(emit, 0, 5, i / 60);
      expect(alive / 10, s.id).toBeLessThan(160);
    }
  });
});
