import { RACE_DISTANCE_M } from '../../shared/raceDrive.js';
import * as T from 'three';
import { buildKit } from './kit.js';
import { buildSection } from './scenery.js';
import { buildings, decorate } from './landmarks.js';
import { valley } from './valley.js';
import { paving } from './paving.js';
import { orderFor, pathFor, sample } from './route.js';

export class CastleWorld {
  constructor(seed, mode) {
    this.root = new T.Group();
    this.root.name = 'Castle Run';
    this.kit = buildKit(buildings);
    this.decorate = decorate;
    this.texture = paving();
    const make = (opts) => new T.MeshLambertMaterial({ side: T.DoubleSide, ...opts });
    this.materials = {
      kit: make({ vertexColors: true }),
      paving: make({ map: this.texture }),
      trim: make({ color: '#cfb6aa' }),
      stone: make({ color: '#b59ba0' }),
      channel: make({ color: '#4c999b' }),
      water: make({ color: '#58bbb5' }),
    };
    this.materials.water.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 waterCoord;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nwaterCoord=position;'
        );
      shader.fragmentShader =
        'varying vec3 waterCoord;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
   vec2 p=waterCoord.xz;float w=sin(p.y*2.7+sin(p.x*.44)+sin(p.y*.68+p.x*.37));
   float ripple=smoothstep(.89,1.,w)*smoothstep(.3,.82,sin(p.x*1.5+p.y*.66));
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.84,.98,1.12),vec3(.62,.92,.89),ripple*.69+.05*sin(p.y*1.2+p.x*.43));`
        );
    };
    this.valley = valley(this.materials);
    this.root.add(this.valley);
    this.seed = seed;
    this.mode = mode;
    this.orders = new Map();
    this.groups = new Map();
    this.entries = this.plan(0);
    const last = this.entries.at(-1);
    this.length = last.start + last.path.length;
    this.offset = last.origin.clone().add(last.path.samples.at(-1).p);
  }
  plan(cycle) {
    const mode = this.mode,
      entries = [];
    let d = 0,
      origin = new T.Vector3();
    const order = orderFor(cycle ? this.seed + '-' + cycle : this.seed, mode);
    for (const id of order) {
      let path = pathFor(id);
      if (id === 'link' && mode === 'race') {
        const distance = 40 + RACE_DISTANCE_M - pathFor('return').length * 0.65 - d;
        path = {
          length: distance,
          samples: path.samples.map((f) => ({
            ...f,
            d: f.t * distance,
            p: new T.Vector3(0, 0, f.t * distance),
          })),
        };
      }
      entries.push({ id, path, start: d, origin: origin.clone() });
      d += path.length;
      origin.add(path.samples.at(-1).p);
    }
    return entries;
  }
  cycleEntries(cycle) {
    if (!cycle || this.mode === 'race') return this.entries;
    if (!this.orders.has(cycle)) {
      this.orders.set(cycle, this.plan(cycle));
      if (this.orders.size > 3) this.orders.delete(this.orders.keys().next().value);
    }
    return this.orders.get(cycle);
  }
  entry(i) {
    const n = this.entries.length,
      cycle = Math.floor(i / n),
      e = this.cycleEntries(cycle)[i - cycle * n];
    return {
      ...e,
      index: i,
      start: e.start + cycle * this.length,
      origin: e.origin.clone().addScaledVector(this.offset, cycle),
    };
  }
  locate(d) {
    const cycle = Math.floor(d / this.length),
      local = d - cycle * this.length;
    const entries = this.cycleEntries(cycle);
    let i = entries.length - 1;
    while (i > 0 && entries[i].start > local) i--;
    return this.entry(cycle * this.entries.length + i);
  }
  frame(d, x = 0) {
    const e = this.locate(d),
      f = sample(e.path, d - e.start);
    f.p.add(e.origin).add(new T.Vector3(x, 0, 0).applyQuaternion(f.q));
    return { ...f, e };
  }
  stream(d) {
    const first = this.locate(Math.max(0, d - 90)).index,
      last = this.locate(d + 225).index;
    const next = this.locate(d + 305).index;
    this.prefetch = next;
    for (const [i, g] of this.groups)
      if (i < first || i > next) {
        this.release(g);
        this.groups.delete(i);
      }
    for (let i = first; i <= last; i++) this.mount(i).visible = true;
    if (next > last && !this.groups.has(next) && !this.idleJob && globalThis.requestIdleCallback) {
      this.idleJob = requestIdleCallback(
        () => {
          this.idleJob = null;
          if (this.prefetch === next && !this.groups.has(next)) this.mount(next).visible = false;
        },
        { timeout: 450 }
      );
    }
  }
  mount(i) {
    if (this.groups.has(i)) return this.groups.get(i);
    const e = this.entry(i),
      g = buildSection(e.id, this.kit, this.materials, i, this.decorate, e.path);
    g.position.copy(e.origin);
    this.root.add(g);
    this.groups.set(i, g);
    return g;
  }
  animate(dt = 0, lights) {
    this.time = (this.time ?? 0) + dt;
    for (const g of this.groups.values()) {
      const wheel = g.getObjectByName('wheel');
      if (wheel) {
        const m = new T.Matrix4();
        wheel.userData.axle ??= (wheel.getMatrixAt(0, m), m.clone());
        wheel.setMatrixAt(
          0,
          m.copy(wheel.userData.axle).multiply(new T.Matrix4().makeRotationZ(this.time * 0.48))
        );
        wheel.instanceMatrix.needsUpdate = true;
      }
      const lamps = g.name === 'Moat Gate' && g.getObjectByName('lantern');
      if (lamps && lights && lamps.userData.light !== lights) {
        lamps.userData.light = lights;
        for (let i = 0; i < lamps.count; i++)
          lamps.setColorAt(i, new T.Color(lights === 'red' ? '#ff715d' : '#bbffb4'));
        lamps.instanceColor.needsUpdate = true;
      }
    }
  }
  release(g) {
    g.removeFromParent();
    g.traverse((n) => {
      if (n.isInstancedMesh) n.dispose();
      if (n.userData.sectionGeometry) n.geometry.dispose();
    });
  }
  dispose() {
    if (this.idleJob) cancelIdleCallback(this.idleJob);
    this.valley.children[0].material.dispose();
    this.valley.children.forEach((n) => n.geometry.dispose());
    for (const g of this.groups.values()) this.release(g);
    this.groups.clear();
    this.root.removeFromParent();
    for (const g of Object.values(this.kit)) g.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
    this.texture.dispose();
  }
}
