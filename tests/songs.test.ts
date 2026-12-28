import { expect, it } from 'vitest';
import { BOSS_SONG, SONGS } from '../src/audio/songs';
import { BIOMES } from '../src/core/config';
it('has a full song for each world', () => {
  expect(SONGS).toHaveLength(BIOMES.length);
  for (const s of [...SONGS, BOSS_SONG]) {
    expect(s.tune).toHaveLength(32);
    expect(s.arp).toHaveLength(16);
    expect(s.chords).toHaveLength(4);
    for (const p of [s.bass, s.kick, s.snare, s.hat]) expect(p).toMatch(/^[x.]{16}$/);
  }
});
