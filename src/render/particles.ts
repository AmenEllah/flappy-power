import * as THREE from 'three';

export const enum Shape { Dot, Star, Feather, Heart, Bubble, Spark, Smoke, Ring, Leaf, Petal, Flake, Note, Square, Bolt, Moon, Coin, Drop, Block, Spirit, Glint }

const ROWS = 5;
/** Shapes that spin as they fly. */
const TUMBLES = new Set<Shape>([Shape.Star, Shape.Feather, Shape.Leaf, Shape.Petal, Shape.Flake, Shape.Block]);

function atlas(): THREE.CanvasTexture {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * ROWS;
  const x = c.getContext('2d')!;
  const at = (i: number, f: () => void) => {
    x.save();
    x.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2);
    f();
    x.restore();
  };
  x.fillStyle = '#fff';
  x.strokeStyle = '#fff';
  at(Shape.Dot, () => { x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fill(); });
  at(Shape.Star, () => {
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 12 : 28;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.fill();
  });
  at(Shape.Feather, () => {
    x.rotate(0.5);
    x.beginPath(); x.ellipse(0, -3, 9, 23, 0, 0, 7); x.fill();
    x.fillRect(-1.5, 12, 3, 17);
    x.globalCompositeOperation = 'destination-out';
    x.fillRect(-0.8, -18, 1.6, 34);
  });
  at(Shape.Heart, () => {
    x.beginPath(); x.moveTo(0, 22);
    x.bezierCurveTo(-34, -2, -20, -28, 0, -10); x.bezierCurveTo(20, -28, 34, -2, 0, 22); x.fill();
  });
  at(Shape.Bubble, () => {
    x.globalAlpha = 0.25; x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fill();
    x.globalAlpha = 1; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 24, 0, 7); x.stroke();
    x.beginPath(); x.arc(-9, -9, 5, 0, 7); x.fill();
  });
  const soft = (r: number) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(-32, -32, 64, 64);
  };
  at(Shape.Spark, () => soft(30));
  at(Shape.Smoke, () => { x.globalAlpha = 0.6; soft(31); });
  at(Shape.Ring, () => { x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 26, 0, 7); x.stroke(); });
  const cut = (f: () => void) => { x.globalCompositeOperation = 'destination-out'; f(); x.globalCompositeOperation = 'source-over'; };
  at(Shape.Leaf, () => {
    x.beginPath(); x.moveTo(0, -27); x.quadraticCurveTo(22, -8, 0, 22); x.quadraticCurveTo(-22, -8, 0, -27); x.fill();
    x.fillRect(-1.5, 18, 3, 11);
    cut(() => x.fillRect(-1, -16, 2, 32));
  });
  at(Shape.Petal, () => {
    x.beginPath(); x.moveTo(0, 25); x.bezierCurveTo(-30, 4, -18, -28, -4, -22); x.lineTo(0, -15); x.lineTo(4, -22); x.bezierCurveTo(18, -28, 30, 4, 0, 25); x.fill();
  });
  at(Shape.Flake, () => {
    x.lineWidth = 5; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      x.rotate(Math.PI / 3);
      x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.moveTo(-8, -23); x.lineTo(0, -15); x.lineTo(8, -23); x.stroke();
    }
  });
  at(Shape.Note, () => {
    x.beginPath(); x.ellipse(-7, 17, 11, 8, -0.4, 0, 7); x.fill();
    x.fillRect(0, -26, 4.5, 42);
    x.beginPath(); x.moveTo(2, -27); x.quadraticCurveTo(20, -18, 17, 2); x.quadraticCurveTo(13, -9, 2, -11); x.fill();
  });
  at(Shape.Square, () => x.fillRect(-26, -26, 52, 52));
  at(Shape.Bolt, () => {
    x.beginPath();
    for (const [a, b] of [[6, -29], [-14, 4], [-2, 4], [-8, 29], [14, -6], [2, -6]] as const) x.lineTo(a, b);
    x.closePath(); x.fill();
  });
  at(Shape.Moon, () => {
    x.beginPath(); x.arc(0, 0, 25, 0, 7); x.fill();
    cut(() => { x.beginPath(); x.arc(12, -7, 21, 0, 7); x.fill(); });
  });
  at(Shape.Coin, () => {
    x.globalAlpha = 0.72; x.beginPath(); x.arc(0, 0, 25, 0, 7); x.fill();
    x.globalAlpha = 1; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 24, 0, 7); x.stroke();
    x.fillRect(-3.5, -13, 7, 26);
  });
  at(Shape.Drop, () => { x.beginPath(); x.moveTo(0, -27); x.bezierCurveTo(6, -12, 18, -2, 18, 9); x.arc(0, 9, 18, 0, Math.PI); x.bezierCurveTo(-18, -2, -6, -12, 0, -27); x.fill(); });
  at(Shape.Block, () => {
    x.globalAlpha = 0.7; x.fillRect(-20, -20, 40, 40);
    x.globalAlpha = 1; x.fillRect(-20, -20, 40, 11); x.fillRect(-20, -20, 9, 40);
  });
  at(Shape.Spirit, () => {
    x.globalAlpha = 0.85;
    x.beginPath(); x.moveTo(-18, 25); x.lineTo(-18, -5); x.arc(0, -5, 18, Math.PI, 0); x.lineTo(18, 25);
    x.quadraticCurveTo(12, 12, 6, 23); x.quadraticCurveTo(0, 12, -6, 23); x.quadraticCurveTo(-12, 12, -18, 25); x.fill();
    cut(() => { x.globalAlpha = 1; for (const e of [-7, 7]) { x.beginPath(); x.ellipse(e, -5, 3.5, 5, 0, 0, 7); x.fill(); } });
  });
  at(Shape.Glint, () => {
    x.beginPath(); x.moveTo(0, -30);
    x.quadraticCurveTo(3, -3, 30, 0); x.quadraticCurveTo(3, 3, 0, 30); x.quadraticCurveTo(-3, 3, -30, 0); x.quadraticCurveTo(-3, -3, 0, -30); x.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  return t;
}

export interface Burst {
  x: number; y: number; z?: number;
  n?: number;
  color: string | string[];
  shape?: Shape;
  /** Speed of the spread. */
  power?: number;
  vx?: number; vy?: number;
  gravity?: number;
  drag?: number;
  life?: number;
  size?: number;
  grow?: number;
  add?: number;
  spread?: number;
  /** Moves with the scenery instead of the camera. */
  world?: boolean;
}

const MAX = 1800;

/** One draw call for every particle in the game. */
export class Particles {
  readonly points: THREE.Points;
  private readonly p = new Float32Array(MAX * 3);
  private readonly c = new Float32Array(MAX * 4);
  private readonly d = new Float32Array(MAX * 4);
  private readonly v = new Float32Array(MAX * 3);
  private readonly s = new Float32Array(MAX * 7);
  private next = 0;
  private readonly mat: THREE.ShaderMaterial;
  private readonly tmp = new THREE.Color();
  density = 1;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aData', new THREE.BufferAttribute(this.d, 4).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      uniforms: { uMap: { value: atlas() }, uScale: { value: 600 }, uGlow: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec4 aColor, aData; varying vec4 vC; varying vec4 vD; uniform float uScale;
        void main(){ vC = aColor; vD = aData; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aData.x > 0.0 ? aData.x * uScale / -mv.z : 0.0; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform float uGlow; varying vec4 vC; varying vec4 vD;
        void main(){ vec2 q = gl_PointCoord - 0.5; float s = sin(vD.z), c = cos(vD.z); q = mat2(c, -s, s, c) * q; if (max(abs(q.x), abs(q.y)) > 0.5) discard;
          vec2 cell = vec2(mod(vD.y, 4.0), floor(vD.y / 4.0)); float a = texture2D(uMap, (cell + q + 0.5) / vec2(4.0, ${ROWS}.0)).a * vC.a; if (a < 0.01) discard;
          // Convert the colour first and fade it after; the other way round, overlapping particles burn out.
          gl_FragColor = vec4(vC.rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vD.w * uGlow));
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  /** Without the HDR pass, light added to a bright sky clips to white, so add less of it. */
  setGlow(k: number) { this.mat.uniforms.uGlow!.value = k; }
  resize(pixels: number, tan: number) { this.mat.uniforms.uScale!.value = pixels / (2 * tan); }

  emit(b: Burst) {
    const n = Math.ceil((b.n ?? 1) * this.density);
    const colors = Array.isArray(b.color) ? b.color : [b.color];
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const pow = (b.power ?? 0) * (0.35 + Math.random() * 0.65);
      const spread = b.spread ?? 0;
      this.p.set([b.x + (Math.random() - 0.5) * spread, b.y + (Math.random() - 0.5) * spread, (b.z ?? 0.4) + (Math.random() - 0.5) * spread], i * 3);
      this.v.set([(b.vx ?? 0) + Math.cos(a) * pow, (b.vy ?? 0) + Math.sin(a) * pow, u * pow * 0.5], i * 3);
      this.tmp.set(colors[Math.floor(Math.random() * colors.length)]!);
      this.c.set([this.tmp.r, this.tmp.g, this.tmp.b, 1], i * 4);
      const life = (b.life ?? 0.7) * (0.6 + Math.random() * 0.4);
      const size = (b.size ?? 0.2) * (0.6 + Math.random() * 0.8);
      const shape = b.shape ?? Shape.Dot;
      const turns = TUMBLES.has(shape);
      this.d.set([size, shape, turns ? a : 0, b.add ?? 0], i * 4);
      this.s.set([life, life, size, b.grow ?? 0, b.gravity ?? 0, b.drag ?? 1.5, (turns ? (Math.random() - 0.5) * 8 : 0) + (b.world === false ? 1000 : 0)], i * 7);
    }
  }

  /** `scroll` is how far the world moved this frame. */
  update(dt: number, scroll: number) {
    const { p, c, d, v, s } = this;
    for (let i = 0; i < MAX; i++) {
      const o = i * 7;
      if (s[o]! <= 0) continue;
      s[o]! -= dt;
      const t = s[o]! / s[o + 1]!;
      if (t <= 0) {
        d[i * 4] = 0;
        continue;
      }
      const k = Math.exp(-s[o + 5]! * dt);
      const fixed = s[o + 6]! > 500;
      v[i * 3]! *= k;
      v[i * 3 + 1] = v[i * 3 + 1]! * k - s[o + 4]! * dt;
      v[i * 3 + 2]! *= k;
      p[i * 3]! += v[i * 3]! * dt - (fixed ? 0 : scroll);
      p[i * 3 + 1]! += v[i * 3 + 1]! * dt;
      p[i * 3 + 2]! += v[i * 3 + 2]! * dt;
      if (p[i * 3 + 1]! < 0.03 && s[o + 4]! > 0) {
        p[i * 3 + 1] = 0.03;
        v[i * 3 + 1]! *= -0.35;
      }
      d[i * 4] = s[o + 2]! * (1 + s[o + 3]! * (1 - t)) * Math.min(1, t * 3);
      d[i * 4 + 2]! += (s[o + 6]! % 1000) * dt;
      c[i * 4 + 3] = Math.min(1, t * 2.2);
    }
    for (const k of ['position', 'aColor', 'aData']) this.points.geometry.attributes[k]!.needsUpdate = true;
  }
  clear() {
    this.s.fill(0);
    for (let i = 0; i < MAX; i++) this.d[i * 4] = 0;
  }
}

/** Solid chunks for smashed pipes. */
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: { on: boolean; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; life: number }[] = [];
  private next = 0;
  private readonly d = new THREE.Object3D();
  private readonly tmp = new THREE.Color();
  constructor(geo: THREE.BufferGeometry, private readonly max = 150) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.d.scale.setScalar(0);
    this.d.updateMatrix();
    for (let i = 0; i < max; i++) {
      this.items.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: new THREE.Vector3(), life: 0 });
      this.mesh.setMatrixAt(i, this.d.matrix);
      this.mesh.setColorAt(i, this.tmp.set('#fff'));
    }
  }
  burst(x: number, y: number, colors: string[], n: number, push: number, size = 0.5) {
    const R = () => Math.random() - 0.5;
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      const it = this.items[i]!;
      it.on = true;
      it.life = 1.6 + Math.random() * 0.6;
      it.p.set(x + R() * 1.2, y + R() * 1.1, R() * 1.2);
      it.v.set(push * (0.5 + Math.random() * 0.9), 3 + Math.random() * 7 + R() * 5, 1 + Math.random() * 6);
      it.r.set(R() * 6, R() * 6, R() * 6);
      it.w.set(R() * 16, R() * 16, R() * 16);
      it.s.set(size * (0.4 + Math.random()), size * (0.4 + Math.random()), size * (0.3 + Math.random() * 0.6));
      this.mesh.setColorAt(i, this.tmp.set(colors[Math.floor(Math.random() * colors.length)]!));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt: number, scroll: number) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i]!;
      if (!it.on) continue;
      any = true;
      it.life -= dt;
      it.v.y -= 22 * dt;
      it.p.addScaledVector(it.v, dt);
      it.p.x -= scroll;
      if (it.p.y < 0.15 && it.p.z < 3.6) {
        it.p.y = 0.15;
        it.v.y *= -0.42;
        it.v.x *= 0.8;
        it.w.multiplyScalar(0.7);
      }
      it.r.x += it.w.x * dt;
      it.r.y += it.w.y * dt;
      it.r.z += it.w.z * dt;
      if (it.life <= 0) it.on = false;
      this.d.position.copy(it.p);
      this.d.rotation.copy(it.r);
      this.d.scale.copy(it.s).multiplyScalar(it.on ? Math.min(1, it.life * 3) : 0);
      this.d.updateMatrix();
      this.mesh.setMatrixAt(i, this.d.matrix);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const it of this.items) it.life = Math.min(it.life, 0.01); }
}
