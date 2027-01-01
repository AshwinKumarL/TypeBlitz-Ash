// Deterministic Neon Drift route: depends only on (manifest, section metadata, seed).
// No rendering here, so the same seed and distance give the same place on every device.
import * as THREE from 'three';
import { FrostbornTrack } from '../frostbornAlpine.js'; // generic centreline sampler

const UP = new THREE.Vector3(0, 1, 0);
const HEADING_LIMIT = THREE.MathUtils.degToRad(30);
export const ELEVATION_RANGE = [-14, 26];

export function hashSeed(...parts) {
  let h = 2166136261;
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class NeonRoute {
  constructor(manifest, metas, seed) {
    this.manifest = manifest;
    this.seed = seed;
    this.defs = new Map(metas.map((meta) => [meta.id, { meta, track: new FrostbornTrack(meta) }]));
    this.districts = manifest.districts;
    this.path = [];
    this.head = { index: 0, distance: 0, yaw: 0, position: new THREE.Vector3() };
    this.cycle = 0;
    this.queue = [];
    this.lastDistrict = null;
  }

  _order(cycle) {
    const order = this.districts.map((d) => d.id);
    if (cycle === 0) return order; // the opening story order
    const random = seeded(hashSeed(this.seed, 'cycle', cycle));
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order[0] === this.lastDistrict) [order[0], order[1]] = [order[1], order[0]];
    return order;
  }

  /** Recovery stretches before a district: at least one, more if height must be won back. */
  _links(bottom, top) { // lowest and highest point of the coming district
    const { yaw, position, index } = this.head;
    const random = seeded(hashSeed(this.seed, 'link', index));
    const [low, high] = ELEVATION_RANGE;
    const info = (id) => this.manifest.sections.find((x) => x.id === id);
    const links = [];
    let height = position.y;
    while (height + top > high || height + bottom < low) {
      const id = height + top > high ? 'link_down' : 'link_up';
      links.push(id);
      height += info(id).rise;
    }
    if (!links.length) {
      const options = this.manifest.links.filter((id) => {
        const end = height + info(id).rise;
        return Math.abs(yaw + info(id).turn) <= HEADING_LIMIT + 1e-3 && end + top <= high && end + bottom >= low;
      });
      links.push(index === 0 ? 'link_straight' : options[Math.floor(random() * options.length)]);
    }
    return links;
  }

  _refill() {
    this._slot ??= 0;
    if (this._slot === 0) this.order = this._order(this.cycle); // fixed for the whole cycle
    const id = this.order[this._slot];
    const district = this.districts.find((d) => d.id === id);
    let height = 0, bottom = 0, top = 0;
    for (const s of district.sections) {
      height += this.defs.get(s).meta.exit.elevation;
      bottom = Math.min(bottom, height);
      top = Math.max(top, height);
    }
    const random = seeded(hashSeed(this.seed, 'visit', this.cycle, id));
    const mirrored = this.cycle > 0 && random() < 0.5;
    const visit = { cycle: this.cycle, weather: 0.6 + random() * 0.8, traffic: random() };
    if (this.cycle === 0) { visit.weather = 1; visit.traffic = 0.5; }
    this.queue.push(...this._links(bottom, top).map((link) => ({ id: link, mirrored: false, district: id, visit })),
      ...district.sections.map((s) => ({ id: s, mirrored, district: id, visit })));
    this.lastDistrict = id;
    this._slot += 1;
    if (this._slot === this.districts.length) { this._slot = 0; this.cycle += 1; }
  }

  _planNext() {
    if (!this.queue.length) this._refill();
    const item = this.queue.shift();
    const def = this.defs.get(item.id);
    const head = this.head;
    const rotation = new THREE.Quaternion().setFromAxisAngle(UP, head.yaw);
    const entry = {
      ...item, def, index: head.index, yaw: head.yaw, rotation,
      position: head.position.clone(), start: head.distance, end: head.distance + def.meta.length,
    };
    this.path.push(entry);
    head.index += 1;
    head.distance = entry.end;
    const exit = new THREE.Vector3(...def.meta.exit.position);
    if (item.mirrored) exit.x = -exit.x;
    head.position.add(exit.applyQuaternion(rotation));
    head.yaw += item.mirrored ? -def.meta.exit.heading : def.meta.exit.heading;
    if (Math.abs(head.yaw) < 1e-4) head.yaw = 0; // stop rounding error accumulating
    return entry;
  }

  planTo(distance) { while (this.head.distance <= distance) this._planNext(); }

  /** Forget sections wholly behind `distance`; planning state is unaffected. */
  prune(distance) {
    while (this.path.length > 1 && this.path[0].end < distance) this.path.shift();
  }

  entryAt(distance) {
    this.planTo(distance);
    let lo = 0;
    let hi = this.path.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.path[mid].end < distance) lo = mid + 1;
      else hi = mid;
    }
    return this.path[lo];
  }

  /**
   * Road frame at a distance: centre point, tangent T, left X (includes bank), up U.
   * `lateral` moves the returned point towards the driver's left.
   */
  frame(distance, lateral = 0, out = {}) {
    const e = this.entryAt(distance);
    const local = Math.min(Math.max(distance - e.start, 0), e.def.meta.length);
    out.entry = e;
    out.local = local;
    out.position = e.def.track.getPositionAtDistance(local, out.position);
    out.tangent = e.def.track.getTangentAtDistance(local, out.tangent);
    out.right = e.def.track.getRightAtDistance(local, out.right);
    if (e.mirrored) {
      out.position.x = -out.position.x;
      out.tangent.x = -out.tangent.x;
      out.right.y = -out.right.y;
      out.right.z = -out.right.z;
    }
    out.position.applyQuaternion(e.rotation).add(e.position);
    out.tangent.applyQuaternion(e.rotation);
    out.right.applyQuaternion(e.rotation);
    out.left = (out.left ?? new THREE.Vector3()).copy(out.right).negate();
    out.up = (out.up ?? new THREE.Vector3()).crossVectors(out.right, out.tangent).normalize();
    out.position.addScaledVector(out.left, lateral);
    return out;
  }

  /** Jump state at a distance, or null. */
  jumpAt(distance) {
    const e = this.entryAt(distance);
    const jump = e.def.meta.jump;
    if (!jump) return null;
    const d = distance - e.start;
    if (d >= jump.start && d <= jump.end) {
      const t = (d - jump.start) / (jump.end - jump.start);
      return { airborne: true, t, lift: jump.height * 4 * t * (1 - t), pitch: -0.09 * (1 - 2 * t) };
    }
    const k = (d - jump.end) / 9;
    if (k > 0 && k < 1) {
      const squash = Math.sin(Math.PI * k) * (1 - k);
      return { airborne: false, t: 1, lift: -0.2 * squash, pitch: 0.05 * squash };
    }
    return null;
  }
}
