type Three = any; // three r128 has no types

/** What the test needs from the game. */
interface Setup {
  rd: Three; sc: Three; sun: Three; sky: Three;
  people(): Three[]; still: Three; basic: Three;
  resize(ratio: number): void; lightest(): void; device(): string; name(): string;
}
const SETTLE = 1500, MEASURE = 2600;

/**
 * ?speed: finds out what is slow on this very phone. Switches one thing off at a time, measures, and sends the times to the server
 * (`pnpm wishes` shows them). Stand still while it runs.
 */
export function createBench(s: Setup) {
  const hidden: Three[] = [], hide = (l: Three[]) => { for (const o of l) if (o.visible) { o.visible = false; hidden.push(o); } };
  const mats = () => { const m = new Set<Three>(); s.sc.traverse((o: Three) => { for (const x of [o.material].flat()) if (x) m.add(x); }); return [...m]; };
  const meshes = (f: (m: Three) => boolean) => { const l: Three[] = []; s.sc.traverse((o: Three) => { if (o.isMesh && f([o.material].flat()[0])) l.push(o); }); return l; };
  const sharp = (on: boolean) => {
    const g = s.rd.getContext(), e = g.getExtension('EXT_texture_filter_anisotropic');
    if (e) for (const m of mats()) if (m.map) { const t = s.rd.properties.get(m.map).__webglTexture; if (t) { g.bindTexture(g.TEXTURE_2D, t); g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, on ? m.map.anisotropy : 1); } }
    s.rd.resetState();
  };
  let every: (() => void) | null = null, draw = true, ratio = s.rd.getPixelRatio(), undo = () => {};
  const hud = document.getElementById('hud')!;
  const grain = () => {
    const l = mats().filter(m => m.userData.k), old = l.map(m => m.onBeforeCompile);
    for (const m of l) { m.onBeforeCompile = () => {}; m.needsUpdate = true; }
    return () => l.forEach((m, i) => { m.onBeforeCompile = old[i]; m.needsUpdate = true; });
  };
  const STEPS: [string, () => () => void][] = [
    ['all', () => () => {}],
    ['page only', () => { draw = false; return () => { draw = true; }; }],
    ['few pixels', () => { s.resize(0.35); return () => s.resize(ratio); }],
    ['blurry textures', () => { sharp(false); return () => sharp(true); }],
    ['no shadows', () => { s.sun.castShadow = false; return () => { s.sun.castShadow = true; }; }],
    ['no grain', grain],
    ['no leaves', () => { const l = meshes(m => m.alphaTest > 0); every = () => hide(l); return () => {}; }],
    ['no people', () => { every = () => hide(s.people()); return () => {}; }],
    ['no sky', () => { every = () => hide([s.sky]); return () => {}; }],
    ['no scenery', () => { every = () => hide([s.still]); return () => {}; }],
    ['plain colours', () => { s.sc.overrideMaterial = s.basic; return () => { s.sc.overrideMaterial = null; }; }],
    ['no HUD', () => { hud.style.visibility = 'hidden'; return () => { hud.style.visibility = ''; }; }],
    ['all again', () => () => {}],
    ['very light', () => { s.lightest(); return () => {}; }],
  ];

  const b = document.createElement('button');
  b.style.cssText = 'position:fixed;left:50%;top:45%;transform:translateX(-50%);z-index:9;padding:14px 22px;border-radius:16px;background:#1f56b5;border:2px solid #fff;color:#fff;font:900 16px/1.4 Nunito,sans-serif;white-space:pre-line;width:max-content;max-width:90vw;pointer-events:auto;visibility:visible';
  b.textContent = 'Speed test: stand still, then tap here.\nIt takes one minute.';
  hud.append(b); // only visible in the game
  let at = -1, since = 0, times: number[] = [], work = 0;
  const out: string[] = [];
  b.onclick = () => { if (at < 0) { ratio = s.rd.getPixelRatio(); next(); } };

  function next() {
    undo(); every = null;
    for (const o of hidden.splice(0)) o.visible = true;
    if (++at >= STEPS.length) return void finish();
    b.textContent = `Testing ${at + 1} of ${STEPS.length}: ${STEPS[at][0]}`;
    undo = STEPS[at][1]();
    since = performance.now(); times = []; work = 0;
  }
  async function finish() {
    const text = 'SPEED TEST, ms a frame / game code\n' + out.join('\n');
    b.textContent = text + '\nSending…';
    const c = s.rd.domElement;
    const r = await fetch('/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'bug', text, name: s.name(), context: { mode: 'speed', device: s.device(), screen: `${c.width}x${c.height}` } }) }).catch(() => null);
    b.textContent = text + (r?.ok ? '\nSent. Thank you!' : '\nNot sent: take a screenshot.');
  }
  return {
    /** Just before drawing. False: do not draw. */
    before() {
      for (const o of hidden.splice(0)) o.visible = true;
      every?.();
      return draw;
    },
    frame(ms: number, js: number) {
      if (at < 0 || at >= STEPS.length || performance.now() - since < SETTLE) return;
      times.push(ms); work += js;
      if (performance.now() - since < SETTLE + MEASURE) return;
      times.sort((x, y) => x - y);
      out.push(`${STEPS[at][0]}: ${Math.round(times[times.length >> 1])} / ${Math.round(work / times.length)}`);
      next();
    },
  };
}
