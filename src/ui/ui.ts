import { DIFFICULTIES, DIFFICULTY_IDS, type DifficultyId, MAX_UPGRADE, POWER_IDS, POWERUPS, type PowerId, REVIVE_COST } from '../core/config';
import type { Sim } from '../core/sim';
import { ACHIEVEMENTS } from '../meta/achievements';
import { HATS, SKINS, TRAILS, UPGRADES, upgradeCost } from '../meta/cosmetics';
import { dailyNumber, dayKey, liveStreak, openDaily, untilTomorrow } from '../meta/daily';
import { type Mode, type RunResult, runView } from '../meta/ledger';
import { missionLabel, missionProgress, missionReached } from '../meta/missions';
import { owns, type Save } from '../meta/save';
import { ICONS, POWER_ICONS } from './icons';

export interface UiActions {
  play(mode: Mode): void;
  dash(): void;
  pause(): void;
  resume(): void;
  retry(): void;
  home(): void;
  revive(): void;
  share(): void;
  acceptChallenge(): void;
  equip(kind: 'skin' | 'hat' | 'trail', id: string): void;
  buy(kind: 'skin' | 'hat' | 'trail' | 'upgrade', id: string): boolean;
  changed(): void;
  sound(kind: 'tap' | 'buy' | 'no' | 'open'): void;
  portraits(): Map<string, string>;
}

const coins = (n: number) => `<span class="money"><i class="coin"></i>${n.toLocaleString('en')}</span>`;
const key = (act: string, label: string, cls = '', icon = '') => `<button class="key ${cls}" data-act="${act}">${icon}${label}</button>`;

export class Ui {
  private readonly $ = <T extends HTMLElement = HTMLElement>(q: string) => this.root.querySelector<T>(q)!;
  private readonly menu: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly over: HTMLElement;
  private readonly pops: HTMLElement[] = [];
  private popAt = 0;
  private shown = { score: -1, coins: -1, power: -1, mult: -1, pips: -1, boss: '', fx: '' };
  private fxEls = new Map<PowerId, HTMLElement>();
  private fxMax = new Map<PowerId, number>();
  private sheetTab = 'skin';
  private lastFocus: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement, private readonly save: Save, private readonly act: UiActions) {
    root.innerHTML = `
      <section class="menu" aria-label="Main menu">
        <div class="top"><span class="purse"></span><button class="key round" data-act="settings" aria-label="Settings">${ICONS.gear}</button></div>
        <div class="head"><h1 class="title sticker"><span>Flappy</span><span>Power</span></h1><p class="best sticker"></p></div>
        <div class="actions">
          <button class="key go fly" data-act="fly">Fly</button>
          <div class="seg diff" role="group" aria-label="Difficulty">${DIFFICULTY_IDS.map((d) => `<button data-diff="${d}">${DIFFICULTIES[d].label}</button>`).join('')}</div>
          <div class="row">
            ${key('daily', 'Daily', '', ICONS.calendar)}${key('shop', 'Birds', '', ICONS.bird)}${key('goals', 'Goals', '', ICONS.trophy)}
          </div>
          <p class="fine"></p>
        </div>
      </section>
      <section class="hud off" aria-label="Game">
        <div class="score sticker" aria-hidden="true">0</div>
        <div class="mult sticker" hidden><span></span><div class="pips">${'<i></i>'.repeat(10)}</div></div>
        <div class="left"><span class="purse"></span><div class="fx"></div></div>
        <button class="key round pausebtn" data-act="pause" aria-label="Pause">${ICONS.pause}</button>
        <div class="boss sticker" role="img" hidden><div class="hp"></div></div>
        <div class="hint sticker" hidden></div>
        <button class="dash" aria-label="Dash">${ICONS.bolt}<b>Dash</b></button>
      </section>
      <div class="banner sticker" aria-live="polite"></div>
      <div class="popbox" aria-hidden="true"></div>
      <div class="toasts" aria-live="polite"></div>
      <div class="flash"></div>
      <div class="over"></div>`;
    this.menu = this.$('.menu');
    this.hud = this.$('.hud');
    this.over = this.$('.over');
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('div');
      p.className = 'pop sticker';
      this.$('.popbox').append(p);
      this.pops.push(p);
    }
    root.addEventListener('click', (e) => this.click(e));
    this.$('.dash').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.act.dash();
    });
    this.refreshMenu();
  }

  // ---------------------------------------------------------------- clicks

  private click(e: MouseEvent) {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    const d = t.dataset;
    if (d.diff) {
      this.save.difficulty = d.diff as DifficultyId;
      this.act.sound('tap');
      this.act.changed();
      this.refreshMenu();
      return;
    }
    if (d.tab) {
      this.sheetTab = d.tab;
      this.act.sound('tap');
      this.openShop();
      return;
    }
    if (d.kind) {
      this.choose(d.kind as 'skin', d.id!);
      return;
    }
    if (d.toggle) {
      const k = d.toggle as 'shake';
      this.save.settings[k] = !this.save.settings[k];
      t.setAttribute('aria-checked', String(this.save.settings[k]));
      this.act.sound('tap');
      this.act.changed();
      return;
    }
    if (!d.act) return;
    if (d.act !== 'share' && d.act !== 'fly') this.act.sound(d.act === 'close' ? 'tap' : 'open');
    switch (d.act) {
      case 'fly': this.act.sound('tap'); this.act.play({ kind: 'free' }); break;
      case 'daily': this.openDaily(); break;
      case 'daily-go': this.act.play({ kind: 'daily', key: dayKey() }); break;
      case 'shop': this.openShop(); break;
      case 'goals': this.openGoals(); break;
      case 'settings': this.openSettings(); break;
      case 'close': this.close(); break;
      case 'pause': this.act.pause(); break;
      case 'resume': this.act.resume(); break;
      case 'retry': this.act.retry(); break;
      case 'home': this.act.home(); break;
      case 'revive': this.act.revive(); break;
      case 'share': this.act.share(); break;
      case 'accept': this.act.acceptChallenge(); break;
    }
  }

  private choose(kind: 'skin' | 'hat' | 'trail' | 'upgrade', id: string) {
    if (kind !== 'upgrade' && owns(this.save, kind, id)) {
      this.act.sound('tap');
      this.act.equip(kind, id);
    } else if (!this.act.buy(kind, id)) {
      this.act.sound('no');
      const s = kind === 'skin' ? SKINS.find((k) => k.id === id) : null;
      if (s && 'score' in s.unlock) this.toast(`Score ${s.unlock.score} in one run to unlock ${s.name}`);
      else this.toast('Not enough coins yet');
      return;
    } else this.act.sound('buy');
    this.openShop(true);
  }

  // ---------------------------------------------------------------- menu

  get sheetOpen() { return this.over.childElementCount > 0; }

  showMenu(on: boolean) {
    this.menu.classList.toggle('off', !on);
    this.menu.inert = !on;
    if (on) this.refreshMenu();
  }
  refreshMenu() {
    const s = this.save;
    this.$('.menu .purse').innerHTML = coins(s.coins);
    const best = s.bestBy[s.difficulty];
    this.$('.menu .best').textContent = best ? `Best ${best}` : '';
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-diff]')) b.setAttribute('aria-pressed', String(b.dataset.diff === s.difficulty));
    this.$('.fine').textContent = DIFFICULTIES[s.difficulty].blurb;
    const fresh = openDaily(s).tries === 0;
    const daily = this.$('[data-act="daily"]');
    daily.querySelector('.dot')?.remove();
    if (fresh) daily.insertAdjacentHTML('beforeend', '<i class="dot"></i>');
  }

  // ---------------------------------------------------------------- hud

  showHud(on: boolean) {
    this.hud.classList.toggle('off', !on);
    this.hud.inert = !on;
    this.root.classList.toggle('swap', this.save.settings.dashOnLeft);
    if (on) {
      this.shown = { score: -1, coins: -1, power: -1, mult: -1, pips: -1, boss: '', fx: '' };
      for (const el of this.fxEls.values()) el.remove();
      this.fxEls.clear();
      this.fxMax.clear();
    }
  }
  updateHud(sim: Sim, bossName: string) {
    const h = this.shown;
    if (h.score !== sim.score) {
      const el = this.$('.score');
      el.textContent = String(sim.score);
      if (h.score >= 0) {
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
      h.score = sim.score;
    }
    if (h.coins !== sim.coinCount) this.$('.hud .purse').innerHTML = coins((h.coins = sim.coinCount));
    const power = Math.round(sim.power);
    if (h.power !== power) {
      const d = this.$('.dash');
      d.style.setProperty('--p', String(power));
      d.classList.toggle('full', sim.charged);
      h.power = power;
    }
    const pips = sim.mult >= 5 ? 10 : sim.combo % 10;
    if (h.mult !== sim.mult || h.pips !== pips) {
      const m = this.$('.mult');
      m.hidden = sim.combo < 2;
      m.firstElementChild!.textContent = `×${sim.mult}`;
      m.querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', i < pips));
      h.mult = sim.mult;
      h.pips = pips;
    }
    const b = sim.boss ? `${bossName}:${sim.boss.hp}` : '';
    if (b !== h.boss) {
      const el = this.$('.hud .boss');
      el.hidden = !sim.boss;
      this.$('.mult').style.visibility = sim.boss ? 'hidden' : '';
      if (sim.boss) {
        el.setAttribute('aria-label', `${bossName}, ${sim.boss.hp} of ${sim.boss.maxHp} hits left`);
        el.firstElementChild!.innerHTML = Array.from({ length: sim.boss.maxHp }, (_, i) => `<span class="${i < sim.boss!.hp ? '' : 'gone'}">${ICONS.heart}</span>`).join('');
      }
      h.boss = b;
    }
    for (const id of POWER_IDS) {
      const left = sim.active[id];
      let el = this.fxEls.get(id);
      if (left > 0) {
        if (!el) {
          el = document.createElement('div');
          el.style.setProperty('--c', POWERUPS[id].color);
          el.innerHTML = POWER_ICONS[id];
          this.$('.fx').append(el);
          this.fxEls.set(id, el);
          this.fxMax.set(id, left);
        }
        this.fxMax.set(id, Math.max(left, this.fxMax.get(id)!));
        if (sim.tick % 4 === 0) el.style.setProperty('--p', (left / this.fxMax.get(id)!).toFixed(3));
      } else if (el) {
        el.remove();
        this.fxEls.delete(id);
        this.fxMax.delete(id);
      }
    }
  }
  hint(text: string | null, small = '') {
    const el = this.$('.hint');
    el.hidden = !text;
    if (text) {
      el.textContent = text;
      if (small) el.append(Object.assign(document.createElement('small'), { textContent: small }));
    }
  }
  banner(text: string, small = '') {
    const el = this.$('.banner');
    el.textContent = text;
    if (small) el.append(Object.assign(document.createElement('small'), { textContent: small }));
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  clearBanner() { this.$('.banner').classList.remove('show'); }
  pop(x: number, y: number, text: string, cls = '') {
    const el = this.pops[this.popAt++ % this.pops.length]!;
    el.className = `pop sticker ${cls}`;
    el.textContent = text;
    const at = (dy: number, s: number) => `translate(${x}px, ${y + dy}px) translate(-50%, -50%) scale(${s})`;
    el.animate([{ transform: at(0, 0.5), opacity: 1 }, { transform: at(-26, 1.12), opacity: 1, offset: 0.25 }, { transform: at(-42, 1), opacity: 1, offset: 0.65 }, { transform: at(-64, 0.9), opacity: 0 }], { duration: cls === 'big' ? 1100 : 750, easing: 'ease-out' });
  }
  flash(strength: number, color = '#fff') {
    if (!this.save.settings.flash) return;
    const el = this.$('.flash');
    el.style.background = color;
    el.animate([{ opacity: strength }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
  }
  toast(text: string, reward = 0) {
    const box = this.$('.toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    if (reward) el.insertAdjacentHTML('beforeend', `<div>${coins(reward)}</div>`);
    box.append(el);
    while (box.childElementCount > 3) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), 3500);
  }

  // ---------------------------------------------------------------- panels

  private open(html: string, focus = true) {
    if (!this.over.childElementCount) this.lastFocus = document.activeElement as HTMLElement | null;
    this.over.innerHTML = html;
    this.menu.inert = this.hud.inert = true;
    if (focus) this.over.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }
  close() {
    if (!this.over.childElementCount) return;
    this.over.innerHTML = '';
    this.menu.inert = this.menu.classList.contains('off');
    this.hud.inert = this.hud.classList.contains('off');
    this.refreshMenu();
    if (this.lastFocus && this.lastFocus !== document.body) this.lastFocus.focus({ preventScroll: true });
    this.lastFocus = null;
  }

  /** Ignores presses for a moment, for a panel that appears under a tapping thumb. */
  lock(seconds: number) {
    const el = this.over.firstElementChild as HTMLElement | null;
    if (!el) return;
    el.inert = true;
    setTimeout(() => { el.inert = false; }, seconds * 1000);
  }
  nudgeDash() {
    this.$('.dash').animate([{ translate: '0' }, { translate: '-7px' }, { translate: '7px' }, { translate: '-4px' }, { translate: '0' }], 240);
  }
  /** For browsers that block copying: the link itself, ready to copy by hand. */
  showLink(url: string) {
    const card = this.over.querySelector('.goals');
    if (!card) return;
    card.innerHTML = '<label class="linkbox">Copy this link and send it<input readonly></label>';
    const input = card.querySelector('input')!;
    input.value = url;
    input.select();
  }

  openPause() {
    this.open(`<div class="veil dim"><div class="panel" role="dialog" aria-label="Paused"><h2>Paused</h2><div class="stack">
      ${key('resume', 'Resume', 'go')}<div class="two">${key('retry', 'Start again')}${key('home', 'Home', '', ICONS.home)}</div></div></div></div>`);
  }

  openResult(r: RunResult, mode: Mode, sim: Sim, canRevive: boolean) {
    const s = this.save;
    let ribbon = '';
    let sub = `Best ${r.best}`;
    if (mode.kind === 'challenge') {
      if (r.challengeWon) ribbon = 'You beat the ghost!';
      sub = r.challengeWon ? `${sim.score - mode.target} ahead` : r.score === mode.target ? 'A dead heat' : `${mode.target - r.score} behind the ghost`;
    } else if (r.newBest) {
      ribbon = 'New best!';
      sub = mode.kind === 'daily' ? 'Today’s best run' : DIFFICULTIES[sim.difficulty].label;
    } else if (mode.kind === 'daily') sub = `Today’s best ${r.best}`;
    const news = [
      ...(r.birds.length ? [`New bird${r.birds.length > 1 ? 's' : ''}: ${r.birds.map((b) => b.name).join(', ')}`] : []),
      ...r.achievements.map((a) => a.name),
    ];
    const bonus = r.missions.reduce((n, m) => n + m.reward, 0) + r.achievements.reduce((n, a) => n + a.coins, 0);
    const goals = [
      ...r.missions.map((m) => `<div class="goal done"><span>${m.label}</span>${coins(m.reward)}<div class="bar" style="--p:1"><i></i></div></div>`),
      ...s.missions.map((m) => {
        const at = missionReached(m, runView(sim));
        return `<div class="goal"><span>${missionLabel(m)}</span><span>${at} / ${m.target}</span><div class="bar" style="--p:${at / m.target}"><i></i></div></div>`;
      }),
    ].slice(0, 3);
    this.open(`<div class="veil"><div class="panel wide" role="dialog" aria-label="Run over">
      <div class="result">${ribbon ? `<div class="ribbon">${ribbon}</div>` : ''}
        <div class="big">${r.score}</div><p class="sub">${sub}</p>
        <div class="earned">${coins(r.coins)}${bonus ? `<span>+ ${coins(bonus)} bonus</span>` : ''}</div>
        ${news.length ? `<p class="sub">${news.slice(0, 2).join('<br>')}</p>` : ''}
        <div class="card goals">${goals.join('')}</div></div>
      <div class="stack">
        ${key('retry', 'Fly again', 'go', '')}
        ${canRevive ? `<button class="key hot" data-act="revive">Keep going ${coins(REVIVE_COST)}</button>` : ''}
        ${r.score ? `<div class="two">${key('share', 'Challenge', '', ICONS.share)}${key('home', 'Home', '', ICONS.home)}</div>` : key('home', 'Home', '', ICONS.home)}
      </div></div></div>`, false);
  }

  openChallenge(score: number, difficulty: DifficultyId) {
    this.open(`<div class="veil dim"><div class="panel" role="dialog" aria-label="Challenge">
      <div class="result"><h2>Can you beat this?</h2><div class="big" style="margin-top:16px">${score}</div><p class="sub">Same course, ${DIFFICULTIES[difficulty].label}. Their ghost flies with you.</p></div>
      <div class="stack"><button class="key go" data-act="accept" data-first>Race the ghost</button>${key('close', 'Not now')}</div></div></div>`);
  }

  openDaily() {
    const s = this.save;
    const today = dayKey();
    const d = openDaily(s, today);
    const streak = liveStreak(s, today);
    this.open(`<div class="veil dim"><div class="panel" role="dialog" aria-label="Daily course">
      <div class="result"><h2>Daily course ${dailyNumber(today)}</h2>
        ${d.best ? `<div class="big" style="margin-top:16px">${d.best}</div><p class="sub">Your best today, in ${d.tries} ${d.tries === 1 ? 'try' : 'tries'}. Your ghost flies with you.</p>` : `<p class="sub" style="margin-top:14px">Everyone gets the same course today. No upgrades, no second chances, as many tries as you like.</p>`}
        <p class="sub">${streak ? `${streak} day${streak > 1 ? 's' : ''} in a row. ` : ''}New course in ${untilTomorrow()}.</p></div>
      <div class="stack"><button class="key go" data-act="daily-go" data-first>${d.best ? 'Try again' : 'Fly it'}</button>${key('close', 'Back')}</div></div></div>`);
  }

  private sheet(title: string, tabs: string, body: string) {
    this.open(`<section class="sheet" role="dialog" aria-label="${title}"><header><h2>${title}</h2><span class="purse">${coins(this.save.coins)}</span><button class="key round" data-act="close" data-first aria-label="Close">${ICONS.close}</button></header>${tabs}<div class="scroll"><div class="wrap">${body}</div></div></section>`);
  }

  openShop(keep = false) {
    const s = this.save;
    const top = keep ? this.over.querySelector('.scroll')?.scrollTop ?? 0 : 0;
    const focused = keep ? (document.activeElement as HTMLElement | null)?.dataset : null;
    const tab = this.sheetTab;
    const pics = this.act.portraits();
    const names: [string, string][] = [['skin', 'Birds'], ['hat', 'Hats'], ['trail', 'Trails'], ['upgrade', 'Upgrades']];
    const tabs = `<div class="seg" role="tablist">${names.map(([id, n]) => `<button role="tab" data-tab="${id}" aria-selected="${id === tab}">${n}</button>`).join('')}</div>`;
    const item = (kind: 'skin' | 'hat' | 'trail', id: string, name: string, pic: string, cost: string, on: boolean, note = '') => {
      const own = owns(s, kind, id);
      const tag = on ? '<span class="tag">Wearing</span>' : own ? '<span class="tag">Yours</span>' : cost;
      return `<button class="item ${own || kind !== 'skin' ? '' : 'locked'}" data-kind="${kind}" data-id="${id}" aria-pressed="${on}"><span class="pic">${pic}</span><b>${name}</b>${note ? `<span class="note">${note}</span>` : ''}${tag}</button>`;
    };
    const price = (n: number) => `<span class="tag money"><i class="coin"></i>${n.toLocaleString('en')}</span>`;
    const img = (k: string) => (pics.has(k) ? `<img src="${pics.get(k)}" alt="" />` : '');
    let body = '';
    if (tab === 'skin') body = `<div class="grid">${SKINS.map((k) => item('skin', k.id, k.name, img(k.id), 'score' in k.unlock ? `<span class="tag">${ICONS.lock} Score ${k.unlock.score}</span>` : price(k.unlock.coins), s.skin === k.id, k.effect)).join('')}</div>`;
    if (tab === 'hat') body = `<div class="grid">${HATS.map((k) => item('hat', k.id, k.name, img(`hat-${k.id}`), price(k.coins), s.hat === k.id)).join('')}</div>`;
    if (tab === 'trail') body = `<div class="grid">${TRAILS.map((k) => item('trail', k.id, k.name, `<i class="sw" style="background:${k.swatch}"></i>`, price(k.coins), s.trail === k.id)).join('')}</div>`;
    if (tab === 'upgrade') {
      body = `<div class="list">${UPGRADES.map((u) => {
        const l = s.upgrades[u.id];
        const full = l >= MAX_UPGRADE;
        return `<div class="card up"><b>${u.name}</b><p>${u.blurb(full ? l : l + 1)}</p><div class="lv">${Array.from({ length: MAX_UPGRADE }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
          <button class="key" data-kind="upgrade" data-id="${u.id}" ${full ? 'disabled' : ''} aria-label="Buy ${u.name}">${full ? 'Full' : coins(upgradeCost(l))}</button></div>`;
      }).join('')}</div><p class="sub" style="margin-top:16px;font-weight:600">Daily courses switch upgrades off. In a challenge you fly with the same upgrades as the ghost.</p>`;
    }
    this.sheet('Shop', tabs, body);
    const sc = this.over.querySelector('.scroll')!;
    sc.scrollTop = top;
    if (focused?.id) this.over.querySelector<HTMLElement>(`[data-kind="${focused.kind}"][data-id="${focused.id}"]`)?.focus({ preventScroll: true });
    else if (!keep) this.over.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.focus({ preventScroll: true });
  }

  openGoals() {
    const s = this.save;
    const view = { save: s, run: null, difficulty: s.difficulty, stage: 0 };
    const l = s.life;
    const time = l.ticks / 3600;
    const stats: [string, string | number][] = [
      ['runs', l.runs], ['gates passed', l.gates], ['pipes smashed', l.smashed], ['bosses beaten', l.bosses], ['close shaves', l.near], ['coins collected', l.coins], ['time in the air', time < 60 ? `${Math.round(time)} min` : `${(time / 60).toFixed(1)} h`],
      ['best on Chill', s.bestBy.chill], ['best on Classic', s.bestBy.classic], ['best on Insane', s.bestBy.insane],
    ];
    this.sheet('Goals', '', `
      <h3 class="sect">Missions</h3>
      <div class="card goals" style="margin:0">${s.missions.map((m) => `<div class="goal"><span>${missionLabel(m)}</span>${coins(m.reward)}<div class="bar" style="--p:${missionProgress(m, null) / m.target}"><i></i></div></div>`).join('')}</div>
      <h3 class="sect">Achievements ${s.achievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id)).length} of ${ACHIEVEMENTS.length}</h3>
      <div class="ach">${ACHIEVEMENTS.map((a) => {
        const got = s.achievements.includes(a.id);
        const [now, goal] = a.read(view);
        return `<div class="card ${got ? 'got' : ''}"><b>${a.name}</b>${got ? '' : coins(a.coins)}<span class="g">${a.goal}</span>${got || now <= 0 ? '' : `<div class="bar" style="--p:${Math.min(1, now / goal)}"><i></i></div>`}</div>`;
      }).join('')}</div>
      <h3 class="sect">So far</h3>
      <div class="stats">${stats.map(([n, v]) => `<div><b>${typeof v === 'number' ? v.toLocaleString('en') : v}</b>${n}</div>`).join('')}</div>`);
  }

  openSettings() {
    const t = this.save.settings;
    const toggle = (k: 'shake' | 'flash' | 'haptics' | 'dashOnLeft', name: string, small = '') =>
      `<div class="set"><span>${name}${small ? `<small>${small}</small>` : ''}</span><button class="switch" role="switch" data-toggle="${k}" aria-checked="${t[k]}" aria-label="${name}"></button></div>`;
    this.sheet('Settings', '', `
      <div class="card">
        <label class="set"><span>Music</span><input type="range" id="set-music" min="0" max="1" step="0.05" value="${t.music}" /></label>
        <label class="set"><span>Sound effects</span><input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${t.sfx}" /></label>
      </div>
      <div class="card" style="margin-top:14px">
        ${toggle('shake', 'Screen shake')}${toggle('flash', 'Screen flashes')}${toggle('haptics', 'Vibration', 'On phones that support it')}${toggle('dashOnLeft', 'Dash button on the left')}
        <label class="set"><span>Graphics<small>Auto lowers detail if your device struggles</small></span><select id="set-quality">${(['auto', 'high', 'medium', 'low'] as const).map((q) => `<option value="${q}" ${q === t.quality ? 'selected' : ''}>${q[0]!.toUpperCase()}${q.slice(1)}</option>`).join('')}</select></label>
      </div>
      <h3 class="sect">Controls</h3>
      <div class="card keys"><span><kbd>Space</kbd></span><span>Flap. Hold for a little extra height. Tap anywhere on a phone.</span><span><kbd>Shift</kbd></span><span>Dash, when your power is full</span><span><kbd>P</kbd></span><span>Pause</span><span><kbd>M</kbd></span><span>Mute</span></div>
      <h3 class="sect">Power-ups</h3>
      <div class="card keys">${POWER_IDS.map((id) => `<span style="color:${POWERUPS[id].color};background:var(--ink);border-radius:50%;width:38px;height:38px;display:grid;place-items:center;font-size:19px">${POWER_ICONS[id]}</span><span><b>${POWERUPS[id].label}.</b> ${POWERUPS[id].blurb}</span>`).join('')}</div>`);
    const bind = (id: 'music' | 'sfx') => this.over.querySelector<HTMLInputElement>(`#set-${id}`)!.addEventListener('input', (e) => {
      t[id] = Number((e.target as HTMLInputElement).value);
      this.act.changed();
      if (id === 'sfx') this.act.sound('tap');
    });
    bind('music');
    bind('sfx');
    this.over.querySelector<HTMLSelectElement>('#set-quality')!.addEventListener('change', (e) => {
      t.quality = (e.target as HTMLSelectElement).value as typeof t.quality;
      this.act.changed();
    });
  }
}
