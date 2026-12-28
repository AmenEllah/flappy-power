/** Music data. Notes are scale degrees (0 = root), so every part always fits the harmony. */
export interface Song {
  bpm: number;
  /** MIDI note of the root. */
  root: number;
  scale: number[];
  /** One chord root per bar. */
  chords: number[];
  /** Eighth notes over four bars; null rests. */
  tune: (number | null)[];
  /** Chord-tone index for each sixteenth. */
  arp: (number | null)[];
  bass: string;
  kick: string;
  snare: string;
  hat: string;
  lead: 'marimba' | 'whistle' | 'saw' | 'bell' | 'brass' | 'glass';
  pluck: 'uke' | 'twang' | 'synth' | 'ice' | 'dark' | 'space';
  pad: number;
  echo: number;
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];
const _ = null;

export const SONGS: Song[] = [
  { // Meadow: a stroll
    bpm: 116, root: 60, scale: MAJOR, chords: [0, 4, 5, 3],
    tune: [4, _, 4, 5, 7, _, 4, _, 6, _, 6, 5, 4, _, 1, _, 5, _, 4, 5, 7, _, 9, _, 8, 7, 5, _, 4, _, _, _],
    arp: [0, _, 2, _, 1, _, 2, 1, 0, _, 2, _, 1, _, 2, _],
    bass: 'x..x..x...x.x...', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx',
    lead: 'marimba', pluck: 'uke', pad: 0.25, echo: 0.12,
  },
  { // Canyon: a slow ride
    bpm: 104, root: 57, scale: HARMONIC, chords: [0, 0, 3, 4],
    tune: [7, _, _, 8, 7, 4, _, _, 7, _, 9, 8, 7, _, _, _, 5, _, _, 7, 5, 3, _, _, 4, _, 6, _, 8, _, 6, _],
    arp: [0, _, _, 2, 1, _, 2, _, 0, _, _, 2, 1, 2, 1, _],
    bass: 'x.....x.x.....x.', kick: 'x.....x.x.......', snare: '....x.......x..x', hat: 'x..xx..xx..xx..x',
    lead: 'whistle', pluck: 'twang', pad: 0.2, echo: 0.25,
  },
  { // Neon City: night drive
    bpm: 122, root: 57, scale: MINOR, chords: [0, 5, 2, 6],
    tune: [4, _, _, 4, _, 3, 4, _, 7, _, _, 5, _, 4, _, _, 4, _, _, 4, _, 5, 6, _, 8, _, 7, _, 6, _, 4, _],
    arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 2, 1],
    bass: 'x.x.x.x.x.x.x.x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    lead: 'saw', pluck: 'synth', pad: 0.5, echo: 0.3,
  },
  { // Snow Peaks: bells
    bpm: 100, root: 64, scale: MINOR, chords: [0, 5, 3, 4],
    tune: [7, _, 9, _, 11, _, 9, _, 7, _, 5, _, 4, _, _, _, 5, _, 7, _, 9, _, 7, _, 8, _, 6, _, 4, _, _, _],
    arp: [0, _, 1, _, 2, _, 3, _, 2, _, 1, _, 2, _, 1, _],
    bass: 'x.......x...x...', kick: 'x.........x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.',
    lead: 'bell', pluck: 'ice', pad: 0.55, echo: 0.35,
  },
  { // Volcano: a march
    bpm: 128, root: 50, scale: HARMONIC, chords: [0, 0, 5, 4],
    tune: [7, 7, _, 7, 8, _, 7, _, 9, _, 8, 7, 6, _, _, _, 5, 5, _, 5, 7, _, 5, _, 6, _, 8, _, 11, _, _, _],
    arp: [0, _, 0, 1, _, 0, 2, _, 0, _, 0, 1, _, 2, 1, _],
    bass: 'x.xxx.x.x.xxx.x.', kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx',
    lead: 'brass', pluck: 'dark', pad: 0.35, echo: 0.15,
  },
  { // Orbit: weightless
    bpm: 94, root: 53, scale: LYDIAN, chords: [0, 1, 4, 5],
    tune: [9, _, _, _, 11, _, 8, _, _, _, 7, _, 8, _, _, _, 11, _, _, _, 13, _, 11, _, _, 9, _, _, 8, _, _, _],
    arp: [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1],
    bass: 'x.........x.....', kick: 'x.......x.......', snare: '............x...', hat: '..x...x...x..xx.',
    lead: 'glass', pluck: 'space', pad: 0.7, echo: 0.45,
  },
];
export const BOSS_SONG: Song = {
  bpm: 138, root: 52, scale: HARMONIC, chords: [0, 0, 5, 4],
  tune: [0, 0, 7, _, 6, _, 7, _, 0, 0, 8, _, 7, _, 6, _, 5, 5, 9, _, 8, _, 7, _, 6, _, 8, _, 11, _, 13, _],
  arp: [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 3, 2, 1],
  bass: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: '..x...x...x...x.',
  lead: 'brass', pluck: 'dark', pad: 0.3, echo: 0.12,
};
