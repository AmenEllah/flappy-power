import * as THREE from 'three';
import { glow, lit, seeded } from './kit';
import { type Mood, type Prop, WORLDS } from './worlds';

const C = (hex: string) => new THREE.Color(hex);

// ------------------------------------------------------------------ sky

export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly u = {
    uTop: { value: C('#000') }, uMid: { value: C('#000') }, uLow: { value: C('#000') }, uSun: { value: C('#fff') },
    uSunDir: { value: new THREE.Vector3(0, 0.2, -1) }, uSunSize: { value: 0.05 }, uStars: { value: 0 }, uAurora: { value: 0 },
    uTime: { value: 0 }, uSpan: { value: 0.35 },
  };
  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = q.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop,uMid,uLow,uSun,uSunDir; uniform float uSunSize,uStars,uAurora,uTime,uSpan; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
        void main(){
          vec3 d = normalize(vDir); vec2 p = d.xy / max(0.2, -d.z);
          float t = clamp(p.y / uSpan, 0.0, 1.4);
          vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.42, t)); c = mix(c, uTop, smoothstep(0.35, 1.15, t));
          vec2 q = p - uSunDir.xy; float r = length(q);
          if (uSunSize > 0.001) {
            c += uSun * (0.34 * exp(-r * 7.0) + 0.2 * exp(-r * 22.0));
            c = mix(c, uSun * 1.25, smoothstep(uSunSize, uSunSize - 0.004, r));
          }
          if (uStars > 0.01) {
            for (int k = 0; k < 2; k++) {
              float s = k == 0 ? 46.0 : 92.0; vec2 g = p * s; vec2 id = floor(g); float a = h(id + float(k) * 17.0);
              vec2 o = vec2(h(id + 3.1), h(id + 7.7)) * 0.7 + 0.15; float m = length(fract(g) - o);
              float tw = 0.65 + 0.35 * sin(uTime * (1.0 + a * 3.0) + a * 40.0);
              c += vec3(0.9, 0.93, 1.0) * uStars * step(0.86, a) * smoothstep(0.12 * a, 0.0, m) * tw * smoothstep(0.05, 0.5, t) * 1.6;
            }
          }
          if (uAurora > 0.01) {
            float w = n(vec2(p.x * 7.0 + uTime * 0.05, uTime * 0.07)) * 0.5 + n(vec2(p.x * 19.0 - uTime * 0.08, 4.0)) * 0.2;
            float y = t - 0.42 - w * 0.35; float band = smoothstep(0.0, 0.05, y) * exp(-max(y, 0.0) * 6.0);
            float rays = 0.55 + 0.45 * n(vec2(p.x * 60.0 + uTime * 0.2, 1.0));
            c += mix(vec3(0.1, 0.95, 0.6), vec3(0.6, 0.3, 1.0), clamp(y * 3.2, 0.0, 1.0)) * band * rays * uAurora * 0.5;
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
  set(m: Blend, time: number, halfWidth: number, span: number) {
    this.u.uTop.value.copy(m.color('sky0'));
    this.u.uMid.value.copy(m.color('sky1'));
    this.u.uLow.value.copy(m.color('sky2'));
    this.u.uSun.value.copy(m.color('sun'));
    const [sx, sy] = [m.n('sunX'), m.n('sunY')];
    this.u.uSunDir.value.set(sx * Math.max(halfWidth, 0.2), sy * span, -1);
    this.u.uSunSize.value = m.n('sunSize') * 0.55;
    this.u.uStars.value = m.n('stars');
    this.u.uAurora.value = m.n('aurora');
    this.u.uTime.value = time;
    this.u.uSpan.value = span;
  }
}

// ------------------------------------------------------------------ blending two moods

const COLORS = ['sky0', 'sky1', 'sky2', 'sun', 'fog', 'light', 'ambientSky', 'ambientGround', 'cloud'] as const;
const NUMBERS = ['sunX', 'sunY', 'sunSize', 'stars', 'aurora', 'fogNear', 'fogFar', 'lightPower', 'ambientPower', 'bloom', 'clouds'] as const;
type ColorKey = (typeof COLORS)[number];
type NumKey = (typeof NUMBERS)[number];
interface Flat { c: Record<ColorKey, THREE.Color>; n: Record<NumKey, number> }

function flatten(m: Mood): Flat {
  return {
    c: { sky0: C(m.sky[0]), sky1: C(m.sky[1]), sky2: C(m.sky[2]), sun: C(m.sun), fog: C(m.fog), light: C(m.light), ambientSky: C(m.ambientSky), ambientGround: C(m.ambientGround), cloud: C(m.cloud) },
    n: { sunX: m.sunPos[0], sunY: m.sunPos[1], sunSize: m.sunSize, stars: m.stars, aurora: m.aurora, fogNear: m.fogNear, fogFar: m.fogFar, lightPower: m.lightPower, ambientPower: m.ambientPower, bloom: m.bloom, clouds: m.clouds },
  };
}
const FLAT = WORLDS.map((w) => flatten(w.mood));

export class Blend {
  from = 0;
  to = 0;
  t = 1;
  private out = flatten(WORLDS[0]!.mood);
  update() {
    const a = FLAT[this.from]!;
    const b = FLAT[this.to]!;
    const k = this.t * this.t * (3 - 2 * this.t);
    for (const key of COLORS) this.out.c[key].lerpColors(a.c[key], b.c[key], k);
    for (const key of NUMBERS) this.out.n[key] = a.n[key] + (b.n[key] - a.n[key]) * k;
  }
  color(k: ColorKey) { return this.out.c[k]; }
  n(k: NumKey) { return this.out.n[k]; }
}

// ------------------------------------------------------------------ ground: a slab of earth with its layers showing

export const FRONT_Z = 3.6;

export class Ground {
  readonly group = new THREE.Group();
  private readonly u = {
    uScroll: { value: 0 }, uEdge: { value: 0 }, uEye: { value: new THREE.Vector2() },
    uA0: { value: C('#fff') }, uB0: { value: C('#fff') }, uL0: { value: C('#fff') }, uS0: { value: C('#fff') }, uD0: { value: C('#fff') }, uHot0: { value: 0 },
    uA1: { value: C('#fff') }, uB1: { value: C('#fff') }, uL1: { value: C('#fff') }, uS1: { value: C('#fff') }, uD1: { value: C('#fff') }, uHot1: { value: 0 },
  };
  constructor() {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', /* glsl */ `#include <common>
          varying vec3 vW; uniform float uScroll,uEdge,uHot0,uHot1; uniform vec2 uEye; uniform vec3 uA0,uB0,uL0,uS0,uD0,uA1,uB1,uL1,uS1,uD1; float gHot;
          float hh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }`)
        .replace('#include <color_fragment>', /* glsl */ `
          float x = vW.x + uScroll; float px = uEye.x + (vW.x - uEye.x) * uEye.y / (uEye.y - vW.z); float e = step(uEdge + sin(vW.z * 1.7 + vW.y * 2.0) * 0.25, px);
          vec3 A = mix(uA0,uA1,e), B = mix(uB0,uB1,e), L = mix(uL0,uL1,e), S = mix(uS0,uS1,e), D = mix(uD0,uD1,e); float hot = mix(uHot0,uHot1,e);
          vec3 g; gHot = 0.0;
          if (vW.y > -0.001) {
            float k = fract((x + vW.z * 0.5) / 3.2); g = mix(A, B, smoothstep(0.49, 0.51, k) - smoothstep(0.99, 1.0, k));
            g = mix(g, L, smoothstep(${(FRONT_Z - 0.34).toFixed(2)}, ${(FRONT_Z - 0.3).toFixed(2)}, vW.z + 0.08 * sin(x * 3.0)));
          } else {
            float y = -vW.y; float sc = 0.34 + 0.2 * abs(sin(x * 1.9)); float w = 1.55 + 0.16 * sin(x * 1.1) + 0.08 * sin(x * 2.7);
            g = mix(L, S, smoothstep(sc - 0.02, sc + 0.02, y)); g *= 1.0 - 0.28 * smoothstep(sc + 0.24, sc + 0.02, y) * step(sc, y);
            float dk = smoothstep(w - 0.02, w + 0.02, y); g = mix(g, D, dk); gHot = dk * hot * (0.6 + 0.4 * sin(x * 2.0 + y * 3.0));
            vec2 c = vec2(x, y) * 1.25; vec2 id = floor(c); float r = hh(id); vec2 o = vec2(hh(id + 2.0), hh(id + 5.0)) * 0.5 + 0.25;
            float pb = smoothstep(0.02 + r * 0.16, r * 0.16, length((fract(c) - o) * vec2(1.0, 1.35))) * step(0.55, r) * step(sc + 0.2, y) * (1.0 - dk * hot);
            g = mix(g, mix(g, L, 0.35), pb); g *= 1.0 - 0.35 * smoothstep(1.5, 6.0, y);
          }
          diffuseColor.rgb *= g;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * gHot * 1.5;');
    };
    const slab = new THREE.Mesh(new THREE.BoxGeometry(260, 14, 130), mat);
    slab.position.set(0, -7, FRONT_Z - 65);
    slab.receiveShadow = true;
    this.group.add(slab);
  }
  set(blend: Blend, scroll: number, edge: number, view: Frame) {
    this.u.uEye.value.set(view.x, view.dist);
    const put = (i: 0 | 1, m: Mood) => {
      this.u[`uA${i}`].value.set(m.ground);
      this.u[`uB${i}`].value.set(m.groundB);
      this.u[`uL${i}`].value.set(m.lip);
      this.u[`uS${i}`].value.set(m.soil);
      this.u[`uD${i}`].value.set(m.soilB);
      this.u[`uHot${i}`].value = m.weather === 'embers' ? 1 : 0;
    };
    put(0, WORLDS[blend.from]!.mood);
    put(1, WORLDS[blend.to]!.mood);
    this.u.uScroll.value = scroll % 3520;
    this.u.uEdge.value = edge;
  }
}

// ------------------------------------------------------------------ props

interface Item { f: number; z: number; y: number; s: number; r: number; spin: number }
class PropField {
  readonly meshes: THREE.InstancedMesh[] = [];
  private readonly items: Item[] = [];
  private readonly d = new THREE.Object3D();
  constructor(readonly prop: Prop, seed: number) {
    const rnd = seeded(seed);
    for (let i = 0; i < prop.count; i++) {
      const u = rnd();
      this.items.push({
        f: (i + rnd() * 0.75) / prop.count,
        z: prop.z[0] + (prop.z[1] - prop.z[0]) * u,
        y: prop.y ? prop.y[0] + (prop.y[1] - prop.y[0]) * rnd() : 0,
        s: prop.scale[0] + (prop.scale[1] - prop.scale[0]) * rnd(),
        r: prop.count === 1 ? 0 : (rnd() - 0.5) * (prop.far ? 6 : 0.9),
        spin: prop.spin ? (rnd() - 0.5) * 0.8 : 0,
      });
    }
    // Far things are painted first to keep depth sorting cheap.
    const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => {
      const mesh = new THREE.InstancedMesh(g, m, prop.count);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes.push(mesh);
    };
    add(prop.geo(), lit({ roughness: 0.85 }), !prop.far);
    if (prop.glow) {
      const m = glow(prop.far ? 1.05 : 1.25);
      m.fog = true;
      add(prop.glow(), m, false);
    }
  }
  /** `grow` gives each item its size from 0 to 1 by screen position, for the wave between worlds. */
  update(scroll: number, view: Frame, time: number, density: number, grow: (x: number) => number) {
    const n = Math.max(1, Math.round(this.items.length * density));
    for (let i = 0; i < n; i++) {
      const it = this.items[i]!;
      const half = (view.dist - it.z) * view.tan * view.aspect + 7;
      const span = half * 2;
      const x = view.x + ((((it.f * span - scroll) % span) + span) % span) - half;
      // Judge the wave by where the item appears on screen, not by how far away it is.
      const k = grow(view.x + ((x - view.x) * view.dist) / (view.dist - it.z));
      this.d.position.set(x, it.y, it.z);
      this.d.rotation.set(it.spin ? time * it.spin : 0, it.r + time * it.spin, 0);
      this.d.scale.set(it.s * Math.min(1, k * 1.2), it.s * k, it.s * Math.min(1, k * 1.2));
      this.d.updateMatrix();
      for (const m of this.meshes) m.setMatrixAt(i, this.d.matrix);
    }
    for (const m of this.meshes) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

export interface Frame { x: number; dist: number; tan: number; aspect: number }

export class Scenery {
  readonly group = new THREE.Group();
  private readonly fields = new Map<number, PropField[]>();

  private world(i: number): PropField[] {
    let f = this.fields.get(i);
    if (!f) {
      f = WORLDS[i]!.props.map((p, k) => new PropField(p, 1000 * (i + 1) + k * 77 + 3));
      for (const p of f) this.group.add(...p.meshes);
      this.fields.set(i, f);
    }
    return f;
  }
  prepare(i: number) { for (const p of this.world(i)) for (const m of p.meshes) m.visible = false; }

  update(blend: Blend, scroll: number, view: Frame, time: number, edge: number, density: number) {
    const cur = this.world(blend.to);
    const moving = blend.t < 1;
    for (const [i, fields] of this.fields) {
      const show = i === blend.to || (moving && i === blend.from);
      for (const f of fields) for (const m of f.meshes) m.visible = show;
    }
    // The new world springs up as the edge sweeps across from the right.
    const rise = (x: number) => {
      const t = THREE.MathUtils.clamp((x - edge) / 7, 0, 1);
      return t <= 0 ? 0 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
    };
    for (const f of cur) f.update(scroll, view, time, density, moving && blend.from !== blend.to ? rise : one);
    if (moving && blend.from !== blend.to) for (const f of this.world(blend.from)) f.update(scroll, view, time, density, (x) => 1 - THREE.MathUtils.clamp((x - edge + 5) / 5, 0, 1));
  }
}
const one = () => 1;

// ------------------------------------------------------------------ clouds

export class Clouds {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly items: { f: number; y: number; z: number; s: number }[] = [];
  private readonly d = new THREE.Object3D();
  constructor(geo: THREE.BufferGeometry) {
    this.mat = lit({ roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.06 });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, 13);
    this.mesh.frustumCulled = false;
    const rnd = seeded(42);
    for (let i = 0; i < 13; i++) this.items.push({ f: (i + rnd() * 0.7) / 13, y: 11 + rnd() * 14, z: -24 - rnd() * 42, s: 0.8 + rnd() * 1.5 });
  }
  update(blend: Blend, scroll: number, view: Frame, time: number) {
    const amount = blend.n('clouds');
    this.mesh.visible = amount > 0.02;
    this.mat.color.copy(blend.color('cloud'));
    this.mat.emissive.copy(blend.color('cloud'));
    this.items.forEach((it, i) => {
      const half = (view.dist - it.z) * view.tan * view.aspect + 9;
      const span = half * 2;
      const x = view.x + ((((it.f * span - scroll * 0.7 - time * 0.25) % span) + span) % span) - half;
      const s = it.s * THREE.MathUtils.clamp(amount * 13 - i, 0, 1);
      this.d.position.set(x, it.y, it.z);
      this.d.scale.set(s * 1.25, s, s);
      this.d.updateMatrix();
      this.mesh.setMatrixAt(i, this.d.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
