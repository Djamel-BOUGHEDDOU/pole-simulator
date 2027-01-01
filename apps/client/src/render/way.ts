/** Arrows on the ground that run to where you have to go, and a mark above the place. */
interface Tools { T: any; scene: any; ground(x: number, z: number): number }
type P = { x: number; z: number };
const MOST = 48, APART = 1.7, FIRST = 1.6, SPEED = 2.4, UP = 0.09;

export function createWay({ T, scene, ground }: Tools) {
  const arrow = (grow: number) => {
    const s = new T.Shape(), w = 0.52 + grow, h = 0.42 + grow, t = 0.34 + grow * 2;
    s.moveTo(0, h); s.lineTo(w, h - w * 0.95); s.lineTo(w, h - w * 0.95 - t); s.lineTo(0, h - t); s.lineTo(-w, h - w * 0.95 - t); s.lineTo(-w, h - w * 0.95); s.lineTo(0, h);
    const g = new T.ShapeGeometry(s); g.rotateX(Math.PI / 2); return g; // points to +z
  };
  const row = (grow: number, colour: string, order: number) => {
    const m = new T.InstancedMesh(arrow(grow), new T.MeshBasicMaterial({ color: colour, side: T.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MOST);
    m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m;
  };
  const rows = [row(0.1, '#ffffff', 3), row(0, '#ff5a1f', 4)];
  const mark = new T.Group(), cone = new T.Mesh(new T.ConeGeometry(0.42, 0.8, 4), new T.MeshBasicMaterial({ color: '#ff5a1f' })), ring = new T.Mesh(new T.RingGeometry(0.62, 0.86, 28), new T.MeshBasicMaterial({ color: '#ff5a1f', side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
  cone.rotation.x = Math.PI; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; mark.add(cone, ring); mark.visible = false; scene.add(mark);
  const o = new T.Object3D(); o.rotation.order = 'YXZ';
  let time = 0;
  return {
    /** path: from you to the place. top: how high the mark floats, 0 for none. */
    frame(dt: number, path: readonly P[] | null, top = 0) {
      const on = !!path && path.length > 1;
      for (const r of rows) r.visible = on;
      mark.visible = on && top > 0;
      if (!on) return;
      time += dt;
      let n = 0, left = FIRST + (time * SPEED) % APART;
      for (let i = 1; i < path!.length && n < MOST; i++) {
        const a = path![i - 1]!, b = path![i]!, l = Math.hypot(b.x - a.x, b.z - a.z);
        for (; left < l && n < MOST; left += APART) {
          const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, x = a.x + ux * left, z = a.z + uz * left;
          o.position.set(x, ground(x, z) + UP, z);
          o.rotation.set(-Math.atan2(ground(x + ux * 0.4, z + uz * 0.4) - ground(x - ux * 0.4, z - uz * 0.4), 0.8), Math.atan2(ux, uz), 0);
          o.updateMatrix();
          for (const r of rows) r.setMatrixAt(n, o.matrix);
          n++;
        }
        left -= l;
      }
      for (const r of rows) { r.count = n; r.instanceMatrix.needsUpdate = true; }
      if (top > 0) { const e = path![path!.length - 1]!; mark.position.set(e.x, ground(e.x, e.z), e.z); cone.position.y = top + Math.sin(time * 4) * 0.18; cone.rotation.y = time * 2; }
    },
  };
}
