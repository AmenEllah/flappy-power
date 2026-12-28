import * as THREE from 'three';
import { BIOMES, GATES_PER_STAGE, PIPE_W, POWERUPS, type PowerId } from '../core/config';
import type { Coin, Gate, Lava, Orb, Shot } from '../core/sim';
import { SPINNER_HALF } from '../core/sim';
import { ball, cone, extrude, faceted, glow, lit, merge, part, ring, softBox, toY, tube, U } from './kit';
import { WORLDS } from './worlds';

/** Reuses scene objects by id, so nothing is created while the player is flying. */
class Pool<T extends { root: THREE.Object3D }> {
  private readonly live = new Map<number, T>();
  private readonly spare = new Map<string, T[]>();
  constructor(private readonly parent: THREE.Object3D, private readonly make: (kind: string) => T) {}
  begin() { for (const o of this.live.values()) o.root.userData.seen = false; }
  get(id: number, kind: string): T {
    let o = this.live.get(id);
    if (!o) {
      o = this.spare.get(kind)?.pop() ?? this.make(kind);
      o.root.userData.kind = kind;
      this.parent.add(o.root);
      this.live.set(id, o);
      o.root.userData.fresh = true;
    }
    o.root.userData.seen = true;
    return o;
  }
  end() {
    for (const [id, o] of this.live) {
      if (o.root.userData.seen) continue;
      this.live.delete(id);
      o.root.removeFromParent();
      const k = o.root.userData.kind as string;
      const list = this.spare.get(k);
      if (list) list.push(o);
      else this.spare.set(k, [o]);
    }
  }
}

// ------------------------------------------------------------------ gates

interface GateMesh { root: THREE.Group; lower: THREE.Group; upper: THREE.Group; bar: THREE.Group | null }

export class Gates {
  readonly group = new THREE.Group();
  private readonly pool: Pool<GateMesh>;
  private readonly art = new Map<number, { lower: THREE.BufferGeometry; upper: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; mat: THREE.Material }>();
  private readonly glowMat = glow(1.15);
  private readonly barGeo = merge([
    part(softBox(SPINNER_HALF * 2 * U, 0.34, 0.34, 0.14, 2), '#ff3f7a', {}, '#ff9fd0'),
    part(softBox(0.5, 0.5, 0.42, 0.12, 2), '#ffffff', { p: [SPINNER_HALF * U - 0.1, 0, 0] }),
    part(softBox(0.5, 0.5, 0.42, 0.12, 2), '#ffffff', { p: [-SPINNER_HALF * U + 0.1, 0, 0] }),
  ]);
  private readonly hubGeo = merge([part(tube(0.42, 0.42, 0.6, 18), '#e8ecff', { r: [Math.PI / 2, 0, 0] }), part(ring(0.42, 0.07, 22), '#7a82b8', { p: [0, 0, 0.3] })]);
  private readonly hubMat = lit({ roughness: 0.3, metalness: 0.4 });

  constructor() { this.pool = new Pool(this.group, (k) => this.make(k)); }

  private world(i: number) {
    let a = this.art.get(i);
    if (!a) {
      const g = WORLDS[i]!.gate;
      const lower = g.lower();
      a = { lower, upper: g.upper?.() ?? lower, glow: g.glow?.() ?? null, mat: lit({ roughness: g.rough, metalness: g.metal, envMapIntensity: 1.1 }) };
      this.art.set(i, a);
    }
    return a;
  }
  prepare(i: number) { this.world(i); }

  private make(kind: string): GateMesh {
    const [w, spin] = kind.split(':');
    const a = this.world(Number(w));
    const root = new THREE.Group();
    const half = (geo: THREE.BufferGeometry, flip: boolean) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, a.mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      if (a.glow) g.add(new THREE.Mesh(a.glow, this.glowMat));
      if (flip) g.scale.y = -1;
      root.add(g);
      return g;
    };
    const lower = half(a.lower, false);
    const upper = half(a.upper, true);
    let bar: THREE.Group | null = null;
    if (spin === 'spin') {
      bar = new THREE.Group();
      const b = new THREE.Mesh(this.barGeo, this.glowMat);
      const h = new THREE.Mesh(this.hubGeo, this.hubMat);
      h.castShadow = true;
      bar.add(b, h);
      root.add(bar);
    }
    return { root, lower, upper, bar };
  }

  update(gates: Gate[], dist: number, right: number) {
    this.pool.begin();
    for (const g of gates) {
      const x = (g.x + PIPE_W / 2 - dist) * U;
      if (g.smashed || x > right || x < -14) continue;
      const w = Math.floor(g.spec.index / GATES_PER_STAGE) % BIOMES.length;
      const m = this.pool.get(g.id, `${w}:${g.spec.kind === 'spinner' ? 'spin' : 'pipe'}`);
      m.root.position.x = x;
      m.lower.position.y = toY(g.gapY + g.gap / 2);
      m.upper.position.y = toY(g.gapY - g.gap / 2);
      if (m.bar) {
        m.bar.position.y = toY(g.gapY);
        m.bar.rotation.z = -g.angle;
      }
    }
    this.pool.end();
  }
  colors(g: Gate) { return WORLDS[Math.floor(g.spec.index / GATES_PER_STAGE) % BIOMES.length]!.gate.debris; }
}

// ------------------------------------------------------------------ coins

const star = (r: number, inner = 0.45): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const k = i % 2 ? r * inner : r;
    return [Math.cos(a) * k, Math.sin(a) * k];
  });

export class Coins {
  readonly mesh: THREE.InstancedMesh;
  private readonly d = new THREE.Object3D();
  constructor() {
    const geo = merge([
      part(tube(0.3, 0.3, 0.09, 24), '#ffb014', { r: [Math.PI / 2, 0, 0] }),
      part(ring(0.29, 0.05, 26), '#ffd23f', {}),
      part(extrude(star(0.17), 0.13, 0.01), '#fff2b0'),
    ]);
    this.mesh = new THREE.InstancedMesh(geo, lit({ roughness: 0.3, metalness: 0.1, emissive: '#ff9500', emissiveIntensity: 0.35 }), 90);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  update(coins: Coin[], dist: number, right: number, time: number) {
    let n = 0;
    for (const c of coins) {
      const x = (c.x - dist) * U;
      if (x > right || x < -14 || n >= 90) continue;
      this.d.position.set(x, toY(c.y) + Math.sin(time * 3 + c.x * 0.02) * 0.05, 0);
      this.d.rotation.set(0, time * 3.4 + c.x * 0.012, 0);
      this.d.updateMatrix();
      this.mesh.setMatrixAt(n++, this.d.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ power-ups

function icon(id: PowerId | 'cell'): THREE.BufferGeometry {
  const w = '#ffffff';
  const c = id === 'cell' ? '#ffe14a' : POWERUPS[id].color;
  switch (id) {
    case 'shield':
      return merge([part(extrude([[-0.26, 0.24], [0, 0.32], [0.26, 0.24], [0.22, -0.1], [0, -0.34], [-0.22, -0.1]], 0.1, 0.03), w), part(extrude([[-0.13, 0.13], [0, 0.18], [0.13, 0.13], [0.11, -0.05], [0, -0.18], [-0.11, -0.05]], 0.2, 0.01), c)]);
    case 'slow':
      return merge([part(cone(0.22, 0.28, 14), '#ffe9a8', { p: [0, -0.13, 0] }), part(cone(0.22, 0.28, 14), w, { p: [0, 0.13, 0], r: [Math.PI, 0, 0] }), part(tube(0.27, 0.27, 0.07, 14), c, { p: [0, 0.3, 0] }), part(tube(0.27, 0.27, 0.07, 14), c, { p: [0, -0.3, 0] })]);
    case 'bonus':
      return merge([part(extrude(star(0.34, 0.5), 0.12, 0.03), '#ffd21f', {}, '#fff3b0')]);
    case 'shrink': {
      const arrow: [number, number][] = [[0, 0], [0.2, 0.18], [0.08, 0.18], [0.08, 0.34], [-0.08, 0.34], [-0.08, 0.18], [-0.2, 0.18]];
      return merge([part(extrude(arrow, 0.1, 0.02), w, { p: [0, 0.03, 0] }), part(extrude(arrow, 0.1, 0.02), w, { p: [0, -0.03, 0], r: [0, 0, Math.PI] })]);
    }
    case 'magnet':
      return merge([part(ring(0.2, 0.085, 18, Math.PI), '#ff3f5a', { r: [0, 0, Math.PI], p: [0, -0.04, 0] }), part(tube(0.085, 0.085, 0.16, 10), '#ff3f5a', { p: [-0.2, 0.04, 0] }), part(tube(0.085, 0.085, 0.16, 10), '#ff3f5a', { p: [0.2, 0.04, 0] }), part(tube(0.09, 0.09, 0.13, 10), w, { p: [-0.2, 0.18, 0] }), part(tube(0.09, 0.09, 0.13, 10), w, { p: [0.2, 0.18, 0] })]);
    case 'ghost': {
      const parts = [part(ball(0.24, 16), w, { p: [0, 0.07, 0] }), part(tube(0.24, 0.24, 0.22, 16), w, { p: [0, -0.05, 0] })];
      for (let i = 0; i < 3; i++) parts.push(part(ball(0.085, 8), w, { p: [-0.155 + i * 0.155, -0.17, 0.05] }));
      for (const x of [-0.09, 0.09]) parts.push(part(ball(0.05, 8), '#2b2560', { p: [x, 0.09, 0.21], s: [1, 1.4, 0.6] }));
      return merge(parts);
    }
    case 'double': {
      const bar = (x: number, r: number) => part(softBox(0.09, 0.32, 0.1, 0.02, 1), w, { p: [x, -0.02, 0], r: [0, 0, r] });
      const two: [number, number][] = [[-0.14, 0.1], [-0.14, 0.2], [-0.06, 0.28], [0.06, 0.28], [0.14, 0.2], [0.14, 0.08], [-0.02, -0.14], [0.15, -0.14], [0.15, -0.26], [-0.16, -0.26], [-0.16, -0.16], [0.03, 0.08], [0.03, 0.15], [-0.03, 0.15], [-0.03, 0.1]];
      return merge([bar(-0.17, 0.7), bar(-0.17, -0.7), part(extrude(two, 0.1, 0.015), w, { p: [0.15, 0, 0] })]);
    }
    case 'rocket':
      return merge([
        part(ball(0.16, 14), w, { s: [1.9, 1, 1], r: [0, 0, 0.6] }), part(cone(0.12, 0.2, 12), '#ff4d4d', { p: [0.26, 0.18, 0], r: [0, 0, 0.6 - Math.PI / 2] }),
        part(softBox(0.18, 0.46, 0.05, 0.02, 1), '#ff4d4d', { p: [-0.18, -0.12, 0], r: [0, 0, 0.6] }), part(ball(0.06, 8), '#2fd4ff', { p: [0.08, 0.06, 0.14] }),
      ]);
    case 'cell':
      return merge([part(extrude([[0.06, 0.42], [-0.22, -0.04], [-0.03, -0.04], [-0.08, -0.42], [0.22, 0.08], [0.02, 0.08]], 0.12, 0.03), '#ffd21f', {}, '#fff6b8')]);
  }
}

const bubbleShader = (color: string) =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; varying vec3 vN, vV; void main(){ float d = max(dot(normalize(vN), normalize(vV)), 0.0); float f = pow(1.0 - d, 1.6);
      float hi = smoothstep(0.93, 0.97, dot(normalize(vN), normalize(vec3(-0.45, 0.6, 0.66)))); vec3 c = mix(uC * 0.75, uC * 1.7 + 0.12, f) + hi; gl_FragColor = vec4(c, 0.42 + f * 0.5 + hi);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });

interface OrbMesh { root: THREE.Group; icon: THREE.Mesh; bubble: THREE.Mesh; halo: THREE.Mesh; age: number }

export class Orbs {
  readonly group = new THREE.Group();
  private readonly pool: Pool<OrbMesh>;
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly mats = new Map<string, THREE.Material>();
  private readonly sphere = ball(0.46, 24);
  private readonly iconMat = lit({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.28 });
  private readonly cellMat = glow(1.7);
  private readonly haloGeo = merge([part(ring(0.56, 0.035, 32), '#ffffff')]);
  constructor() {
    this.pool = new Pool(this.group, (k) => {
      const id = k as PowerId | 'cell';
      if (!this.geos.has(k)) {
        this.geos.set(k, icon(id));
        this.mats.set(k, bubbleShader(id === 'cell' ? '#ff9d1f' : POWERUPS[id].color));
        this.mats.set(`${k}-halo`, new THREE.MeshBasicMaterial({ color: new THREE.Color(id === 'cell' ? '#ffd21f' : POWERUPS[id].color).multiplyScalar(1.5), transparent: true, opacity: 0.9 }));
      }
      const root = new THREE.Group();
      const ic = new THREE.Mesh(this.geos.get(k)!, id === 'cell' ? this.cellMat : this.iconMat);
      const bubble = new THREE.Mesh(this.sphere, this.mats.get(k)!);
      const halo = new THREE.Mesh(this.haloGeo, this.mats.get(`${k}-halo`)!);
      ic.castShadow = true;
      bubble.renderOrder = 3;
      root.add(ic, bubble, halo);
      return { root, icon: ic, bubble, halo, age: 0 };
    });
  }
  update(orbs: Orb[], dist: number, right: number, time: number) {
    this.pool.begin();
    for (const o of orbs) {
      const x = (o.x - dist) * U;
      if (x > right || x < -14) continue;
      const m = this.pool.get(o.id, o.type);
      m.root.position.set(x, toY(o.y) + Math.sin(time * 2.6 + o.id) * 0.06, 0);
      m.icon.rotation.y = Math.sin(time * 2 + o.id) * 0.6;
      const s = 1 + Math.sin(time * 5 + o.id) * 0.05;
      m.bubble.scale.setScalar(s);
      m.halo.scale.setScalar(1 + ((time * 0.9 + o.id * 0.3) % 1) * 0.45);
      m.halo.rotation.y = Math.sin(time + o.id) * 0.5;
    }
    this.pool.end();
  }
}

// ------------------------------------------------------------------ things that hurt

export class Hazards {
  readonly group = new THREE.Group();
  private readonly shots: THREE.InstancedMesh;
  private readonly cores: THREE.InstancedMesh;
  private readonly lava: Pool<{ root: THREE.Group }>;
  private readonly d = new THREE.Object3D();
  constructor() {
    const spikes = [part(ball(0.2, 12), '#3a1048', {}, '#7a2a7a')];
    for (let i = 0; i < 10; i++) {
      const y = 1 - (i / 9) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.4;
      const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      spikes.push(part(cone(0.07, 0.17, 6), '#ffd0f0', { p: [dir.x * 0.25, dir.y * 0.25, dir.z * 0.25], r: [e.x, e.y, e.z] }));
    }
    this.shots = new THREE.InstancedMesh(merge(spikes), lit({ roughness: 0.4 }), 48);
    this.cores = new THREE.InstancedMesh(merge([part(ring(0.3, 0.045, 22), '#ff3f8f')]), glow(1.8), 48);
    for (const m of [this.shots, this.cores]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    const lavaGeo = merge([part(faceted(new THREE.IcosahedronGeometry(0.34, 1)), '#ff5a14', {}, '#ffd23f')]);
    const crust = merge([part(faceted(new THREE.IcosahedronGeometry(0.24, 0)), '#3a1512', { p: [0.13, 0.13, 0.12] }), part(faceted(new THREE.IcosahedronGeometry(0.2, 0)), '#3a1512', { p: [-0.15, -0.1, 0.16] })]);
    const lavaMat = glow(1.7);
    const crustMat = lit({ roughness: 0.9 });
    this.lava = new Pool(this.group, () => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(lavaGeo, lavaMat), new THREE.Mesh(crust, crustMat));
      return { root };
    });
  }
  update(shots: Shot[], lava: Lava[], dist: number, right: number, time: number) {
    let n = 0;
    for (const s of shots) {
      if (n >= 48) break;
      this.d.position.set((s.x - dist) * U, toY(s.y), 0);
      this.d.rotation.set(time * 3 + s.id, time * 5, 0);
      this.d.scale.setScalar(1);
      this.d.updateMatrix();
      this.shots.setMatrixAt(n, this.d.matrix);
      this.d.rotation.set(0, 0, 0);
      this.d.scale.setScalar(1 + Math.sin(time * 14 + s.id) * 0.1);
      this.d.updateMatrix();
      this.cores.setMatrixAt(n++, this.d.matrix);
    }
    this.shots.count = this.cores.count = n;
    this.shots.instanceMatrix.needsUpdate = this.cores.instanceMatrix.needsUpdate = true;
    this.lava.begin();
    for (const l of lava) {
      const x = (l.x - dist) * U;
      if (x > right || x < -14 || toY(l.y) < -0.5) continue;
      const m = this.lava.get(l.id, 'lava');
      m.root.position.set(x, toY(l.y), 0);
      m.root.rotation.set(time * 4, time * 3, 0);
    }
    this.lava.end();
  }
}
