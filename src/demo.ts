import { View } from './render/view';
import { Sim } from './core/sim';
import { Bot } from './core/bot';
import { portraits } from './render/bird';
import { HATS, SKINS } from './meta/cosmetics';
const q = new URLSearchParams(location.search);
const v = new View(document.getElementById('game') as HTMLCanvasElement);
v.setTier((q.get('tier') as any) || 'high');
v.setLook(SKINS[Number(q.get('skin') || 0)]!, (q.get('hat') as any) || 'none', (q.get('trail') as any) || 'none');
const sim = new Sim({ seed: Number(q.get('seed') || 3), difficulty: 'classic' });
const bot = new Bot(0, Math.random, q.get('dash') !== '0');
const stage = Number(q.get('stage') || 0);
if (stage) { sim.stage = stage; (sim as any).nextGate = stage * 14; sim.stats.gates = stage * 14; sim.gates = []; sim.coins = []; sim.orbs = []; sim.lava = []; (sim as any).nextGateX = 420; }
v.begin(stage % 6);
for (let i = 0; i < 3; i++) v.render({ sim, dist: 0, y: sim.y, lunge: 0, dt: 1, menu: false, ghost: null });
const menu = q.get('menu') === '1';
(window as any).run = (ticks: number, frames = 1) => {
  for (let i = 0; i < ticks; i++) {
    if (!menu) { if (q.get('immortal')) { sim.grace = Math.max(sim.grace, 2); sim.active.shield = 0; } bot.think(sim); sim.step(); for (const e of sim.drain()) v.handle(e, sim); }
    if (i > ticks - 60 && (i % 5 === 0 || i > ticks - frames)) v.render({ sim, dist: sim.dist, y: sim.y, lunge: sim.lungeX, dt: 1 / 20, menu, ghost: null });
  }
  return [sim.phase, sim.score, sim.stats.gates, !!sim.boss, sim.tick];
};
(window as any).sim = sim;
if (q.get('boss')) { (sim as any).spawnBoss(); sim.boss!.rx = 240; sim.power = 0; }
if (q.get('line')) {
  const all = portraits([...SKINS.map((s) => ({ key: s.id, skin: s, hat: 'none' as const })), ...HATS.slice(1).map((h, i) => ({ key: h.id, skin: SKINS[i % 8]!, hat: h.id }))]);
  document.body.innerHTML = '<div style="background:#7cc4f0;display:grid;grid-template-columns:repeat(7,1fr);width:980px">' + [...all.values()].map((u) => `<img src="${u}" width="140">`).join('') + '</div>';
}
(window as any).ready = true;
