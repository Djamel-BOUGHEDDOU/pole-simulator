import type { LoadReport, PerfReport } from '@pole/shared';
import './perf.css';

const KEY = 'polelife-perf';
interface Info { calls: number; triangles: number }
interface Setup { quality: () => string; level: () => number; pixels: () => number; gpu: () => string }

/** Frames per second and ping under the small map. Tap it for the details. */
export function createPerf(s: Setup) {
  const root = document.createElement('button');
  root.id = 'perf';
  root.setAttribute('aria-label', 'Performance, tap for details');
  document.getElementById('hud')!.append(root);
  let mode = 1; // 0 hidden, 1 one line, 2 details
  try { mode = +(localStorage.getItem(KEY) ?? 1); } catch { /* default */ }
  const times: number[] = [];
  let js = 0, frames = 0, since = 0, ping = -1, firstFrame = 0, now: PerfReport = { fps: 0, js: 0, slow: 0, ping: -1, calls: 0, tris: 0, level: 0 };

  function show() { root.hidden = mode == 0; }
  function setMode(m: number) { mode = m; try { localStorage.setItem(KEY, String(m)); } catch { /* not kept */ } show(); draw(); }
  root.onclick = () => setMode(mode == 2 ? 1 : 2);

  function draw() {
    const p = now, colour = p.fps >= 45 ? '#9be37c' : p.fps >= 25 ? '#ffd85c' : '#ff8f7a', net = p.ping < 0 ? '' : ` · <i style="color:${p.ping < 80 ? '#9be37c' : p.ping < 200 ? '#ffd85c' : '#ff8f7a'}">${p.ping} ms</i>`;
    root.innerHTML = `<b style="color:${colour}">${p.fps} FPS</b>${net}` + (mode == 2 ? `<small>processor ${p.js} ms a frame<br>slowest frames ${p.slow} ms<br>${p.calls} draws, ${p.tris}k triangles<br>${s.quality()}, lightened ${p.level}×<br>${s.pixels()} pixels wide<br>loaded in ${(firstFrame / 1000).toFixed(1)} s</small>` : '');
  }
  show();

  return {
    get mode() { return mode; },
    setMode,
    set ping(v: number) { ping = v; },
    /** Once per frame: how long since the last one, how long the processor worked, what was drawn. True when there are new numbers (once a second). */
    frame(ms: number, work: number, info: Info) {
      if (!firstFrame) firstFrame = performance.now();
      if (ms < 0 || ms > 1000) return false; // the very first frame, or the page was in the background
      times.push(ms); js += work; frames++; since += ms;
      if (since < 1000) return false;
      times.sort((a, b) => a - b);
      now = { fps: Math.round(frames * 1000 / since), js: Math.round(js / frames * 10) / 10, slow: Math.round(times[Math.floor(times.length * 0.95)]), ping: Math.round(ping), calls: info.calls, tris: Math.round(info.triangles / 1000), level: s.level() };
      times.length = 0; js = frames = since = 0;
      if (mode && !document.getElementById('hud')!.hidden) draw();
      return true;
    },
    get now() { return now; },
    get started() { return firstFrame > 0; },
    /** What took how long between tapping the link and the first picture. */
    loading(): LoadReport {
      const files = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(r => r.name.startsWith(location.origin)), at = (n: string) => performance.getEntriesByName(n)[0]?.startTime ?? 0;
      const code = files.filter(f => /\.js/.test(f.name) && f.startTime < at('start')), got = Math.max(0, ...code.map(f => f.responseEnd));
      return {
        device: `${s.gpu()}`.slice(0, 60), screen: `${innerWidth}x${innerHeight}`, quality: s.quality(),
        download: Math.round(got), start: Math.round(at('start') - got), world: Math.round(at('pack0') - at('start')), pack: Math.round(at('pack1') - at('pack0')), people: Math.round(at('built') - at('pack1')), picture: Math.round(firstFrame - at('built')),
        files: files.sort((a, b) => b.duration - a.duration).slice(0, 8).map(f => [f.name.split('/').pop()!.slice(0, 40), Math.round(f.transferSize / 1024), Math.round(f.duration)]),
      };
    },
  };
}
