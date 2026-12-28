export type Feature =
  | 'chick' | 'crest' | 'parrot' | 'bow' | 'owl' | 'robot' | 'phoenix' | 'spirit' | 'penguin' | 'toucan' | 'cube' | 'gold';
export type Unlock = { score: number } | { coins: number };

export interface Skin {
  id: string;
  name: string;
  unlock: Unlock;
  feature: Feature;
  body: string;
  belly: string;
  wing: string;
  beak: string;
  glow: string;
  /** What this bird leaves behind it in the air. Drawn in render/signature.ts. */
  effect: string;
}
/** The first eight keep their order from version 1, where saves stored an index. */
export const SKINS: Skin[] = [
  { id: 'sunny', name: 'Sunny', unlock: { score: 0 }, feature: 'chick', body: '#ffc71f', belly: '#fff1b8', wing: '#ff9f0f', beak: '#ff6a2b', glow: '#ffe27a', effect: 'Sunbeams' },
  { id: 'bubble', name: 'Bubble', unlock: { score: 10 }, feature: 'crest', body: '#2fb4ff', belly: '#d9f4ff', wing: '#0b7fe0', beak: '#ffb829', glow: '#9adfff', effect: 'Splashes' },
  { id: 'mint', name: 'Mint', unlock: { score: 20 }, feature: 'parrot', body: '#33cf7a', belly: '#e2ffd0', wing: '#0f9e6d', beak: '#ff5a5f', glow: '#a6ffcb', effect: 'Leaves' },
  { id: 'rose', name: 'Rose', unlock: { score: 30 }, feature: 'bow', body: '#ff6f91', belly: '#ffe0e8', wing: '#e8336d', beak: '#ffa62b', glow: '#ffb8cb', effect: 'Petals' },
  { id: 'violet', name: 'Violet', unlock: { score: 40 }, feature: 'owl', body: '#8f6bf2', belly: '#e9dfff', wing: '#6438d6', beak: '#ffc021', glow: '#cdbaff', effect: 'Stardust' },
  { id: 'cyber', name: 'Cyber', unlock: { score: 50 }, feature: 'robot', body: '#d7e2ee', belly: '#8ea3b8', wing: '#24d0ea', beak: '#3a4a60', glow: '#5df0ff', effect: 'Lasers' },
  { id: 'lava', name: 'Lava', unlock: { score: 60 }, feature: 'phoenix', body: '#ff5a1f', belly: '#ffd36b', wing: '#d3201f', beak: '#ffd21f', glow: '#ff9a4d', effect: 'Flames' },
  { id: 'ghost', name: 'Ghost', unlock: { score: 70 }, feature: 'spirit', body: '#e8f0ff', belly: '#ffffff', wing: '#b9c9ea', beak: '#7da2ff', glow: '#dbe7ff', effect: 'Spirits' },
  { id: 'waddle', name: 'Waddle', unlock: { coins: 250 }, feature: 'penguin', body: '#27324f', belly: '#ffffff', wing: '#1a2238', beak: '#ff9a1f', glow: '#a9c4ff', effect: 'Snowflakes' },
  { id: 'tango', name: 'Tango', unlock: { coins: 500 }, feature: 'toucan', body: '#23262e', belly: '#fff3c9', wing: '#15171d', beak: '#ff8a00', glow: '#ffd08a', effect: 'Music' },
  { id: 'cubey', name: 'Cubey', unlock: { coins: 900 }, feature: 'cube', body: '#ff5fb0', belly: '#ffd9ee', wing: '#c93a86', beak: '#ffd21f', glow: '#ff9fd0', effect: 'Blocks' },
  { id: 'midas', name: 'Midas', unlock: { coins: 2000 }, feature: 'gold', body: '#f5b52a', belly: '#ffe9a3', wing: '#d08d10', beak: '#fff0b0', glow: '#ffe27a', effect: 'Gold coins' },
];

export type HatId = 'none' | 'party' | 'beanie' | 'cap' | 'propeller' | 'headphones' | 'wizard' | 'crown' | 'halo';
export const HATS: { id: HatId; name: string; coins: number }[] = [
  { id: 'none', name: 'No hat', coins: 0 },
  { id: 'party', name: 'Party hat', coins: 60 },
  { id: 'cap', name: 'Cap', coins: 100 },
  { id: 'beanie', name: 'Beanie', coins: 140 },
  { id: 'headphones', name: 'Headphones', coins: 220 },
  { id: 'propeller', name: 'Propeller', coins: 320 },
  { id: 'wizard', name: 'Wizard hat', coins: 450 },
  { id: 'crown', name: 'Crown', coins: 800 },
  { id: 'halo', name: 'Halo', coins: 1200 },
];

export type TrailId = 'none' | 'feathers' | 'bubbles' | 'sparks' | 'hearts' | 'rainbow' | 'fire';
export const TRAILS: { id: TrailId; name: string; coins: number; swatch: string }[] = [
  { id: 'none', name: 'No trail', coins: 0, swatch: '#ffffff55' },
  { id: 'feathers', name: 'Feathers', coins: 50, swatch: '#ffffff' },
  { id: 'bubbles', name: 'Bubbles', coins: 120, swatch: '#7fd8ff' },
  { id: 'sparks', name: 'Sparks', coins: 200, swatch: '#ffe36b' },
  { id: 'hearts', name: 'Hearts', coins: 300, swatch: '#ff7fa8' },
  { id: 'rainbow', name: 'Rainbow', coins: 600, swatch: 'linear-gradient(135deg,#ff5a5f,#ffc21a,#5ad36f,#2fb4ff,#a06bff)' },
  { id: 'fire', name: 'Fire', coins: 900, swatch: 'linear-gradient(135deg,#ffe36b,#ff7a1f,#d3201f)' },
];

export type UpgradeId = 'duration' | 'dash' | 'pull' | 'charge';
export const UPGRADES: { id: UpgradeId; name: string; blurb: (level: number) => string }[] = [
  { id: 'duration', name: 'Longer power-ups', blurb: (l) => `Power-ups last ${l * 12}% longer` },
  { id: 'dash', name: 'Longer dash', blurb: (l) => `Dash lasts ${Math.round((l * 5 * 100) / 45)}% longer` },
  { id: 'pull', name: 'Coin pull', blurb: (l) => `Pulls in coins, reach ${l} of 5` },
  { id: 'charge', name: 'Head start', blurb: (l) => `Start each run with ${l * 15}% power` },
];
export const upgradeCost = (level: number) => [80, 180, 350, 600, 1000][level] ?? Infinity;
