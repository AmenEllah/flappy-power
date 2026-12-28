// Plays the built game in a real browser. Run `npm run build` first, then `npm run e2e`.
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'error' });
const URL_ = 'http://localhost:4199/?test';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
/** Animation frames are switched off in these pages, so poll on a timer. */
const POLL = { polling: 100, timeout: 20000 };
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(detail)}`}`);
  if (!ok) failures.push(name);
};

/** Opens the game with its clock stopped; `run(seconds)` moves it on. */
async function open(options = {}, storage = {}, url = URL_) {
  const context = await browser.newContext({ viewport: { width: 420, height: 700 }, ...options });
  await context.addInitScript((s) => {
    window.requestAnimationFrame = () => 0;
    if (!sessionStorage.seeded) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    sessionStorage.seeded = '1';
  }, storage);
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction('window.app', null, POLL);
  await page.evaluate(() => {
    // Software rendering is slow. The game runs every frame, but only one in twenty is drawn.
    const { view } = window.app;
    view.setTier('low');
    const draw = view.render.bind(view);
    let n = 0;
    view.render = (frame) => { if (n++ % 20 === 0) draw(frame); };
  });
  page.run = (seconds) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.app.advance(1 / 60); }, Math.round(seconds * 60));
  page.state = () => page.evaluate(() => ({ state: app.state, phase: app.sim.phase, y: app.sim.y, vy: app.sim.vy, tick: app.sim.tick, score: app.sim.score }));
  return page;
}
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('flappy-power-save-v2')));

async function playing() {
  const p = await open();
  await p.keyboard.press('Space');
  await p.run(0.2);
  check('Space on the menu starts a run', (await p.state()).phase === 'ready');
  await p.keyboard.down('Space');
  await p.run(0.05);
  await p.keyboard.up('Space');
  let s = await p.state();
  check('Space flaps', s.phase === 'play' && s.vy < 0, s);
  await p.keyboard.press('KeyP');
  await p.run(0.1);
  const at = (await p.state()).tick;
  await p.run(0.5);
  s = await p.state();
  check('P pauses', s.state === 'paused' && s.tick === at, s);
  await p.click('text=Resume');
  await p.run(0.3);
  check('Resume waits for a tap', (await p.state()).tick === at);
  await p.mouse.click(200, 400);
  // Everything here happens in one go, so the short lock on the result is still on.
  const early = await p.evaluate(() => {
    for (let i = 0; i < 600 && app.state !== 'over'; i++) app.advance(1 / 60);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    return app.state;
  });
  s = await p.state();
  check('falling ends the run and shows the result', s.state === 'over' && (await p.locator('text=Fly again').count()) === 1, s);
  check('a tap meant for the bird does not restart at once', early === 'over', early);
  await p.waitForTimeout(550);
  await p.keyboard.press('Space');
  await p.run(0.1);
  check('Space then starts again', (await p.state()).phase === 'ready');
  check('the run was counted once', (await save(p)).life.runs === 1);
  check('no errors while playing', !p.errors.length, p.errors);
}

async function touch() {
  const p = await open({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  await p.tap('text=Fly');
  await p.run(0.2);
  await p.touchscreen.tap(200, 500);
  await p.run(0.05);
  check('a tap on the screen flaps', (await p.state()).phase === 'play');
  await p.evaluate(() => { app.sim.power = 100; });
  await p.run(0.05);
  await p.tap('.dash', { force: true }); // It throbs when full, so it never counts as still.
  await p.run(0.1);
  check('the dash button dashes', (await p.evaluate(() => app.sim.stats.dashes)) === 1);
  await p.tap('[aria-label=Pause]');
  await p.tap('text=Home');
  await p.run(0.1);
  check('Home returns to the menu', (await p.state()).state === 'menu');
  for (const name of ['Birds', 'Goals', 'Daily']) {
    await p.tap(`.row >> text=${name}`);
    const wide = await p.evaluate(() => { const e = document.querySelector('.over > *'); return e.scrollWidth - e.clientWidth; });
    check(`${name} opens and fits the screen`, wide <= 0, wide);
    await p.keyboard.press('Escape');
  }
  check('no errors on a phone', !p.errors.length, p.errors);
}

async function progress() {
  const v1 = { 'flappy-power-save-v1': JSON.stringify({ best: 33, coins: 400, skin: 2, difficulty: 'chill', achievements: ['first10'], lifetime: { runs: 900 } }) };
  const p = await open({}, v1);
  check('version 1 progress is kept', (await p.locator('.menu .purse').innerText()).includes('400'));
  await p.click('.row >> text=Birds');
  await p.click('text=Waddle');
  let s = await save(p);
  check('buying a bird charges for it and puts it on', s.coins === 150 && s.skin === 'waddle' && s.owned.includes('skin:waddle'), s);
  await p.click('text=Midas');
  check('a bird you cannot afford stays locked', (await save(p)).coins === 150);
  await p.reload();
  await p.waitForFunction('window.app', null, POLL);
  s = await p.evaluate(() => app.save);
  check('progress survives a reload', s.coins === 150 && s.skin === 'waddle' && s.best === 33);
  check('no errors in the shop', !p.errors.length, p.errors);

  const q = await open({}, {}, `${URL_}#v1=${encodeURIComponent(JSON.stringify(v1))}`);
  check('a save carried over from the old address is kept', (await q.locator('.menu .purse').innerText()).includes('400') && !q.url().includes('#'));
}

async function challenge() {
  const p = await open({ permissions: ['clipboard-read', 'clipboard-write'] });
  await p.keyboard.press('Space');
  // Fly level by hand until a few gates have gone by.
  const score = await p.evaluate(() => {
    const { sim } = app;
    for (let i = 0; i < 5000 && app.state === 'play'; i++) {
      const g = sim.gates.find((x) => x.x + 64 > sim.dist - 10);
      if (sim.phase === 'ready' || (g && sim.score < 6 && sim.y > g.gapY + 18 && sim.vy > 0)) {
        sim.input(0);
        sim.input(1);
      }
      app.advance(1 / 60);
    }
    for (let i = 0; i < 90; i++) app.advance(1 / 60);
    return sim.score;
  });
  await p.waitForTimeout(550);
  await p.click('text=Challenge');
  await p.waitForSelector('.toast');
  const link = (await p.evaluate(() => navigator.clipboard.readText())).match(/https?:\S+/)?.[0] ?? '';
  const q = await open({}, {}, link.replace('/#', '/?test#'));
  check('a challenge link opens with the proven score', score > 0 && (await q.locator('.result .big').innerText()) === String(score), { score, link });
  await q.click('text=Race the ghost');
  await q.keyboard.press('Space');
  await q.run(1);
  check('the ghost flies along', await q.evaluate(() => app.ghost.sim.phase === 'play' && app.ghost.sim.tick === app.sim.tick));
  const bad = await open({}, {}, `${URL_}#c=AQEnonsense`);
  check('a broken link is explained', (await bad.locator('.toast').innerText()).includes('does not work'));
}

async function offline() {
  const p = await open();
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(async () => (await caches.keys()).some((k) => k.includes('v3')), null, POLL);
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForFunction('window.app', null, POLL);
  check('starts with no network', await p.evaluate(() => document.fonts.load('20px "Bagel Fat One"').then((f) => f.length > 0)));
}

const jobs = [playing, touch, progress, challenge, offline];
// Three at a time: software rendering is heavy, and starved pages time out.
const queue = [...jobs];
await Promise.all([1, 2, 3].map(async () => {
  for (let job; (job = queue.shift()); ) await job().catch((e) => check(job.name, false, String(e).slice(0, 600)));
}));
await browser.close();
await server.close();
console.log(failures.length ? `\n${failures.length} failed` : '\nAll passed');
process.exit(failures.length ? 1 : 0);
