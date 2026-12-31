import { AMBULANCE } from '@pole/content';
import { DOORS, HEAR_SIREN, SIREN } from '@pole/shared';

/** Moved by the network code, drawn from here. */
export interface Van { van: true; x: number; z: number; y: number; ry: number; sp: number; jh: number; act: number; g: any; lights: any[]; doors: any[]; open: number; sound: { osc: OscillatorNode; gain: GainNode } | null }
/** The drawing tools of the game. any: Three.js r128 has no types. */
interface Tools { T: any; scene: any; part: any; merge: any; box: any; cyl: any; tex: any; height(x: number, z: number): number; ear(): { x: number; z: number }; audio(): AudioContext | null; far: number }

/** The van is drawn 1.35 times its real size, like the people and cars around it. */
const SIZE = 1.35, HI = 580, LO = 435, TONE = 0.55, LOUD = 0.0225;

export function createVans(k: Tools) {
  const { T } = k, vans: Van[] = [];
  let model: { body: any; side: any; front: any; door: any; lamp: any; paint: any; sideM: any; frontM: any } | null = null;

  function build() {
    const s = new T.Shape();
    [[-2.9, 0.42], [-2.9, 2.5], [-2.8, 2.62], [1.2, 2.62], [1.65, 2.48], [2.25, 1.5], [2.8, 1.25], [2.92, 0.95], [2.92, 0.42]].forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    const shell = new T.ExtrudeGeometry(s, { depth: 1.76, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 2, steps: 1 });
    shell.translate(0, 0, -0.88);
    shell.rotateY(-Math.PI / 2);
    const { part, box, cyl } = k, glass = '#182430', dark = '#22262c', red = AMBULANCE.stripe;
    const L = [part(shell, '#f4f5f3'), part(box(1.66, 1.02, 0.05), glass, 0, 2.03, 2.06, 1, 1, 1, -0.55), part(box(1.3, 0.26, 0.06), dark, 0, 0.86, 2.98), part(box(1.9, 0.22, 0.14), dark, 0, 0.48, 2.95), part(box(1.9, 0.2, 0.14), dark, 0, 0.48, -2.96), part(box(1.5, 0.12, 0.34), '#dfe3e6', 0, 2.74, 1.05)];
    for (const e of [-1, 1]) {
      L.push(part(box(0.04, 0.62, 0.95), glass, e * 0.985, 1.85, 1.32), part(box(0.3, 0.22, 0.08), '#fff3cf', e * 0.72, 1.0, 2.95), part(box(0.14, 0.42, 0.06), '#a81620', e * 0.88, 1.25, -2.97), part(box(0.2, 0.3, 0.1), dark, e * 1.14, 1.72, 1.86), part(box(0.03, 0.2, 5.5), red, e * 0.99, 0.82, 0));
      for (const z of [-1.75, 1.95]) L.push(part(cyl(0.38, 0.38, 0.26, 16), '#15161a', e * 0.88, 0.38, z, 1, 1, 1, 0, Math.PI / 2), part(cyl(0.2, 0.2, 0.28, 10), '#aeb3b8', e * 0.89, 0.38, z, 1, 1, 1, 0, Math.PI / 2));
    }
    const side = k.tex(512, 192, (g: CanvasRenderingContext2D) => {
      g.fillStyle = '#f4f5f3'; g.fillRect(0, 0, 512, 192);
      g.fillStyle = red; g.fillRect(0, 150, 512, 42);
      g.fillStyle = '#f7c531'; for (let x = -20; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 192); g.lineTo(x + 28, 150); g.lineTo(x + 56, 150); g.lineTo(x + 28, 192); g.fill(); }
      g.fillStyle = '#b81f1a'; g.font = '900 92px "Segoe UI",Tahoma,"Noto Sans Arabic",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(AMBULANCE.side, 256, 74, 480);
    }, 1);
    const front = k.tex(256, 48, (g: CanvasRenderingContext2D) => { g.fillStyle = '#f4f5f3'; g.fillRect(0, 0, 256, 48); g.fillStyle = red; g.font = '900 40px Nunito,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(AMBULANCE.front, 128, 26, 246); }, 1);
    return { body: k.merge(L), side: new T.PlaneGeometry(3.5, 1.31), front: new T.PlaneGeometry(1.2, 0.2), door: k.merge([part(box(0.9, 1.95, 0.06), '#eceeec', 0.45, 0, 0), part(box(0.6, 0.55, 0.08), glass, 0.45, 0.5, 0), part(box(0.9, 0.2, 0.08), red, 0.45, -0.72, 0)]), lamp: new T.BoxGeometry(0.52, 0.2, 0.32), paint: new T.MeshLambertMaterial({ vertexColors: true }), sideM: new T.MeshLambertMaterial({ map: side }), frontM: new T.MeshLambertMaterial({ map: front }) };
  }

  function quiet(v: Van) {
    if (!v.sound) return;
    const { osc, gain } = v.sound;
    v.sound = null;
    gain.gain.setTargetAtTime(0, gain.context.currentTime, 0.08);
    osc.stop(gain.context.currentTime + 0.5);
  }

  /** Two notes, one after the other. Made here, not recorded. */
  function wail(v: Van, near: number) {
    const a = k.audio();
    if (!a) return;
    if (!v.sound) {
      const osc = a.createOscillator(), soft = a.createBiquadFilter(), gain = a.createGain();
      osc.type = 'sawtooth'; soft.type = 'lowpass'; soft.frequency.value = 1500; gain.gain.value = 0;
      osc.connect(soft).connect(gain).connect(a.destination);
      osc.start();
      v.sound = { osc, gain };
    }
    v.sound.osc.frequency.setTargetAtTime(Math.floor(a.currentTime / TONE) % 2 ? HI : LO, a.currentTime, 0.01);
    v.sound.gain.gain.setTargetAtTime(LOUD * near * near, a.currentTime, 0.1);
  }

  return {
    vans,
    add(): Van {
      model ??= build();
      const m = model, g = new T.Group(), body = new T.Mesh(m.body, m.paint), lights: any[] = [], doors: any[] = [];
      body.castShadow = true;
      g.add(body);
      for (const e of [-1, 1]) {
        const s = new T.Mesh(m.side, m.sideM); s.position.set(e * 0.995, 1.72, -1.05); s.rotation.y = e * Math.PI / 2; g.add(s);
        const l = new T.Mesh(m.lamp, new T.MeshBasicMaterial({ color: 0x2f7bff })); l.position.set(e * 0.45, 2.88, 1.05); g.add(l); lights.push(l);
        const d = new T.Mesh(m.door, m.paint); d.position.set(e * 0.92, 1.52, -2.99); d.scale.x = -e; g.add(d); doors.push(d);
      }
      const f = new T.Mesh(m.front, m.frontM); f.position.set(0, 1.27, 2.72); f.rotation.x = -1.12; g.add(f);
      g.scale.setScalar(SIZE);
      g.rotation.order = 'YXZ';
      g.visible = false;
      k.scene.add(g);
      const v: Van = { van: true, x: 0, z: 0, y: 0, ry: 0, sp: 0, jh: 0, act: 0, g, lights, doors, open: 0, sound: null };
      vans.push(v);
      return v;
    },
    remove(v: Van) { quiet(v); k.scene.remove(v.g); for (const l of v.lights) l.material.dispose(); vans.splice(vans.indexOf(v), 1); },
    step(dt: number) {
      const me = k.ear(), t = performance.now();
      for (const v of vans) {
        const d = Math.hypot(v.x - me.x, v.z - me.z);
        if (v.act & SIREN) wail(v, Math.max(0, 1 - d / HEAR_SIREN)); else quiet(v);
        v.g.visible = d < k.far && !!(v.x || v.z);
        if (!v.g.visible) continue;
        const s = Math.sin(v.ry), c = Math.cos(v.ry), a = k.height(v.x + s * 2.6, v.z + c * 2.6), b = k.height(v.x - s * 2.6, v.z - c * 2.6), l = k.height(v.x + c * 1.2, v.z - s * 1.2), r = k.height(v.x - c * 1.2, v.z + s * 1.2);
        v.g.position.set(v.x, (a + b) / 2 + 0.18, v.z);
        v.g.rotation.set(-Math.atan((a - b) / 5.2), v.ry, Math.atan((l - r) / 2.4));
        const on = Math.floor(t / 170) % 2;
        v.lights.forEach((m, i) => m.material.color.set(AMBULANCE.lights[on == i ? 0 : 1]));
        v.open += ((v.act & DOORS ? 1 : 0) - v.open) * Math.min(1, dt * 5);
        v.doors.forEach((m, i) => { m.rotation.y = (i ? -1 : 1) * v.open * 1.9; });
      }
    },
  };
}
