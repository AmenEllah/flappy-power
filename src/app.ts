import { Audio } from './audio/audio';
import { BIOMES, type DifficultyId, NO_UPGRADES, POWERUPS, REVIVE_COST } from './core/config';
import { decodeReplay, encodeReplay, type Replay, replayOf, ReplayRunner, simulate } from './core/replay';
import { Input, Sim, type SimEvent } from './core/sim';
import { HATS, SKINS, TRAILS, UPGRADES, upgradeCost } from './meta/cosmetics';
import { dailyNumber, dailySeed, openDaily } from './meta/daily';
import { type Mode, RunLedger } from './meta/ledger';
import { missionLabel } from './meta/missions';
import { loadSave, owns, type Save, storeSave } from './meta/save';
import { portraits } from './render/bird';
import { BOSSES } from './render/boss';
import { type Tier, View } from './render/view';
import { Ui } from './ui/ui';

/** `held` waits for a tap before the clock runs again, after a pause or a second chance. */
type State = 'menu' | 'play' | 'held' | 'paused' | 'dying' | 'over';

const HOME = 'https://flappy-power.vercel.app/';
const TIERS: Tier[] = ['high', 'medium', 'low'];
const STEP = 1 / 60;
/** Taps meant for the bird must not press a button that has just appeared. */
const RESULT_DELAY = 0.85;
const RESULT_LOCK = 0.45;

const touch = matchMedia('(pointer: coarse)');

export class App {
  readonly save: Save = loadSave();
  private readonly view: View;
  private readonly audio = new Audio();
  private readonly ui: Ui;

  state: State = 'menu';
  sim = new Sim({ seed: 1, difficulty: 'classic' });
  private mode: Mode = { kind: 'free' };
  private ledger: RunLedger | null = null;
  private ghost: ReplayRunner | null = null;
  private challenge: { replay: Replay; score: number } | null = null;

  private last = 0;
  private acc = 0;
  private freeze = 0;
  private timer = 0;
  private lockedUntil = 0;
  private prev = { dist: 0, y: 0, lunge: 0 };
  private ghostPrev = { dist: 0, y: 0 };
  private bestBefore = 0;
  private cheered = false;
  private warmQueue = [1, 2, 3, 4, 5];
  private warmIn = 1.2;
  private pace = { frames: 0, time: 0, slow: 0 };
  private volumes = { music: 0.7, sfx: 0.9 };
  private images: Map<string, string> | null = null;
  private swipe: { id: number; x: number; y: number; at: number } | null = null;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.view = new View(canvas);
    this.ui = new Ui(root, this.save, {
      play: (mode) => this.start(mode),
      dash: () => this.dash(),
      pause: () => this.pause(),
      resume: () => this.hold('Tap to carry on', 'Press Space to carry on'),
      retry: () => this.retry(),
      home: () => this.goHome(),
      revive: () => this.revive(),
      share: () => void this.share(),
      acceptChallenge: () => this.challenge && this.start({ kind: 'challenge', target: this.challenge.score }),
      equip: (kind, id) => {
        if (kind === 'skin') this.save.skin = id;
        else if (kind === 'hat') this.save.hat = id as Save['hat'];
        else this.save.trail = id as Save['trail'];
        this.applyLook();
        this.store();
      },
      buy: (kind, id) => this.buy(kind, id),
      changed: () => this.applySettings(),
      sound: (kind) => {
        this.audio.unlock();
        this.audio.ui(kind);
      },
      portraits: () => (this.images ??= portraits([...SKINS.map((skin) => ({ key: skin.id, skin, hat: 'none' as const })), ...HATS.map((h) => ({ key: `hat-${h.id}`, skin: SKINS[0]!, hat: h.id }))])),
    });
    this.applyLook();
    this.applySettings(true);
    this.listen(canvas);
    this.readLink();
    requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
  }

  // ---------------------------------------------------------------- settings

  private store() { storeSave(this.save); }
  private applyLook() {
    const s = this.save;
    this.view.setLook(SKINS.find((k) => k.id === s.skin) ?? SKINS[0]!, s.hat, s.trail);
  }
  private applySettings(first = false) {
    const t = this.save.settings;
    this.audio.setVolumes(t.music, t.sfx);
    this.view.shakeOn = t.shake;
    if (t.quality !== 'auto') {
      if (first || this.view.getTier() !== t.quality) this.view.setTier(t.quality);
    } else if (first || !this.autoTier) {
      // Phones start one step down: their screens are dense and they heat up.
      this.view.setTier(touch.matches || (navigator.hardwareConcurrency || 4) < 4 ? 'medium' : 'high');
    }
    this.autoTier = t.quality === 'auto';
    this.pace = { frames: 0, time: 0, slow: 0 };
    if (!first) this.store();
  }
  private autoTier = false;

  private buy(kind: 'skin' | 'hat' | 'trail' | 'upgrade', id: string): boolean {
    const s = this.save;
    let cost = Infinity;
    if (kind === 'upgrade') {
      const u = UPGRADES.find((k) => k.id === id);
      if (u) cost = upgradeCost(s.upgrades[u.id]);
      if (!u || s.coins < cost) return false;
      s.coins -= cost;
      s.upgrades[u.id] += 1;
      this.store();
      return true;
    }
    if (owns(s, kind, id)) return false;
    if (kind === 'skin') {
      const unlock = SKINS.find((k) => k.id === id)?.unlock;
      if (unlock && 'coins' in unlock) cost = unlock.coins;
    } else cost = (kind === 'hat' ? HATS : TRAILS).find((k) => k.id === id)?.coins ?? Infinity;
    if (s.coins < cost) return false;
    s.coins -= cost;
    s.owned.push(`${kind}:${id}`);
    if (kind === 'skin') s.skin = id;
    else if (kind === 'hat') s.hat = id as Save['hat'];
    else s.trail = id as Save['trail'];
    this.applyLook();
    this.store();
    return true;
  }

  // ---------------------------------------------------------------- runs

  private start(mode: Mode) {
    this.leaveRun();
    this.audio.unlock();
    this.mode = mode;
    const s = this.save;
    let replay: Replay | null = null;
    if (mode.kind === 'daily') {
      this.sim = new Sim({ seed: dailySeed(mode.key), difficulty: 'classic', upgrades: NO_UPGRADES });
      replay = decodeReplay(openDaily(s, mode.key).replay);
    } else if (mode.kind === 'challenge' && this.challenge) {
      replay = this.challenge.replay;
      this.sim = new Sim({ seed: replay.seed, difficulty: replay.difficulty, upgrades: replay.upgrades });
    } else this.sim = new Sim({ seed: (Math.random() * 2 ** 32) | 0, difficulty: s.difficulty, upgrades: s.upgrades });
    this.ghost = replay ? new ReplayRunner(replay) : null;
    this.ledger = new RunLedger(s, this.sim, mode);
    this.bestBefore = mode.kind === 'daily' ? openDaily(s, mode.key).best : mode.kind === 'challenge' ? mode.target : s.bestBy[this.sim.difficulty];
    this.cheered = false;
    this.acc = this.freeze = 0;
    this.remember();
    this.view.begin(0);
    this.audio.muffle(18000);
    this.ui.close();
    this.ui.clearBanner();
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.state = 'play';
    const small = mode.kind === 'daily' ? `Daily course ${dailyNumber(mode.key)}` : mode.kind === 'challenge' ? `Beat ${mode.target}` : '';
    this.ui.hint(touch.matches ? 'Tap to flap' : 'Press Space to flap', small);
    (document.activeElement as HTMLElement | null)?.blur();
  }
  private retry() { this.start(this.mode); }

  private goHome() {
    this.leaveRun();
    this.state = 'menu';
    this.ghost = null;
    this.sim = new Sim({ seed: 1, difficulty: this.save.difficulty });
    this.remember();
    this.view.begin(0);
    this.audio.muffle(18000);
    this.ui.close();
    this.ui.hint(null);
    this.ui.clearBanner();
    this.ui.showHud(false);
    this.ui.showMenu(true);
  }

  /** A run that is abandoned still counts, and still pays. */
  private leaveRun() {
    if (this.ledger && this.sim.phase === 'play') this.ledger.settle();
    this.ledger = null;
    this.store();
  }

  private pause() {
    if (this.state !== 'play' && this.state !== 'held') return;
    if (this.sim.phase === 'ready') {
      this.goHome();
      return;
    }
    this.state = 'paused';
    this.audio.muffle(500);
    this.ui.hint(null);
    this.ui.openPause();
  }
  /** Freezes the world until the player taps, so nobody loses a run to a menu. */
  private hold(tap: string, key: string) {
    this.ui.close();
    this.state = 'held';
    this.audio.muffle(this.sim.active.slow > 0 ? 900 : 18000);
    this.ui.hint(touch.matches ? tap : key);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  private get canRevive() {
    if (this.sim.stats.revives > 0 || this.save.coins < REVIVE_COST) return false;
    if (this.mode.kind === 'free') return true;
    // Fair play: only if the ghost used one too.
    return this.mode.kind === 'challenge' && !!this.challenge?.replay.log.some((i) => i.input === Input.Revive);
  }
  private revive() {
    if (this.state !== 'over' || !this.canRevive) return;
    this.save.coins -= REVIVE_COST;
    this.store();
    this.sim.input(Input.Revive);
    this.tick();
    this.remember();
    this.ui.showHud(true);
    this.hold('Tap to carry on', 'Press Space to carry on');
  }

  private finish() {
    this.state = 'over';
    const r = this.ledger!.settle();
    this.store();
    this.ui.hint(null);
    this.ui.showHud(false);
    this.ui.openResult(r, this.mode, this.sim, this.canRevive);
    this.lockedUntil = performance.now() + RESULT_LOCK * 1000;
    this.ui.lock(RESULT_LOCK);
    if (r.newBest || r.challengeWon || r.birds.length) this.audio.fanfare();
    this.audio.muffle(2400, 0.5);
  }

  // ---------------------------------------------------------------- challenges

  private readLink() {
    const m = /^#c=([\w-]+)$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    const replay = decodeReplay(m[1]!);
    // Fly the run again rather than trust a number in the link.
    const score = replay ? simulate(replay).score : 0;
    if (!replay || score < 1) {
      this.ui.toast('This challenge link does not work. Ask for a new one.');
      return;
    }
    if (this.state !== 'menu') this.goHome();
    this.challenge = { replay, score };
    this.ui.openChallenge(score, replay.difficulty as DifficultyId);
  }

  private async share() {
    const base = import.meta.env.MODE === 'single' ? HOME : location.origin + location.pathname;
    const url = `${base}#c=${encodeReplay(replayOf(this.sim))}`;
    const text = `I scored ${this.sim.score} in Flappy Power. Race my ghost:`;
    if (touch.matches && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Flappy Power', text, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      this.ui.toast('Challenge link copied. Send it to a friend.');
    } catch {
      this.ui.showLink(url);
    }
  }

  // ---------------------------------------------------------------- input

  private press() {
    this.audio.unlock();
    if (this.state === 'held') {
      this.state = 'play';
      this.acc = 0;
      this.ui.hint(null);
    }
    if (this.state === 'play') this.sim.input(Input.Press);
  }
  private release() { if (this.state === 'play') this.sim.input(Input.Release); }
  private dash() {
    this.audio.unlock();
    if (this.state !== 'play') return;
    if (!this.sim.charged && this.sim.phase === 'play') this.ui.nudgeDash();
    this.sim.input(Input.Dash);
  }

  private listen(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.button === 2) {
        this.dash();
        return;
      }
      if (e.pointerType === 'touch') this.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
      this.press();
    });
    canvas.addEventListener('pointermove', (e) => {
      const s = this.swipe;
      if (!s || s.id !== e.pointerId) return;
      if (e.timeStamp - s.at > 260) this.swipe = null;
      else if (e.clientX - s.x > 52 && Math.abs(e.clientY - s.y) < 40) {
        this.swipe = null;
        if (this.sim.charged) this.dash();
      }
    });
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => this.release());
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const on = e.target as HTMLElement;
      const control = on.closest?.('button, input, select');
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'play' || this.state === 'held') this.pause();
        else if (this.state === 'paused') this.hold('Tap to carry on', 'Press Space to carry on');
        else if (this.state === 'over') this.goHome();
        else this.ui.close();
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        this.mute();
        return;
      }
      if (control && this.state !== 'play') return;
      if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        if (this.state === 'menu' && !this.ui.sheetOpen) this.start({ kind: 'free' });
        else if (this.state === 'over') {
          if (performance.now() > this.lockedUntil) this.retry();
        } else this.press();
      } else if (['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyD', 'ArrowRight'].includes(e.code) && !e.repeat) {
        this.dash();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) this.release();
    });
    window.addEventListener('hashchange', () => this.readLink());
    window.addEventListener('resize', () => this.view.resize());
    document.addEventListener('visibilitychange', () => {
      this.audio.setHidden(document.hidden);
      if (!document.hidden) return;
      if (this.sim.phase === 'play') this.pause();
      this.store();
    });
    window.addEventListener('pointerdown', () => this.audio.unlock(), true);
  }

  private mute() {
    const t = this.save.settings;
    if (t.music > 0 || t.sfx > 0) {
      this.volumes = { music: t.music, sfx: t.sfx };
      t.music = t.sfx = 0;
    } else Object.assign(t, this.volumes);
    this.applySettings();
    this.ui.toast(t.music > 0 || t.sfx > 0 ? 'Sound on' : 'Sound off');
  }
  private buzz(pattern: number | number[]) {
    if (this.save.settings.haptics && touch.matches) navigator.vibrate?.(pattern);
  }

  // ---------------------------------------------------------------- the clock

  private remember() {
    this.prev = { dist: this.sim.dist, y: this.sim.y, lunge: this.sim.lungeX };
    if (this.ghost) this.ghostPrev = { dist: this.ghost.sim.dist, y: this.ghost.sim.y };
  }
  /** One step of the course, for the player and the ghost together. */
  private tick() {
    this.remember();
    this.sim.step();
    if (this.ghost && this.sim.phase !== 'ready') this.ghost.step();
    for (const e of this.sim.drain()) this.handle(e);
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const real = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.watchPace(real);
    this.advance(real);
  };

  /** Everything that happens in one frame. Public so that tests can drive the game without waiting. */
  advance(real: number) {
    const { sim } = this;
    let dt = real;
    if (this.freeze > 0) {
      this.freeze -= real;
      dt = real * 0.06;
    }
    const still = this.state === 'paused' || this.state === 'held';
    if (this.state === 'play' && this.freeze <= 0) {
      this.acc += dt * sim.timeScale;
      while (this.acc >= STEP && this.state === 'play' && this.freeze <= 0) {
        this.acc -= STEP;
        this.tick();
      }
      if (this.freeze > 0 || (this.state as State) !== 'play') this.acc = 0;
    } else if (this.state === 'dying') {
      this.timer += dt;
      if (this.timer > RESULT_DELAY) this.finish();
    }
    if ((this.state === 'dying' || this.state === 'over') && this.ghost && this.freeze <= 0) {
      // The ghost flies on without you.
      this.acc += dt;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.ghostPrev = { dist: this.ghost.sim.dist, y: this.ghost.sim.y };
        this.ghost.step();
      }
    }

    const k = Math.min(1, this.acc / STEP);
    const mix = (a: number, b: number) => a + (b - a) * k;
    const live = this.sim.phase === 'play' && this.state === 'play' && this.freeze <= 0;
    const s = this.sim;
    const g = this.ghost;
    const idle = this.state === 'menu' || s.phase === 'ready';
    const slowed = live ? s.timeScale : 1;
    this.audio.setSlow(live && s.timeScale < 1);
    this.view.render({
      sim: s,
      dist: live ? mix(this.prev.dist, s.dist) : s.dist,
      y: live ? mix(this.prev.y, s.y) : s.y,
      lunge: live ? mix(this.prev.lunge, s.lungeX) : s.lungeX,
      dt: still ? 0 : dt * slowed,
      drift: idle ? s.speed * 60 * dt : 0,
      menu: this.state === 'menu',
      ghost: g && s.phase !== 'ready' ? { sim: g.sim, dist: mix(this.ghostPrev.dist, g.sim.dist), y: mix(this.ghostPrev.y, g.sim.y) } : null,
    });
    if (this.state === 'play' || this.state === 'dying') this.ui.updateHud(s, s.boss ? BOSSES[s.boss.stage % BOSSES.length]!.name : '');
    const heat = this.state === 'menu' || this.state === 'over' ? 1 : s.phase === 'ready' ? 1 : s.mult >= 3 || s.dashing ? 3 : 2;
    this.audio.scene(s.biome, !!s.boss && this.state !== 'over', heat);
    this.warmUp(real, idle || this.state === 'over');
  }

  /** Builds later worlds while nothing is at stake, so reaching one never stutters. */
  private warmUp(dt: number, idle: boolean) {
    if (!this.warmQueue.length || !idle) return;
    this.warmIn -= dt;
    if (this.warmIn > 0) return;
    this.warmIn = 0.5;
    this.view.warm(this.warmQueue.shift()!);
    this.pace = { frames: 0, time: 0, slow: 0 };
  }

  /** Lowers the detail if the device cannot keep up. Two slow seconds in a row are needed, not one hiccup. */
  private watchPace(dt: number) {
    if (this.save.settings.quality !== 'auto' || document.hidden || this.ui.sheetOpen) return;
    const p = this.pace;
    p.frames += 1;
    p.time += dt;
    if (p.time < 1) return;
    const fps = p.frames / p.time;
    p.frames = p.time = 0;
    p.slow = fps < 48 ? p.slow + 1 : 0;
    if (p.slow < 2) return;
    p.slow = 0;
    const next = TIERS[TIERS.indexOf(this.view.getTier()) + 1];
    if (next) this.view.setTier(next);
  }

  // ---------------------------------------------------------------- events

  private teach(id: string) {
    if (this.save.taught.includes(id)) return;
    this.save.taught.push(id);
    this.ui.hint(null);
  }

  private handle(e: SimEvent) {
    const { sim, ui } = this;
    const taught = this.save.taught;
    this.view.handle(e, sim);
    this.audio.event(e);
    const pop = (x: number, y: number, text: string, cls = '') => {
      const p = this.view.project(x, y, sim.dist);
      ui.pop(Math.max(60, Math.min(innerWidth - 60, p.x)), Math.max(150, p.y), text, cls);
    };
    switch (e.type) {
      case 'start': ui.hint(null); break;
      case 'gate':
        if (e.points > 1) pop(sim.dist, sim.y - 40, `+${e.points}`, 'gold');
        this.milestones();
        break;
      case 'smash': if (e.points) pop(sim.dist + 40, sim.y - 40, `+${e.points}`, 'gold'); this.freeze = 0.035; this.buzz(18); this.milestones(); break;
      case 'near': pop(sim.dist, sim.y - 46, 'Close!', 'near'); this.milestones(); break;
      case 'combo': pop(sim.dist, sim.y - 70, `Score ×${e.mult}`, 'big'); break;
      case 'orb': pop(sim.dist, sim.y - 60, e.points ? `+${e.points}` : POWERUPS[e.power].label, 'gold'); this.buzz(12); break;
      case 'powerFull':
        if (sim.boss) {
          if (!taught.includes('boss')) ui.hint('Dash into it!', touch.matches ? 'Tap the bolt' : 'Press Shift');
        } else if (!taught.includes('dash')) ui.hint('Dash is ready!', touch.matches ? 'Tap the bolt to smash through pipes' : 'Press Shift to smash through pipes');
        break;
      case 'dash': this.teach('dash'); ui.hint(null); this.buzz(30); break;
      case 'bossIn':
        ui.hint(null);
        ui.banner(BOSSES[e.stage % BOSSES.length]!.name, sim.charged ? 'Dash into it!' : 'Dodge, charge up, dash');
        if (this.warmQueue.length) {
          const next = (e.stage + 1) % BIOMES.length;
          if (this.warmQueue.includes(next)) {
            this.warmQueue = this.warmQueue.filter((w) => w !== next);
            this.view.warm(next);
          }
        }
        break;
      // The name has gone by now, so there is room to explain what to do.
      case 'bossShoot':
        if (!taught.includes('boss') && !sim.charged) ui.hint('Grab the bolts', 'They charge your dash');
        break;
      case 'bossHit': this.teach('boss'); this.freeze = 0.11; ui.flash(0.55); this.buzz([40, 30, 60]); break;
      case 'bossDown': pop(sim.dist + 60, sim.y - 60, `+${e.points}`, 'big'); ui.flash(0.35, '#ffe9a3'); this.milestones(); break;
      case 'stage': {
        const b = BIOMES[e.stage % BIOMES.length]!;
        ui.banner(b.name, e.stage >= BIOMES.length ? `Lap ${Math.floor(e.stage / BIOMES.length) + 1}` : b.hint);
        break;
      }
      case 'shieldBreak': this.freeze = 0.06; ui.flash(0.3, '#9adfff'); this.buzz(40); break;
      case 'death':
        this.state = 'dying';
        this.timer = 0;
        this.freeze = 0.09;
        ui.hint(null);
        ui.flash(0.7);
        this.buzz([70, 40, 30]);
        this.audio.muffle(700, 0.15);
        break;
    }
  }

  /** Good news that should not wait for the end of the run. */
  private milestones() {
    if (!this.cheered && this.bestBefore > 0 && this.sim.score > this.bestBefore) {
      this.cheered = true;
      const p = this.view.project(this.sim.dist, this.sim.y - 96, this.sim.dist);
      this.ui.pop(Math.max(110, p.x), Math.max(170, p.y), this.mode.kind === 'challenge' ? 'In front!' : 'New best!', 'big');
      this.audio.fanfare();
    }
    for (const m of this.ledger!.freshMissions()) {
      this.ui.toast(missionLabel(m), m.reward);
      this.audio.toast();
    }
  }
}
