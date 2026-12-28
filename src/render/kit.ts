import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND_Y } from '../core/config';

/** One world unit is 40 simulation pixels. The ground surface is y = 0. */
export const U = 1 / 40;
export const toY = (y: number) => (GROUND_Y - y) * U;

export type V3 = [number, number, number];
export interface Place { p?: V3; r?: V3; s?: V3 | number }

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const v = new THREE.Vector3();
const w = new THREE.Vector3();

/**
 * Prepares a geometry for merging: moves it, then bakes a colour into its vertices.
 * A second colour makes a bottom-to-top gradient, which stands in for ambient occlusion.
 */
export function part(geo: THREE.BufferGeometry, color: string, at: Place = {}, top?: string): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const s = typeof at.s === 'number' ? ([at.s, at.s, at.s] as V3) : at.s ?? [1, 1, 1];
  const r = at.r ?? [0, 0, 0];
  const p = at.p ?? [0, 0, 0];
  m4.compose(v.set(...p), q.setFromEuler(e.set(...r)), w.set(...s));
  g.applyMatrix4(m4);
  const n = g.attributes.position!.count;
  const col = new Float32Array(n * 3);
  const a = new THREE.Color(color);
  const b = new THREE.Color(top ?? color);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const pos = g.attributes.position!;
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.lerpColors(a, b, (pos.getY(i) - min.y) / Math.max(1e-6, max.y - min.y));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
/** Facets instead of smooth shading. */
export function faceted(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
}

export const ball = (r = 1, d = 20) => new THREE.SphereGeometry(r, d, Math.ceil(d * 0.7));
export const box = (x = 1, y = 1, z = 1) => new THREE.BoxGeometry(x, y, z);
export const tube = (top: number, bottom: number, h: number, seg = 20, open = false) => new THREE.CylinderGeometry(top, bottom, h, seg, 1, open);
export const cone = (r: number, h: number, seg = 16) => new THREE.ConeGeometry(r, h, seg);
export const ring = (r: number, t: number, seg = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, seg, arc);
export const rock = (r = 1, detail = 0) => faceted(new THREE.IcosahedronGeometry(r, detail));

/** A box with soft edges. */
export function softBox(x: number, y: number, z: number, r = 0.1, seg = 3): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x, y, z, seg * 2, seg * 2, seg * 2);
  const pos = g.attributes.position!;
  const nor = g.attributes.normal!;
  const h = new THREE.Vector3(x / 2 - r, y / 2 - r, z / 2 - r);
  const p = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    c.set(THREE.MathUtils.clamp(p.x, -h.x, h.x), THREE.MathUtils.clamp(p.y, -h.y, h.y), THREE.MathUtils.clamp(p.z, -h.z, h.z));
    p.sub(c);
    if (p.lengthSq() > 1e-9) p.normalize();
    nor.setXYZ(i, p.x, p.y, p.z);
    p.multiplyScalar(r).add(c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return g;
}

export function extrude(points: [number, number][], depth: number, bevel = 0.05): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export const lit = (o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, ...o });
/** Unlit and brighter than white, so bloom picks it up. */
export const glow = (strength = 1.6) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(strength, strength, strength), fog: false });

/** A repeatable random source for scenery, so layouts stay the same between visits. */
export function seeded(n: number) {
  let s = n >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
