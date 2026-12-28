# Flappy Power

A 3D flappy game for phone and desktop. Fly through six worlds, charge your power by flying well, then smash straight through the pipes. Free, no sign-up, works offline.

**Play:** https://flappy-power.vercel.app/

## How to play

| | Phone | Keyboard and mouse |
|---|---|---|
| Flap | Tap anywhere (hold for a little extra height) | `Space`, `↑`, `W` or click |
| Dash, when power is full | Dash button, or swipe right | `Shift`, `X`, `D`, `→` or right-click |
| Pause | Pause button | `P` or `Esc` |
| Mute | Settings | `M` |

- Passing gates, collecting coins and skimming close to pipes fill your power. A dash smashes through anything.
- Every 10 gates in a row raise your score multiplier, up to ×5.
- After 14 gates a boss blocks the way. Dodge, grab the bolts, and dash into it to reach the next world. Each world brings a new kind of gate.
- **Daily** is one course a day, the same for everyone. Your best run flies with you as a ghost.
- **Challenge** makes a link to your run. Whoever opens it races your ghost on the same course.
- 12 birds, each with its own flight effect, plus hats, trails, upgrades, missions and 26 achievements.

## Development

Needs Node 22 or later.

```bash
npm install
npm run dev           # http://localhost:5173
npm test              # game rules, saves, music data and a balance check
npm run build         # type check, then build to dist/
npm run e2e           # plays the built game in a browser (needs Playwright)
npm run build:single  # the whole game as one HTML file, in dist-single/
```

### Where things are

| Folder | What it holds |
|---|---|
| `src/core` | The game rules. No graphics, no sound, no clock: the same seed and inputs always give the same run. |
| `src/meta` | Saves, shop, missions, achievements, daily course. |
| `src/render` | The Three.js view. Every model is built in code. |
| `src/audio` | Music and effects, synthesised with Web Audio. There are no audio files. |
| `src/ui` | Menus and heads-up display, in plain DOM. |
| `src/app.ts` | Connects the above: input, clock, runs, sharing. |

Ghosts, daily bests and challenge links all store inputs, not positions. A shared score is worked out by flying the run again. **If you change anything in `src/core` that affects a run, raise `SIM_VERSION` in `config.ts`**, so old links are refused instead of playing back wrongly.

To add a bird, add it to `SKINS` in `src/meta/cosmetics.ts` and give it a flight effect in `src/render/signature.ts`. A test fails if two birds share one.

### Deployment

Vercel builds and publishes `main` (see `vercel.json`). GitHub Pages serves this repository unbuilt, so `index.html` sends visitors there on to Vercel and brings their version 1 save along; the root `service-worker.js` clears the version 1 offline copy on that address.

The plans for version 1 are kept in `docs/archive`.
