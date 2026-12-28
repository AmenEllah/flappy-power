import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BIOMES, BOSS_RX, POWERUPS } from '../core/config';
import type { Sim, SimEvent } from '../core/sim';
import type { HatId, Skin, TrailId } from '../meta/cosmetics';
import { SKINS } from '../meta/cosmetics';
import { BirdModel } from './bird';
import { BossModel } from './boss';
import { Coins, Gates, Hazards, Orbs } from './items';
import { ball, box, damp, faceted, lit, merge, part, toY, tube, U } from './kit';
import { type Burst, Debris, Particles, Shape } from './particles';
import { type Signature, signatureOf } from './signature';
import { Blend, Clouds, type Frame, Ground, Scenery, Sky } from './stage';
import { WORLDS } from './worlds';

export type Tier = 'high' | 'medium' | 'low';
export interface FrameInput {
  sim: Sim;
  /** Interpolated between simulation steps. */
  dist: number;
  y: number;
  lunge: number;
  dt: number;
  /** Extra scenery movement this frame while the course itself stands still. */
  drift: number;
  menu: boolean;
  ghost: { sim: Sim; dist: number; y: number } | null;
}

const TAN = Math.tan(THREE.MathUtils.degToRad(15));

const Finish = {
  uniforms: { tDiffuse: { value: null }, uDash: { value: 0 }, uGrey: { value: 0 }, uAspect: { value: 1 }, uC: { value: new THREE.Vector2(0.3, 0.5) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uDash, uGrey, uAspect; uniform vec2 uC; varying vec2 vUv;
    void main(){ vec2 d = vUv - uC; vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uDash > 0.01) { float k = uDash * 0.028; vec2 o = vec2(d.x * k + k * 0.22, d.y * k * 0.3); vec3 s = c;
        for (int i = 1; i < 6; i++) { vec2 q = o * float(i) * 0.32; s += vec3(texture2D(tDiffuse, vUv - q * 1.25).r, texture2D(tDiffuse, vUv - q).g, texture2D(tDiffuse, vUv - q * 0.75).b); }
        c = mix(c, s / 6.0, smoothstep(0.03, 0.3, length(d * vec2(uAspect, 1.0)))); }
      float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(l) * vec3(0.82, 0.86, 1.05), uGrey);
      vec2 e = (vUv - 0.5) * vec2(min(uAspect, 1.0), 1.0); c *= 1.0 - smoothstep(0.42, 0.95, length(e) * 1.25) * 0.32; gl_FragColor = vec4(c, 1.0); }`,
};

export class View {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 260);
  private readonly sky = new Sky();
  private readonly ground = new Ground();
  private readonly scenery = new Scenery();
  private readonly clouds: Clouds;
  private readonly blend = new Blend();
  private readonly sun = new THREE.DirectionalLight('#fff', 3);
  private readonly hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  private readonly gates = new Gates();
  private readonly coins = new Coins();
  private readonly orbs = new Orbs();
  private readonly hazards = new Hazards();
  readonly particles = new Particles();
  private readonly debris = new Debris(faceted(new THREE.DodecahedronGeometry(0.6, 0)));
  private bird: BirdModel;
  private skin: Skin = SKINS[0]!;
  private signature: Signature = signatureOf('sunny');
  /** Signatures are written at bird scale, then enlarged to read from the play camera. */
  private readonly emit = (b: Burst) => this.particles.emit({ ...b, size: b.size! * 1.6, life: b.life! * 1.45 });
  private hat: HatId = 'none';
  private trail: TrailId = 'none';
  private readonly ghost: BirdModel;
  private readonly marker: THREE.Group;
  private boss: BossModel | null = null;
  private bossGone = 0;
  private bossAt = new THREE.Vector3();
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private finish: ShaderPass | null = null;
  private tier: Tier = 'high';
  private width = 1;
  private height = 1;
  private time = 0;
  private scrollBase = 0;
  private lastDist = 0;
  private menuK = 1;
  private transition = 2;
  private flap = 0;
  private corpse: { y: number; vy: number; spin: number; w: number; x: number } | null = null;
  private shakeT = 0;
  private shakeAmp = 0;
  private dashK = 0;
  private grey = 0;
  private weatherT = 0;
  private trailT = 0;
  private eyeLag = 0;
  private frame: Frame = { x: 0, dist: 30, tan: TAN, aspect: 1 };
  private edge = -99;
  shakeOn = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();
    this.scene.fog = new THREE.Fog('#fff', 40, 140);

    const puff = merge([
      part(ball(1.3, 14), '#cfdcf2', { s: [1.5, 0.8, 1] }, '#ffffff'), part(ball(1, 12), '#d8e4f6', { p: [1.5, -0.1, 0.1], s: [1.2, 0.75, 1] }, '#ffffff'),
      part(ball(0.95, 12), '#d8e4f6', { p: [-1.5, -0.15, 0.1], s: [1.25, 0.7, 1] }, '#ffffff'), part(ball(0.95, 12), '#e4ecfa', { p: [0.4, 0.7, 0] }, '#ffffff'),
    ]);
    this.clouds = new Clouds(puff);
    const s = this.sun.shadow;
    s.camera.left = -16; s.camera.right = 26; s.camera.top = 22; s.camera.bottom = -12; s.camera.near = 1; s.camera.far = 80;
    s.bias = -0.0006; s.normalBias = 0.03; s.radius = 3;
    this.sun.position.set(-9, 24, 18);
    this.sun.target.position.set(4, 0, -4);

    this.bird = new BirdModel(this.skin, this.hat);
    this.ghost = new BirdModel(SKINS[7]!, 'none', { color: '#bcd4ff', opacity: 0.38 });
    this.marker = new THREE.Group();
    const post = new THREE.Mesh(merge([part(tube(0.06, 0.06, 1.6, 8), '#ffffff', { p: [0, 0.8, 0] }), part(box(0.9, 0.55, 0.06), '#7da2ff', { p: [0.42, 1.3, 0] }, '#bcd4ff')]), lit());
    post.castShadow = true;
    this.marker.add(post);
    this.marker.visible = false;
    this.scene.add(this.sky.mesh, this.ground.group, this.scenery.group, this.clouds.mesh, this.sun, this.sun.target, this.hemi, this.gates.group, this.coins.mesh, this.orbs.group, this.hazards.group, this.debris.mesh, this.particles.points, this.bird.root, this.ghost.root, this.marker);
    this.resize();
  }

  // ---------------------------------------------------------------- setup

  setTier(t: Tier) {
    this.tier = t;
    const dpr = Math.min(window.devicePixelRatio || 1, t === 'high' ? 2 : t === 'medium' ? 1.5 : 1);
    this.renderer.setPixelRatio(dpr);
    this.sun.castShadow = t !== 'low';
    const size = t === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.particles.density = t === 'high' ? 1 : t === 'medium' ? 0.75 : 0.5;
    this.particles.setGlow(t === 'high' ? 1 : 0.3);
    this.composer?.dispose();
    this.composer = null;
    if (t === 'high') {
      const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass((this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.5, 1)));
      this.composer.addPass((this.finish = new ShaderPass(Finish)));
      this.composer.addPass(new OutputPass());
    }
    this.resize();
  }
  getTier() { return this.tier; }

  setLook(skin: Skin, hat: HatId, trail: TrailId) {
    this.trail = trail;
    if (skin === this.skin && hat === this.hat) return;
    this.skin = skin;
    this.signature = signatureOf(skin.id);
    this.hat = hat;
    this.bird.dispose();
    this.bird = new BirdModel(skin, hat);
    this.scene.add(this.bird.root);
  }

  resize() {
    this.width = this.canvas.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(this.width, this.height);
    this.particles.resize(this.height * this.renderer.getPixelRatio(), TAN);
  }

  /** Clears the stage for a new run without a jump in the scenery. */
  begin(world: number) {
    this.scrollBase += this.lastDist;
    this.lastDist = 0;
    this.corpse = null;
    this.flap = 0;
    this.grey = 0;
    this.bossGone = 0;
    this.boss?.dispose();
    this.boss = null;
    this.debris.clear();
    this.goTo(world, 0.8);
  }
  private goTo(world: number, seconds: number) {
    if (this.blend.to === world) return;
    this.blend.from = this.blend.to;
    this.blend.to = world;
    this.blend.t = 0;
    this.transition = seconds;
  }
  /** Builds the next world ahead of time, so arriving there does not stutter. */
  warm(world: number) {
    const w = world % BIOMES.length;
    this.gates.prepare(w);
    this.scenery.prepare(w);
    this.renderer.compile(this.scene, this.camera);
  }

  /** Screen position, in CSS pixels, of a point in the simulation. */
  project(x: number, y: number, dist: number): { x: number; y: number } {
    const v = new THREE.Vector3((x - dist) * U, toY(y), 0).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  shake(amount: number) {
    if (!this.shakeOn) return;
    this.shakeAmp = Math.max(this.shakeAmp, amount);
    this.shakeT = 0;
  }

  // ---------------------------------------------------------------- events

  handle(e: SimEvent, sim: Sim) {
    const P = this.particles;
    const by = toY(sim.y);
    const rel = (x: number) => (x - sim.dist) * U;
    switch (e.type) {
      case 'flap':
        this.flap = 1;
        this.signature.flap(this.emit, 0, by);
        break;
      case 'gate':
        P.emit({ x: rel(e.x), y: toY(e.y), n: 6, color: ['#ffffff', '#ffe36b'], shape: Shape.Star, power: 3, life: 0.5, size: 0.22 });
        break;
      case 'near':
        P.emit({ x: 0.1, y: by, n: 14, color: ['#ffffff', '#5de1ff'], shape: Shape.Spark, power: 6, life: 0.4, size: 0.3, add: 1 });
        break;
      case 'combo':
        P.emit({ x: 0, y: by, n: 26, color: ['#ff5a5f', '#ffc21a', '#5ad36f', '#2fb4ff', '#a06bff'], shape: Shape.Star, power: 7, gravity: 6, life: 0.9, size: 0.28 });
        break;
      case 'coin':
        P.emit({ x: rel(e.x), y: toY(e.y), n: 6, color: ['#fff2b0', '#ffc21a'], shape: Shape.Spark, power: 3.4, life: 0.35, size: 0.34, add: 0.8 });
        break;
      case 'orb':
      case 'cell': {
        const color = e.type === 'cell' ? '#ffd21f' : POWERUPS[e.power].color;
        P.emit({ x: rel(e.x), y: toY(e.y), n: 22, color: [color, '#ffffff'], shape: Shape.Dot, power: 7, life: 0.55, size: 0.16 });
        P.emit({ x: rel(e.x), y: toY(e.y), n: 1, color, shape: Shape.Ring, life: 0.6, size: 1, grow: 3.4 });
        break;
      }
      case 'powerFull':
        P.emit({ x: 0, y: by, n: 1, color: '#ffd21f', shape: Shape.Ring, life: 0.7, size: 1, grow: 3, world: false });
        break;
      case 'dash':
        this.shake(0.25);
        P.emit({ x: -0.2, y: by, n: 26, color: this.signature.dash, shape: Shape.Spark, power: 7, vx: -8, life: 0.5, size: 0.5, add: 0.9 });
        P.emit({ x: 0, y: by, n: 1, color: '#ffffff', shape: Shape.Ring, life: 0.45, size: 1.2, grow: 4 });
        break;
      case 'smash': {
        const colors = this.gates.colors(e.gate);
        const x = rel(e.gate.x) + 0.8;
        const top = toY(e.gate.gapY - e.gate.gap / 2);
        const bottom = toY(e.gate.gapY + e.gate.gap / 2);
        for (let y = 0.6; y < bottom; y += 1.3) this.debris.burst(x, y, colors, 5, 9, 0.75);
        for (let y = top + 0.6; y < 14.5; y += 1.3) this.debris.burst(x, y, colors, 5, 9, 0.75);
        P.emit({ x, y: by, n: 16, color: ['#ffffff', colors[0]!], shape: Shape.Smoke, power: 6, life: 0.7, size: 1.5, grow: 1 });
        this.shake(0.42);
        break;
      }
      case 'pop':
        P.emit({ x: rel(e.x), y: toY(e.y), n: 14, color: ['#ff6bb0', '#ffffff', '#ffb02e'], shape: Shape.Spark, power: 6, life: 0.45, size: 0.4, add: 0.8 });
        break;
      case 'shieldBreak':
        P.emit({ x: 0, y: by, n: 34, color: ['#38bdf8', '#c9f0ff'], shape: Shape.Bubble, power: 9, life: 0.7, size: 0.3 });
        P.emit({ x: 0, y: by, n: 1, color: '#38bdf8', shape: Shape.Ring, life: 0.5, size: 1.6, grow: 3 });
        this.shake(0.5);
        break;
      case 'bossIn':
        this.boss?.dispose();
        this.boss = new BossModel(e.stage);
        this.bossGone = 0;
        this.scene.add(this.boss.root);
        break;
      case 'bossHit':
        this.boss?.hit();
        this.shake(0.8);
        P.emit({ x: rel(e.x) - 0.8, y: toY(e.y), n: 40, color: ['#ffffff', '#ffd21f', '#ff7a1f'], shape: Shape.Star, power: 13, gravity: 8, life: 0.8, size: 0.4 });
        P.emit({ x: rel(e.x) - 0.8, y: toY(e.y), n: 1, color: '#ffffff', shape: Shape.Ring, life: 0.5, size: 2, grow: 4 });
        P.emit({ x: rel(e.x), y: toY(e.y), n: 12, color: ['#3b3560', '#8d84c0'], shape: Shape.Feather, power: 6, gravity: 3, life: 1.4, size: 0.5 });
        break;
      case 'bossDown':
        this.bossGone = 0.0001;
        P.emit({ x: this.bossAt.x, y: this.bossAt.y, n: 60, color: ['#ff5a5f', '#ffc21a', '#5ad36f', '#2fb4ff', '#a06bff', '#ffffff'], shape: Shape.Star, power: 15, gravity: 9, life: 1.5, size: 0.4 });
        break;
      case 'stage':
        this.goTo(e.stage % BIOMES.length, 2.4);
        break;
      case 'death':
        this.corpse = { y: by, vy: 8.5, spin: 0, w: 9, x: 0 };
        this.shake(0.9);
        P.emit({ x: 0, y: by, n: 26, color: [this.skin.body, this.skin.wing, this.skin.belly], shape: Shape.Feather, power: 7, gravity: 3.5, life: 1.7, size: 0.42 });
        P.emit({ x: 0.3, y: by, n: 10, color: '#ffffff', shape: Shape.Star, power: 6, life: 0.5, size: 0.4 });
        break;
      case 'revive':
        this.corpse = null;
        this.grey = 0;
        P.emit({ x: 0, y: by, n: 40, color: ['#ffe36b', '#ffffff'], shape: Shape.Spark, power: 8, life: 0.9, size: 0.5, add: 1 });
        P.emit({ x: 0, y: by, n: 1, color: '#ffe36b', shape: Shape.Ring, life: 0.7, size: 1.5, grow: 4 });
        break;
    }
  }

  // ---------------------------------------------------------------- frame

  private aim(input: FrameInput, birdY: number, dt: number) {
    const aspect = this.width / this.height;
    const portrait = aspect < 0.85;
    const tall = Math.max(15.6, 10.2 / aspect);
    const extra = tall - 15.6;
    this.menuK = damp(this.menuK, input.menu ? 1 : 0, input.menu ? 5 : 4.2, dt);
    const k = this.menuK * this.menuK * (3 - 2 * this.menuK);
    const close = portrait ? Math.max(8.4, 4.6 / aspect) : 7.4;
    const h = THREE.MathUtils.lerp(tall, close, k) * (1 - this.dashK * 0.045);
    const w = h * aspect;
    const low = -2.3 - extra * 0.42;
    const playC = low + tall / 2;
    const menuC = birdY + h * (portrait ? 0.04 : 0.02);
    const cy = THREE.MathUtils.lerp(playC, menuC, k);
    const cx = THREE.MathUtils.lerp(w * 0.24, portrait ? 0 : w * 0.19, k);
    this.eyeLag = damp(this.eyeLag, birdY - 6.8, 3, dt);
    const eye = THREE.MathUtils.lerp(3.1 + this.eyeLag * 0.09, birdY - 0.9, k);
    const dist = h / 2 / TAN;

    this.shakeT += dt;
    this.shakeAmp = damp(this.shakeAmp, 0, 7, dt);
    const sx = Math.sin(this.shakeT * 71) * this.shakeAmp * 0.55;
    const sy = Math.cos(this.shakeT * 83) * this.shakeAmp * 0.55;

    this.camera.position.set(cx, eye, dist);
    this.camera.aspect = aspect;
    // Shift the lens instead of tilting the camera: pipes stay perfectly vertical and the horizon stays low.
    this.camera.setViewOffset(this.width, this.height, (sx / h) * this.height, (-(cy - eye + sy) / h) * this.height, this.width, this.height);
    this.camera.near = 2;
    this.camera.far = dist + 190;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.frame = { x: cx, dist, tan: TAN, aspect };
    return { h, w, cx, cy, eye, dist, right: cx + w / 2, left: cx - w / 2 };
  }

  render(input: FrameInput) {
    const { sim, dt } = input;
    this.time += dt;
    const time = this.time;
    this.scrollBase += input.drift;
    const scroll = this.scrollBase + input.dist;
    const moved = (input.dist - this.lastDist + input.drift) * U;
    this.lastDist = input.dist;

    const dash = sim.phase === 'play' && (sim.dashing || sim.lunge > 0);
    this.dashK = damp(this.dashK, dash ? 1 : 0, dash ? 16 : 6, dt);
    this.flap = Math.max(0, this.flap - dt * 4.2);

    // The bird, or what is left of it.
    let y = toY(input.y);
    let x = input.lunge * U;
    const c = this.corpse;
    if (c) {
      c.vy -= 30 * dt;
      c.y += c.vy * dt;
      c.spin -= c.w * dt;
      if (c.y < 0.42) {
        c.y = 0.42;
        if (c.vy < -3) this.particles.emit({ x: c.x, y: 0.1, n: 10, color: [WORLDS[this.blend.to]!.mood.lip, '#ffffff'], shape: Shape.Smoke, power: 3, vy: 1.4, life: 0.6, size: 0.7, grow: 1 });
        c.vy = c.vy < -4 ? -c.vy * 0.4 : 0;
        c.w *= 0.45;
      }
      y = c.y;
      x = c.x;
      this.grey = damp(this.grey, 0.45, 3, dt);
    }
    const ready = sim.phase === 'ready';
    if (ready) y += Math.sin(time * 2.4) * 0.16;

    const cam = this.aim(input, ready || input.menu ? toY(input.y) : y, dt);

    // World blend.
    if (this.blend.t < 1) this.blend.t = Math.min(1, this.blend.t + dt / this.transition);
    this.edge = THREE.MathUtils.lerp(cam.right + 6, cam.left - 14, this.blend.t);
    if (this.blend.t >= 1) this.blend.from = this.blend.to;
    this.blend.update();
    const b = this.blend;
    this.sky.set(b, time, TAN * this.frame.aspect, (cam.cy + cam.h / 2 - cam.eye) / cam.dist);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(b.color('fog'));
    fog.near = b.n('fogNear') + (cam.dist - 29);
    fog.far = b.n('fogFar') + (cam.dist - 29);
    this.sun.color.copy(b.color('light'));
    this.sun.intensity = b.n('lightPower') * 0.72;
    this.hemi.color.copy(b.color('ambientSky'));
    this.hemi.groundColor.copy(b.color('ambientGround'));
    this.hemi.intensity = b.n('ambientPower') * 0.8;
    const su = scroll * U;
    this.ground.set(b, su, this.edge, this.frame);
    this.scenery.update(b, su, this.frame, time, this.edge, this.tier === 'low' ? 0.6 : 1);
    this.clouds.update(b, su, this.frame, time);

    const right = cam.right + 2.5;
    const show = !input.menu;
    this.gates.group.visible = this.coins.mesh.visible = this.orbs.group.visible = this.hazards.group.visible = show;
    this.gates.update(sim.gates, input.dist, right);
    this.coins.update(sim.coins, input.dist, right, time);
    this.orbs.update(sim.orbs, input.dist, right, time);
    this.hazards.update(sim.shots, sim.lava, input.dist, right, time);
    if (show) for (const l of sim.lava) {
      const lx = (l.x - input.dist) * U;
      if (lx < right && lx > cam.left && toY(l.y) > 0 && Math.random() < dt * 40) this.particles.emit({ x: lx, y: toY(l.y), color: ['#ffb02e', '#ff5a14'], shape: Shape.Spark, power: 0.8, life: 0.5, size: 0.6, add: 0.9 });
    }

    this.bird.root.position.set(x, y, c ? 0.4 : 0);
    this.bird.update({
      vy: ready ? Math.cos(time * 2.4) * -0.8 : sim.vy, flap: this.flap, time, dt, dash: this.dashK > 0.5, dead: !!c, ghost: sim.active.ghost,
      shield: sim.active.shield || (sim.grace > 40 ? sim.grace : 0), scale: sim.active.shrink > 0 ? 0.6 : 1, spin: c?.spin ?? 0, posing: input.menu,
    });
    this.spawnTrail(sim, x, y, dt, dash, !!c);

    const g = input.ghost;
    this.ghost.root.visible = false;
    this.marker.visible = false;
    if (g && show) {
      const gx = (g.dist - input.dist) * U;
      if (g.sim.phase === 'dead') {
        this.marker.visible = gx > cam.left - 2 && gx < right;
        this.marker.position.set(gx, 0, -1.7);
      } else if (gx > cam.left - 2 && gx < right) {
        this.ghost.root.visible = true;
        this.ghost.root.position.set(gx, toY(g.y), -0.9);
        this.ghost.update({ vy: g.sim.vy, flap: Math.max(0, -g.sim.vy / 7.5), time, dt, dash: g.sim.dashing, dead: false, ghost: 0, shield: 0, scale: 1, spin: 0 });
      }
    }

    this.updateBoss(sim, input, dt);
    this.weather(b.to, dt, cam.left, cam.right, moved);
    this.particles.update(dt, moved);
    this.debris.update(dt, moved);

    if (this.composer && this.bloom && this.finish) {
      this.bloom.strength = b.n('bloom');
      const u = this.finish.uniforms;
      u.uDash!.value = this.dashK;
      u.uGrey!.value = this.grey;
      u.uAspect!.value = this.frame.aspect;
      u.uC!.value.set((x - cam.left) / cam.w, (y - (cam.cy - cam.h / 2)) / cam.h);
      this.composer.render(dt);
    } else this.renderer.render(this.scene, this.camera);
  }

  private updateBoss(sim: Sim, input: FrameInput, dt: number) {
    const m = this.boss;
    if (!m) return;
    const b = sim.boss;
    if (b) {
      this.bossAt.set(b.rx * U, toY(b.y), -0.1);
      m.root.position.copy(this.bossAt);
      // Lean back while the bird flies in, so the hit lands on contact.
      if (input.lunge > 0) m.root.position.x += (input.lunge / BOSS_RX) * 0.25;
      m.update(this.time, dt, { stun: b.stun, cooldown: b.cooldown, dead: 0 });
      return;
    }
    if (this.bossGone > 0) {
      this.bossGone += dt;
      const t = this.bossGone;
      m.root.position.set(this.bossAt.x + t * 5, this.bossAt.y + 6 * t - 15 * t * t, 1.2);
      m.update(this.time, dt, { stun: 1, cooldown: 99, dead: t });
      if (Math.random() < dt * 30) this.particles.emit({ x: m.root.position.x, y: m.root.position.y, n: 3, color: ['#ffffff', '#ffb02e'], shape: Shape.Smoke, power: 4, life: 0.6, size: 1.4, grow: 1 });
      if (t > 1.6) {
        m.dispose();
        this.boss = null;
      }
    }
  }

  private spawnTrail(sim: Sim, x: number, y: number, dt: number, dash: boolean, dead: boolean) {
    if (dead) return;
    this.trailT += dt;
    const every = 1 / 60;
    while (this.trailT > every) {
      this.trailT -= every;
      const P = this.particles;
      const at = { x: x - 0.45, y: y - 0.05, z: -0.15 };
      if (dash) {
        P.emit({ ...at, n: 2, color: this.signature.dash, shape: Shape.Spark, power: 1.6, vx: -5, life: 0.35, size: 0.95, add: 0.9, spread: 0.3 });
        continue;
      }
      if (sim.active.magnet > 0 && Math.random() < 0.16) P.emit({ x, y, n: 1, color: '#f062d8', shape: Shape.Ring, life: 0.5, size: 2.6, grow: -0.75, world: false });
      this.signature.fly(this.emit, x, y, this.time - this.trailT);
      const r = Math.random();
      switch (this.trail) {
        case 'feathers': if (r < 0.14) P.emit({ ...at, color: ['#ffffff', this.skin.body, this.skin.glow], shape: Shape.Feather, power: 0.7, gravity: 1.6, life: 1.3, size: 0.3 }); break;
        case 'bubbles': if (r < 0.2) P.emit({ ...at, color: ['#7fd8ff', '#e0f8ff'], shape: Shape.Bubble, power: 0.8, vy: 0.9, life: 1.2, size: 0.32 }); break;
        case 'sparks': if (r < 0.5) P.emit({ ...at, color: ['#fff3b0', '#ffd21f'], shape: Shape.Star, power: 1.4, gravity: 3, life: 0.7, size: 0.2 }); break;
        case 'hearts': if (r < 0.16) P.emit({ ...at, color: ['#ff7fa8', '#ff4f7f', '#ffc0d4'], shape: Shape.Heart, power: 0.6, vy: 0.6, life: 1.1, size: 0.32 }); break;
        case 'rainbow': {
          const bands = ['#ff5a5f', '#ff9a2e', '#ffe14a', '#5ad36f', '#2fb4ff', '#a06bff'];
          bands.forEach((color, i) => P.emit({ x: at.x, y: y + 0.26 - i * 0.105, z: -0.2, color, shape: Shape.Dot, life: 0.62, size: 0.16 }));
          break;
        }
        case 'fire': P.emit({ ...at, color: ['#ffe36b', '#ff9a1f', '#ff4a1f'], shape: Shape.Spark, power: 0.9, vy: 0.8, life: 0.45, size: 0.75, add: 0.9 }); break;
      }
    }
  }

  private weather(world: number, dt: number, left: number, right: number, moved: number) {
    this.weatherT += dt * (this.tier === 'low' ? 0.4 : 1) * ((right - left) / 24);
    const P = this.particles;
    const kind = WORLDS[world]!.mood.weather;
    const rate = { pollen: 7, dust: 9, rain: 70, snow: 42, embers: 26, stardust: 10 }[kind];
    while (this.weatherT > 1 / rate) {
      this.weatherT -= 1 / rate;
      const x = left + Math.random() * (right - left + 10) + moved * 40;
      const z = -7 + Math.random() * 11;
      switch (kind) {
        case 'pollen': P.emit({ x, y: 1 + Math.random() * 9, z, color: ['#fffbe0', '#ffffff'], shape: Shape.Spark, power: 0.4, vy: 0.2, drag: 0.1, life: 5, size: 0.16 }); break;
        case 'dust': P.emit({ x, y: Math.random() * 4, z, color: '#ffd9a8', shape: Shape.Smoke, power: 0.4, vx: -2.4, drag: 0, life: 3, size: 1 }); break;
        case 'rain': P.emit({ x, y: 15, z, color: '#9fb8ff', shape: Shape.Spark, vy: -19, vx: -1.5, drag: 0, life: 1.1, size: 0.13 }); break;
        case 'snow': P.emit({ x, y: 15.5, z, color: '#ffffff', shape: Shape.Dot, power: 0.6, vy: -2.6, vx: -0.6, drag: 0, life: 6.5, size: 0.13 }); break;
        case 'embers': P.emit({ x, y: Math.random() * 2, z, color: ['#ff9a2e', '#ff5a1a'], shape: Shape.Spark, power: 0.7, vy: 2.4, drag: 0.1, life: 4, size: 0.24, add: 0.9 }); break;
        case 'stardust': P.emit({ x, y: Math.random() * 13, z, color: ['#c9b8ff', '#9fe8ff'], shape: Shape.Spark, power: 0.2, drag: 0, life: 4, size: 0.2, add: 0.8 }); break;
      }
    }
  }
}
