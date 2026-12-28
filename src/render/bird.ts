import * as THREE from 'three';
import type { HatId, Skin } from '../meta/cosmetics';
import { ball, cone, damp, faceted, glow, lit, merge, part, ring, softBox, tube, U } from './kit';

const INK = '#1b1638';

function hatGeometry(id: HatId): { solid: THREE.BufferGeometry[]; shine: THREE.BufferGeometry[]; spin?: THREE.BufferGeometry } {
  const solid: THREE.BufferGeometry[] = [];
  const shine: THREE.BufferGeometry[] = [];
  let spin: THREE.BufferGeometry | undefined;
  switch (id) {
    case 'party':
      solid.push(part(cone(0.42, 1, 18), '#ff4f8b', { p: [0, 0.45, 0] }, '#ffd21f'), part(ball(0.15, 10), '#ffffff', { p: [0, 1, 0] }));
      for (let i = 0; i < 3; i++) solid.push(part(ring(0.34 - i * 0.1, 0.035, 18), '#2fd4ff', { p: [0, 0.18 + i * 0.25, 0], r: [Math.PI / 2, 0, 0] }));
      break;
    case 'cap':
      solid.push(part(ball(0.62, 16), '#e8323f', { p: [0, 0, 0], s: [1, 0.8, 1] }, '#ff6b5e'), part(tube(0.5, 0.5, 0.07, 18), '#b71f33', { p: [0.52, 0.06, 0], s: [1.1, 1, 0.85] }), part(ball(0.09, 8), '#ffffff', { p: [0, 0.5, 0] }));
      break;
    case 'beanie':
      solid.push(part(ball(0.66, 16), '#1fa58f', { p: [0, 0.02, 0], s: [1, 0.9, 1] }, '#5fe0c0'), part(ring(0.6, 0.13, 22), '#ffffff', { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }), part(ball(0.2, 10), '#ffffff', { p: [0, 0.68, 0] }));
      break;
    case 'headphones':
      solid.push(part(ring(1.02, 0.09, 26, Math.PI), INK, { p: [0, -0.85, 0], r: [0, Math.PI / 2, 0] }));
      for (const z of [-1, 1]) {
        solid.push(part(tube(0.34, 0.34, 0.22, 18), INK, { p: [0, -0.85, z * 1.02], r: [Math.PI / 2, 0, 0] }));
        shine.push(part(ring(0.24, 0.05, 18), '#27e6ff', { p: [0, -0.85, z * 1.15] }));
      }
      break;
    case 'propeller':
      solid.push(part(ball(0.6, 16), '#2f7bff', { p: [0, 0, 0], s: [1, 0.75, 1] }, '#ffd21f'), part(tube(0.05, 0.05, 0.4, 8), '#ff4f4f', { p: [0, 0.58, 0] }));
      spin = merge([part(softBox(1.3, 0.05, 0.22, 0.02, 1), '#ff4f4f', { p: [0, 0.78, 0] }), part(ball(0.09, 8), '#ffd21f', { p: [0, 0.8, 0] })]);
      break;
    case 'wizard':
      solid.push(part(tube(0.86, 0.86, 0.07, 24), '#4a2fc0', { p: [0, 0.08, 0] }), part(cone(0.54, 1.25, 18), '#4a2fc0', { p: [-0.05, 0.7, 0], r: [0, 0, 0.12] }, '#8f6bff'), part(ring(0.5, 0.07, 20), '#ffc71f', { p: [0, 0.18, 0], r: [Math.PI / 2, 0, 0] }));
      shine.push(part(faceted(new THREE.OctahedronGeometry(0.12)), '#ffe36b', { p: [0.16, 0.62, 0.3] }), part(faceted(new THREE.OctahedronGeometry(0.08)), '#ffe36b', { p: [-0.12, 0.95, 0.22] }));
      break;
    case 'crown': {
      solid.push(part(tube(0.56, 0.5, 0.3, 20), '#ffb81f', { p: [0, 0.15, 0] }, '#ffe27a'));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        solid.push(part(cone(0.15, 0.36, 8), '#ffc83a', { p: [Math.cos(a) * 0.47, 0.44, Math.sin(a) * 0.47] }, '#fff0b0'));
        solid.push(part(ball(0.07, 8), ['#ff3f6b', '#2fd4ff', '#5ae08a'][i % 3]!, { p: [Math.cos(a) * 0.55, 0.16, Math.sin(a) * 0.55] }));
      }
      break;
    }
    case 'halo':
      shine.push(part(ring(0.55, 0.075, 30), '#ffe88a', { p: [0, 0.55, 0], r: [Math.PI / 2 - 0.25, 0, 0] }));
      break;
  }
  return { solid, shine, spin };
}

function birdGeometry(skin: Skin) {
  const f = skin.feature;
  const { body, belly, wing, beak } = skin;
  const solid: THREE.BufferGeometry[] = [];
  const shine: THREE.BufferGeometry[] = [];
  const cube = f === 'cube';
  const robot = f === 'robot';

  if (cube) {
    solid.push(part(softBox(1.75, 1.7, 1.75, 0.22), body, {}, '#ff93cc'), part(softBox(1.2, 0.95, 1.5, 0.2), belly, { p: [0.36, -0.36, 0] }));
  } else {
    solid.push(part(ball(1, 44), wing, { s: [1.1, 1, 1] }, body));
    // The belly sits well proud of the body, so the two meet along a clean line.
    solid.push(part(ball(0.8, 40), belly, { p: f === 'penguin' ? [0.33, -0.22, 0] : [0.33, -0.33, 0], s: f === 'penguin' ? [1, 1.12, 1.12] : [1, 0.92, 1.12] }));
  }

  // eyes
  const eyeX = cube ? 0.84 : 0.66;
  if (robot) {
    solid.push(part(softBox(0.62, 0.56, 1.66, 0.2), '#243247', { p: [0.68, 0.28, 0] }));
    for (const z of [-0.34, 0.34]) shine.push(part(softBox(0.08, 0.3, 0.26, 0.04, 1), '#5df0ff', { p: [1, 0.3, z] }));
    solid.push(part(tube(0.035, 0.035, 0.55, 6), '#7b8ba0', { p: [-0.1, 1.2, 0] }));
    shine.push(part(ball(0.12, 10), '#ff5f7a', { p: [-0.1, 1.5, 0] }));
    for (const z of [-1, 1]) solid.push(part(tube(0.2, 0.2, 0.12, 10), '#8ea3b8', { p: [0.1, 0.15, z * 0.98], r: [Math.PI / 2, 0, 0] }));
  } else {
    const big = f === 'owl' ? 1.25 : 1;
    for (const z of [-1, 1]) {
      if (f === 'owl') solid.push(part(ball(0.48, 16), '#fff3d6', { p: [0.56, 0.3, z * 0.42], s: [0.7, 1, 1] }));
      solid.push(part(ball(0.31 * big, 18), '#ffffff', { p: [eyeX, 0.34, z * 0.42], s: [0.9, 1.12, 0.95] }));
      if (f !== 'spirit' && f !== 'penguin' && !cube) solid.push(part(ball(0.17, 10), f === 'toucan' ? '#ffb03a' : '#ff8f8a', { p: [0.8, -0.1, z * 0.64], s: [0.5, 0.62, 0.8] }));
    }
  }

  // feet
  if (f !== 'spirit') {
    for (const z of [-0.35, 0.35]) solid.push(part(softBox(0.42, 0.14, 0.3, 0.06, 1), robot ? '#4a5a70' : beak, { p: [-0.12, cube ? -0.92 : -1, z], r: [0, 0, 0.35] }));
  }

  // tail
  const tail = (n: number, len: number, colors: string[]) => {
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.34;
      solid.push(part(ball(0.3, 12), colors[i % colors.length]!, { p: [-0.95 - len * 0.5, 0.12 + a * 0.9, 0], r: [0, 0, Math.PI - a - 0.12], s: [len * 1.9, 0.6, 0.9] }));
    }
  };
  if (f === 'parrot') tail(4, 0.8, ['#ff5a5f', '#ffc71f', '#2fb4ff', '#33cf7a']);
  else if (f === 'spirit') for (let i = 0; i < 3; i++) solid.push(part(ball(0.42 - i * 0.1, 12), '#dbe7ff', { p: [-0.8 - i * 0.42, -0.3 - i * 0.08, 0] }));
  else if (f === 'phoenix') {
    for (let i = 0; i < 4; i++) shine.push(part(ball(0.28, 10), ['#ff7a1f', '#ffb52e', '#ff4a1f', '#ffd76a'][i]!, { p: [-1.25, -0.28 + i * 0.2, 0], r: [0, 0, Math.PI + 0.3 - i * 0.22], s: [1.9 - i * 0.18, 0.45, 0.6] }));
  } else tail(3, f === 'penguin' ? 0.2 : 0.36, [wing]);

  // head features
  const spike = (color: string, x: number, y: number, r: number, len: number, w = 0.13, top?: string) =>
    part(cone(w, len, 10), color, { p: [x - Math.sin(r) * len * 0.4, y + Math.cos(r) * len * 0.4, 0], r: [0, 0, r] }, top);
  if (f === 'chick' || f === 'gold') solid.push(spike(body, 0.05, 0.92, -0.25, 0.42), spike(body, -0.08, 0.92, 0.3, 0.5), spike(body, -0.2, 0.86, 0.85, 0.36));
  if (f === 'crest') for (let i = 0; i < 4; i++) solid.push(spike(i % 2 ? '#0b7fe0' : body, 0.15 - i * 0.2, 0.9 - i * 0.06, 0.55 + i * 0.22, 0.75 - i * 0.08, 0.15));
  if (f === 'parrot') for (let i = 0; i < 3; i++) solid.push(spike('#ffd21f', 0.15 - i * 0.17, 0.9, 0.1 + i * 0.4, 0.62, 0.12, '#ff8a1f'));
  if (f === 'bow') {
    for (const z of [-1, 1]) solid.push(part(ball(0.27, 12), '#d81f56', { p: [-0.05, 1.03, z * 0.28], s: [0.6, 0.85, 1.1], r: [z * 0.35, 0, 0] }, '#ff5f93'));
    solid.push(part(ball(0.13, 10), '#ffffff', { p: [-0.02, 1.02, 0] }));
  }
  if (f === 'owl') for (const z of [-1, 1]) solid.push(part(cone(0.24, 0.62, 10), wing, { p: [0.12, 1.02, z * 0.52], r: [z * 0.35, 0, 0] }, body));
  if (f === 'phoenix') for (let i = 0; i < 4; i++) shine.push(spike(['#ffd21f', '#ff9a1f', '#ff5a1f', '#ff3f1f'][i]!, 0.22 - i * 0.22, 0.84 - i * 0.05, 0.1 + i * 0.35, 0.85 - i * 0.1, 0.17, '#ffe88a'));
  if (cube) solid.push(part(softBox(0.3, 0.3, 0.3, 0.06, 1), '#ffd21f', { p: [-0.1, 0.98, 0] }));

  // beak, split so that it can open
  const upper: THREE.BufferGeometry[] = [];
  const lower: THREE.BufferGeometry[] = [];
  if (f === 'toucan') {
    upper.push(part(ball(0.36, 18), '#ff8a00', { p: [0.42, 0.06, 0], s: [2, 0.78, 0.72], r: [0, 0, -0.14] }, '#ffd21f'), part(ball(0.2, 12), INK, { p: [1.02, -0.05, 0], s: [0.9, 0.8, 0.78] }));
    lower.push(part(ball(0.28, 14), '#ff6a2b', { p: [0.32, -0.1, 0], s: [1.8, 0.5, 0.7], r: [0, 0, -0.1] }));
  } else if (cube) {
    upper.push(part(softBox(0.6, 0.24, 0.5, 0.06, 1), beak, { p: [0.22, 0.08, 0] }));
    lower.push(part(softBox(0.46, 0.18, 0.42, 0.05, 1), '#ff9a1f', { p: [0.16, -0.1, 0] }));
  } else {
    const hook = f === 'parrot' ? 1.15 : 1;
    upper.push(part(cone(0.27, 0.68 * hook, 14), beak, { p: [0.24, 0.05, 0], r: [0, 0, -Math.PI / 2 - (f === 'parrot' ? 0.35 : 0.1)], s: [1, 1, 1.15] }));
    lower.push(part(cone(0.2, 0.46, 12), beak, { p: [0.15, -0.1, 0], r: [0, 0, -Math.PI / 2 - 0.12], s: [0.7, 1, 1.1] }));
  }

  // one wing, drawn for the near side with the shoulder at the origin
  const w: THREE.BufferGeometry[] = [];
  if (cube) w.push(part(softBox(0.85, 0.16, 0.72, 0.07, 1), wing, { p: [-0.12, 0, 0.36] }));
  else {
    w.push(part(ball(0.5, 14), wing, { p: [-0.05, 0, 0.42], s: [1.05, 0.22, 1] }, f === 'penguin' ? '#3a4870' : undefined));
    for (let i = 0; i < 3; i++) w.push(part(ball(0.28, 12), i % 2 ? wing : skin.glow, { p: [-0.42 - i * 0.02, 0.02, 0.35 + i * 0.27], r: [0, 0.35 - i * 0.28, 0], s: [1.35 - i * 0.12, 0.24, 0.62] }));
  }
  return { solid, shine, upper, lower, wing: w };
}

export interface BirdPose {
  vy: number;
  flap: number;
  time: number;
  dt: number;
  dash: boolean;
  dead: boolean;
  ghost: number;
  shield: number;
  scale: number;
  spin: number;
  /** Look at the camera, for menus. */
  posing?: boolean;
}

export class BirdModel {
  readonly root = new THREE.Group();
  /** Tilts with speed. */
  readonly tilt = new THREE.Group();
  private readonly squash = new THREE.Group();
  private readonly face = new THREE.Group();
  private readonly wings: THREE.Object3D[] = [];
  private lowerBeak!: THREE.Object3D;
  private readonly pupils: THREE.Object3D[] = [];
  private readonly lids: THREE.Object3D[] = [];
  private propeller: THREE.Object3D | null = null;
  private readonly mats: THREE.Material[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly bubble: THREE.Mesh;
  private readonly bubbleMat: THREE.ShaderMaterial;
  private blink = 2;
  private angle = 0;
  private st = 1;
  private size = 1;
  private opacity = 1;
  private readonly baseOpacity: number;

  constructor(readonly skin: Skin, hat: HatId, tint?: { color: string; opacity: number }) {
    const f = skin.feature;
    this.baseOpacity = tint?.opacity ?? (f === 'spirit' ? 0.8 : 1);
    const g = birdGeometry(skin);
    const h = hatGeometry(hat);
    const own = <T extends THREE.BufferGeometry>(x: T) => {
      this.geos.push(x);
      return x;
    };
    const skinMat = lit(
      f === 'gold' ? { roughness: 0.22, metalness: 0.95, envMapIntensity: 2.4 } : f === 'robot' ? { roughness: 0.3, metalness: 0.65, envMapIntensity: 1.8 } : { roughness: 0.6 },
    );
    const glowMat = glow(1.7);
    const plain = lit({ roughness: 0.45 });
    this.mats.push(skinMat, glowMat, plain);
    if (tint) {
      for (const m of [skinMat, plain]) {
        m.emissive.set(tint.color);
        m.emissiveIntensity = 0.6;
        m.color.set(tint.color);
      }
    }
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(own(geo), m);
      o.castShadow = m !== glowMat && !tint;
      return o;
    };
    this.face.add(mesh(merge(g.solid), skinMat));
    if (g.shine.length) this.face.add(mesh(merge(g.shine), glowMat));

    const beakX = f === 'cube' ? 0.86 : 0.94;
    const upper = mesh(merge(g.upper), f === 'gold' ? skinMat : plain);
    upper.position.set(beakX, 0.02, 0);
    this.lowerBeak = mesh(merge(g.lower), f === 'gold' ? skinMat : plain);
    this.lowerBeak.position.set(beakX, 0.0, 0);
    this.face.add(upper, this.lowerBeak);

    const wingGeo = own(merge(g.wing));
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      const m = new THREE.Mesh(wingGeo, skinMat);
      m.castShadow = !tint;
      pivot.position.set(-0.12, 0.02, side * (f === 'cube' ? 0.84 : 0.86));
      pivot.scale.z = side;
      pivot.add(m);
      this.face.add(pivot);
      this.wings.push(pivot);
    }
    if (f !== 'robot') {
      const big = f === 'owl' ? 1.2 : 1;
      const pupil = own(merge([part(ball(0.18 * big, 14), INK, { s: [0.5, 1.15, 1] }), part(ball(0.065, 8), '#ffffff', { p: [0.07, 0.09, 0.05] })]));
      const lid = own(merge([part(new THREE.SphereGeometry(0.34 * big, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), f === 'penguin' || f === 'toucan' ? skin.wing : skin.body)]));
      const ex = f === 'cube' ? 0.84 : 0.66;
      for (const z of [-1, 1]) {
        const p = new THREE.Mesh(pupil, plain);
        p.position.set(ex + 0.23 * big, 0.34, z * 0.46);
        this.pupils.push(p);
        const l = new THREE.Mesh(lid, skinMat);
        l.position.set(ex - 0.01, 0.34, z * 0.42);
        this.lids.push(l);
        this.face.add(p, l);
      }
    }
    const hatGroup = new THREE.Group();
    hatGroup.position.set(f === 'cube' ? -0.05 : 0.02, f === 'cube' ? 0.86 : 0.85, 0);
    hatGroup.rotation.z = -0.1;
    if (h.solid.length) hatGroup.add(mesh(merge(h.solid), plain));
    if (h.shine.length) hatGroup.add(mesh(merge(h.shine), glowMat));
    if (h.spin) hatGroup.add((this.propeller = mesh(h.spin, plain)));
    this.face.add(hatGroup);

    this.squash.add(this.face);
    this.tilt.add(this.squash);
    this.root.add(this.tilt);
    this.root.scale.setScalar(19.5 * U);

    this.bubbleMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color('#38bdf8') }, uTime: { value: 0 }, uA: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vN, vV, vP; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uTime, uA; varying vec3 vN, vV, vP;
        void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float s = smoothstep(0.86, 1.0, sin(vP.y * 7.0 - uTime * 4.0));
          gl_FragColor = vec4(uColor * (f * 1.9 + 0.1 + s * 0.14), 1.0) * uA; }`,
    });
    this.bubble = new THREE.Mesh(own(ball(1.75, 28)), this.bubbleMat);
    this.bubble.visible = false;
    this.root.add(this.bubble);
    this.mats.push(this.bubbleMat);
    this.setOpacity(this.baseOpacity);
  }

  private setOpacity(o: number) {
    this.opacity = o;
    for (const m of this.mats) {
      if (m === this.bubbleMat) continue;
      m.transparent = o < 0.99;
      m.opacity = o;
      m.depthWrite = o > 0.5;
    }
  }

  update(p: BirdPose) {
    const { dt, time } = p;
    const target = p.dead ? this.angle : p.dash ? 0 : THREE.MathUtils.clamp(-p.vy * 0.085 + 0.12, -1.15, 0.5);
    this.angle = damp(this.angle, target, target > this.angle ? 22 : 9, dt);
    this.tilt.rotation.z = p.dead ? p.spin : this.angle;
    this.face.rotation.y = damp(this.face.rotation.y, p.posing ? -0.75 : -0.42, 5, dt);
    // Stretch along the direction of travel, squash on each flap.
    const stretch = p.dash ? 1.22 : 1 + THREE.MathUtils.clamp(Math.abs(p.vy) - 4, 0, 5) * 0.022 - p.flap * 0.1;
    this.st = damp(this.st, stretch, 20, dt);
    this.squash.scale.set(this.st, 1 / Math.sqrt(this.st), 1 / Math.sqrt(this.st));
    this.size = damp(this.size, p.scale, 12, dt);
    this.root.scale.setScalar(19.5 * U * this.size);

    const idle = Math.sin(time * 9) * 0.35;
    const beat = p.flap > 0 ? Math.sin((1 - p.flap) * Math.PI * 1.6) * 1.25 - 0.15 : p.dead ? 0.9 : p.dash ? -0.1 : p.vy > 3 ? 0.65 : idle;
    for (let i = 0; i < 2; i++) this.wings[i]!.rotation.x = (i ? 1 : -1) * beat;
    this.wings.forEach((w) => (w.rotation.y = p.dash ? Math.sign(w.scale.z) * 0.7 : 0));
    this.lowerBeak.rotation.z = damp(this.lowerBeak.rotation.z, p.flap > 0.35 || p.dead ? -0.5 : -0.02, 24, dt);

    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3;
    const shut = p.dead ? 0.35 : this.blink < 0 ? 1 : p.dash ? 0.42 : 0;
    for (const l of this.lids) {
      l.visible = shut > 0;
      l.rotation.z = -0.2 - shut * 1.35;
    }
    for (const q of this.pupils) q.position.y = 0.34 + THREE.MathUtils.clamp(-p.vy * 0.012, -0.08, 0.08);
    if (this.propeller) this.propeller.rotation.y = time * 22;

    const o = p.ghost > 0 ? (p.ghost < 50 && Math.floor(p.ghost / 6) % 2 ? 0.8 : 0.36) : this.baseOpacity;
    if (Math.abs(o - this.opacity) > 0.01) this.setOpacity(o);
    const showShield = p.shield > 0 && !(p.shield < 100 && Math.floor(p.shield / 8) % 2);
    this.bubble.visible = p.shield > 0;
    this.bubbleMat.uniforms.uA!.value = damp(this.bubbleMat.uniforms.uA!.value, showShield ? 1 : 0.15, 18, dt);
    this.bubbleMat.uniforms.uTime!.value = time;
  }

  dispose() {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

/** Renders small pictures of birds and hats for the shop, then throws the renderer away. */
export function portraits(list: { key: string; skin: Skin; hat: HatId }[], size = 176): Map<string, string> {
  const out = new Map<string, string>();
  let r: THREE.WebGLRenderer;
  try {
    r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return out;
  }
  r.setSize(size, size, false);
  r.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#dff2ff', '#b9a0d8', 2));
  const sun = new THREE.DirectionalLight('#fff3d8', 2.8);
  sun.position.set(-2, 4, 5);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  cam.position.set(0.02, 0.09, 3.6);
  const done: BirdModel[] = [];
  for (const it of list) {
    const b = new BirdModel(it.skin, it.hat);
    b.root.position.set(-0.02, it.hat === 'none' || it.hat === 'headphones' ? 0 : -0.13, 0);
    for (let i = 0; i < 12; i++) b.update({ vy: -1, flap: 0, time: 0.12, dt: 0.1, dash: false, dead: false, ghost: 0, shield: 0, scale: it.hat === 'none' ? 1 : 0.88, spin: 0, posing: true });
    scene.add(b.root);
    r.render(scene, cam);
    out.set(it.key, r.domElement.toDataURL('image/png'));
    scene.remove(b.root);
    done.push(b);
  }
  // Kept until the end: disposing each one would make the next compile the same shaders again.
  for (const b of done) b.dispose();
  r.dispose();
  r.forceContextLoss();
  return out;
}
