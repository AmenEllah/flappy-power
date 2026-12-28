# Flappy Power 2 — design

## Intent
The owner asked to "take this game as far as it can go, even if you have to change the stack."
That means: a game people would pick over any other flappy clone. It must still start in one tap,
restart instantly, run on a phone, and need no server.

## Goals
- Keep the feel: the tuned v1 physics (gravity, flap impulse, input buffer, hold boost) carry over.
- Make the title true: a **Power** meter that you earn by flying well and spend on a pipe-smashing dash.
- Every ~30 seconds shows something new: six worlds, each with its own obstacle, each ending in a boss.
- A 3D toy-diorama look that reads clearly at speed.
- Reasons to come back: missions, shop, upgrades, daily course, and challenge links that race a ghost.
- Existing players keep their best score, coins, skins and achievements.

## Non-goals
Accounts, servers, online leaderboards, ads, analytics.

## What would make it a failure
A slow start, a delay between dying and flying again, unfair hits, or a phone that cannot hold frame rate.

## Approaches considered
1. **Polish the single canvas file.** Safe, but capped: flat shapes, one 1,600-line closure, untestable.
2. **2D engine (Pixi or Phaser).** Faster drawing, but needs hand-made art to look better.
3. **Three.js, TypeScript, Vite (chosen).** Real light, shadow and depth from code-built models, so no
   asset pipeline. Costs about 200 KB gzipped and needs a build step.

## Architecture
- `src/core` — deterministic simulation. No DOM, no Three, no `Math.random`, no `Math.sin`.
  Same seed + same inputs = same run on every device. Tested in Node, including by a bot.
- `src/render` — reads the simulation state each frame and draws it. Never changes it.
- `src/audio` — synthesised music and effects. No audio files.
- `src/meta` — save data, missions, achievements, shop, daily course, challenge codes.
- `src/ui` — DOM menus and HUD over the canvas, so text is sharp and controls are accessible.
- `src/app.ts` — the only place that connects them: fixed 60 Hz step, simulation events fan out to
  sound, particles, HUD and progress.

## Key rules
- Courses are laid out by distance and seeded per gate, so skill never changes the course.
- Dash: full meter only; 0.75 s invulnerable, smashes gates, destroys projectiles, damages bosses.
- Daily and challenge runs ignore upgrades and revives, so scores compare fairly.
- A challenge link carries the seed, the score and the recorded inputs. The friend's device re-simulates
  the run as a ghost.

## Deployment
Vercel builds from `vercel.json`. GitHub Pages builds from a workflow (Pages source must be set to
"GitHub Actions"). If Pages still serves the raw source, the page forwards to the Vercel site.
