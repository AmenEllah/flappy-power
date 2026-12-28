import * as THREE from 'three';
import { ball, cone, damp, extrude, glow, lit, merge, part, ring, softBox, tube } from './kit';

interface BossLook { name: string; body: string; back: string; belly: string; beak: string; eye: string; extra: 'tophat' | 'ruff' | 'robot' | 'horns' | 'flame' | 'saucer' }
export const BOSSES: BossLook[] = [
  { name: 'Baron Beak', body: '#3b3560', back: '#241f42', belly: '#8d84c0', beak: '#ffb52e', eye: '#ffe14a', extra: 'tophat' },
  { name: 'Dusty Talon', body: '#8a3f2c', back: '#5a2419', belly: '#f2b98a', beak: '#ffcf5a', eye: '#ffef9a', extra: 'ruff' },
  { name: 'Unit 404', body: '#aab4d8', back: '#5d6796', belly: '#2b3056', beak: '#ff3fa4', eye: '#27e6ff', extra: 'robot' },
  { name: 'Frost Jarl', body: '#5f9fd6', back: '#2d5f9a', belly: '#f3faff', beak: '#ffd98a', eye: '#d6f6ff', extra: 'horns' },
  { name: 'Cinder Queen', body: '#4a1f2b', back: '#2a1018', belly: '#ff7a2f', beak: '#ffd21f', eye: '#ffb52e', extra: 'flame' },
  { name: 'The Overlord', body: '#5a34a8', back: '#2f1868', belly: '#d8b8ff', beak: '#5de1ff', eye: '#ff6bd6', extra: 'saucer' },
];

function build(l: BossLook) {
  const solid: THREE.BufferGeometry[] = [
    part(ball(1, 28), l.body, { s: [1.12, 1, 1.02] }, l.body),
    part(ball(0.9, 24), l.belly, { p: [-0.2, -0.24, 0], s: [1.02, 0.95, 1.04] }),
    part(ball(0.94, 24), l.back, { p: [0.24, 0.03, 0], s: [1, 0.97, 1] }, l.body),
  ];
  const shine: THREE.BufferGeometry[] = [];
  const saucer = l.extra === 'saucer';
  // The boss faces left. Eyes glow; the brows make the mood.
  for (const z of [-1, 1]) {
    solid.push(part(ball(0.34, 16), '#1a1230', { p: [-0.72, 0.28, z * 0.42] }));
    shine.push(part(ball(0.22, 14), l.eye, { p: [-0.92, 0.26, z * 0.46], s: [0.6, 0.9, 1] }));
    solid.push(part(softBox(0.2, 0.17, 0.72, 0.07, 1), l.back, { p: [-0.95, 0.56, z * 0.42], r: [z * -0.42, 0, 0.3] }));
  }
  solid.push(part(cone(0.42, 1, 16), l.beak, { p: [-1.3, 0, 0], r: [0, 0, Math.PI / 2 + 0.28], s: [1, 1, 1.1] }), part(cone(0.28, 0.6, 14), l.beak, { p: [-1.08, -0.28, 0], r: [0, 0, Math.PI / 2 + 0.35] }));
  if (!saucer) for (let i = 0; i < 4; i++) solid.push(part(ball(0.36, 12), i % 2 ? l.back : l.body, { p: [1.3, -0.15 + i * 0.2, 0], r: [0, 0, 0.1 + i * 0.22], s: [1.9, 0.42, 0.8] }));
  switch (l.extra) {
    case 'tophat':
      solid.push(part(tube(0.72, 0.72, 0.09, 24), '#15102b', { p: [0.05, 0.92, 0], r: [0, 0, -0.12] }), part(tube(0.5, 0.44, 0.75, 22), '#15102b', { p: [0.1, 1.3, 0], r: [0, 0, -0.12] }, '#3a3160'), part(tube(0.47, 0.47, 0.16, 22), '#e0344b', { p: [0.06, 1.04, 0], r: [0, 0, -0.12] }), part(ring(0.33, 0.045, 22), '#ffd21f', { p: [-0.98, 0.26, 0.46], r: [0, Math.PI / 2, 0] }));
      break;
    case 'ruff':
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        solid.push(part(ball(0.3, 10), '#fff1dc', { p: [0.12, -0.5 + Math.sin(a) * 0.35, Math.cos(a) * 0.95] }));
      }
      solid.push(part(tube(0.95, 0.95, 0.08, 24), '#6b3a1e', { p: [0, 0.9, 0], s: [1.1, 1, 1] }), part(ball(0.52, 16), '#7d4726', { p: [0, 1.02, 0], s: [1, 0.85, 1] }), part(ring(0.5, 0.06, 20), '#ffd21f', { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0] }));
      break;
    case 'robot':
      solid.push(part(tube(0.05, 0.05, 0.7, 6), '#5d6796', { p: [0.1, 1.25, 0] }), part(softBox(0.5, 0.3, 2.3, 0.1, 1), '#5d6796', { p: [0.1, 0.05, 0] }));
      shine.push(part(ball(0.14, 10), '#ff3f5a', { p: [0.1, 1.65, 0] }), part(ring(1.03, 0.04, 36), '#ff3fa4', { p: [0.2, 0, 0], r: [0, Math.PI / 2, 0] }));
      break;
    case 'horns':
      for (const z of [-1, 1]) solid.push(part(cone(0.2, 0.9, 10), '#fff3dc', { p: [0.05, 1.08, z * 0.72], r: [z * 0.75, 0, 0] }, '#d8b98a'));
      solid.push(part(ball(0.78, 18), '#8a94ad', { p: [0.1, 0.42, 0], s: [1, 0.85, 1.08] }, '#d5dcec'), part(softBox(0.14, 0.72, 0.14, 0.04, 1), '#d5dcec', { p: [-0.68, 0.5, 0], r: [0, 0, -0.35] }));
      for (let i = 0; i < 6; i++) solid.push(part(cone(0.14, 0.7, 8), '#ffffff', { p: [-0.62 + i * 0.05, -0.75, -0.55 + i * 0.22], r: [Math.PI, 0, 0] }));
      break;
    case 'flame':
      for (let i = 0; i < 6; i++) shine.push(part(cone(0.2 - i * 0.012, 1 - i * 0.08, 10), ['#ffd21f', '#ff9a1f', '#ff5a1f'][i % 3]!, { p: [-0.32 + i * 0.24, 1.15 - i * 0.12, 0], r: [0, 0, -0.1 - i * 0.22] }, '#ffef9a'));
      for (let i = 0; i < 5; i++) shine.push(part(softBox(0.09, 0.4, 0.09, 0.03, 1), '#ff6a1f', { p: [0.15 + (i % 3) * 0.24, -0.45 + i * 0.22, 0.96 - Math.abs(i - 2) * 0.06], r: [0, 0, i * 0.7] }));
      break;
    case 'saucer':
      solid.push(part(tube(1, 1.55, 0.35, 32), '#b7bde6', { p: [0.1, -0.75, 0] }, '#eef0ff'), part(tube(1.55, 0.8, 0.35, 32), '#6a6fa8', { p: [0.1, -1.08, 0] }));
      for (let i = 0; i < 10; i++) shine.push(part(ball(0.1, 8), i % 2 ? '#5de1ff' : '#ff6bd6', { p: [0.1 + Math.cos((i / 10) * 6.283) * 1.5, -0.9, Math.sin((i / 10) * 6.283) * 1.5] }));
      for (const z of [-0.3, 0.3]) {
        solid.push(part(tube(0.04, 0.04, 0.6, 6), l.body, { p: [0, 1.15, z], r: [z * 0.9, 0, 0] }));
        shine.push(part(ball(0.13, 10), '#5de1ff', { p: [0, 1.45, z * 1.5] }));
      }
      break;
  }
  const wing = merge([
    part(ball(0.6, 14), l.back, { p: [0.1, 0, 0.55], s: [1, 0.2, 1.1] }, l.body),
    ...[0, 1, 2, 3].map((i) => part(ball(0.34, 12), i % 2 ? l.body : l.back, { p: [0.45, 0, 0.35 + i * 0.32], r: [0, -0.3 + i * 0.26, 0], s: [1.6 - i * 0.16, 0.2, 0.6] })),
  ]);
  return { solid: merge(solid), shine: merge(shine), wing, saucer };
}

export class BossModel {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly wings: THREE.Group[] = [];
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly charge: THREE.Mesh;
  private readonly orbit: THREE.Mesh;
  private hurt = 0;
  private lean = 0;
  readonly look: BossLook;
  constructor(stage: number) {
    this.look = BOSSES[stage % BOSSES.length]!;
    const g = build(this.look);
    const mat = lit({ roughness: 0.5, metalness: this.look.extra === 'robot' ? 0.45 : 0 });
    this.mats.push(mat);
    const s = new THREE.Mesh(g.solid, mat);
    s.castShadow = true;
    this.body.add(s, new THREE.Mesh(g.shine, glow(1.8)));
    if (!g.saucer) {
      for (const side of [1, -1]) {
        const p = new THREE.Group();
        const m = new THREE.Mesh(g.wing, mat);
        m.castShadow = true;
        p.add(m);
        p.position.set(0.2, 0.1, side * 0.86);
        p.scale.z = side;
        this.body.add(p);
        this.wings.push(p);
      }
    }
    this.charge = new THREE.Mesh(merge([part(ball(0.3, 16), '#ff4f9f')]), glow(2.4));
    this.charge.position.set(-1.85, -0.05, 0.3);
    this.orbit = new THREE.Mesh(merge([0, 1, 2, 3, 4].map((i) => part(extrude([[0, 0.2], [0.06, 0.06], [0.2, 0], [0.06, -0.06], [0, -0.2], [-0.06, -0.06], [-0.2, 0], [-0.06, 0.06]], 0.04, 0.01), '#ffe14a', { p: [Math.cos(i * 1.257) * 0.95, 0, Math.sin(i * 1.257) * 0.95] }))), glow(1.6));
    this.orbit.position.y = 1.5;
    this.body.add(this.charge, this.orbit);
    this.body.rotation.y = 0.5;
    this.root.add(this.body);
    this.root.scale.setScalar(1.22);
  }
  hit() { this.hurt = 1; }
  update(time: number, dt: number, o: { stun: number; cooldown: number; dead: number }) {
    this.hurt = Math.max(0, this.hurt - dt * 2.6);
    for (const m of this.mats) {
      m.emissive.set('#ffffff');
      m.emissiveIntensity = this.hurt * 1.4;
    }
    const wind = o.stun <= 0 && o.cooldown < 32 ? 1 - o.cooldown / 32 : 0;
    this.charge.visible = wind > 0 && o.dead <= 0;
    this.charge.scale.setScalar(0.2 + wind * 1.25 + Math.sin(time * 40) * 0.08);
    this.orbit.visible = o.stun > 0 || o.dead > 0;
    this.orbit.rotation.y = time * 5;
    this.lean = damp(this.lean, o.stun > 0 ? -0.5 : wind * 0.28, 9, dt);
    this.body.rotation.z = this.lean + o.dead * 5;
    const s = 1 + wind * 0.1 + this.hurt * 0.22;
    this.body.scale.set(s, 1 / Math.sqrt(s), s);
    const beat = Math.sin(time * (o.stun > 0 ? 22 : 8)) * 0.75;
    this.wings.forEach((w, i) => (w.rotation.x = (i ? 1 : -1) * beat));
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
