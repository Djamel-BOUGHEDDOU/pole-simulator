/** What a phone tells the server about how the game runs on it. Only shown in the inspector, never used by the rules. */
export interface PerfReport { fps: number; /** processor time per frame, ms */ js: number; /** 95% of the frames are faster than this, ms */ slow: number; ping: number; calls: number; tris: number; level: number }
/** How long each step of opening the game took, in ms. files: name, KB, ms. */
export interface LoadReport { device: string; screen: string; quality: string; download: number; start: number; world: number; pack: number; people: number; picture: number; files: [string, number, number][] }

const num = (v: unknown, max: number) => (typeof v == 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(max, v)) : -1);
const text = (v: unknown, n: number) => (typeof v == 'string' ? v.replace(/[^\p{L}\p{N} ._,:()x/+-]/gu, '').slice(0, n) : '?');

export function parsePerf(m: any): PerfReport | null { // any: raw text from the network
  if (!m || typeof m != 'object') return null;
  return { fps: num(m.fps, 1000), js: num(m.js, 1e4), slow: num(m.slow, 1e4), ping: num(m.ping, 1e5), calls: num(m.calls, 1e5), tris: num(m.tris, 1e5), level: num(m.level, 9) };
}

export function parseLoad(m: any): LoadReport | null { // any: raw text from the network
  if (!m || typeof m != 'object' || !Array.isArray(m.files)) return null;
  const t = (k: string) => num(m[k], 6e5);
  return {
    device: text(m.device, 60), screen: text(m.screen, 12), quality: text(m.quality, 12), download: t('download'), start: t('start'), world: t('world'), pack: t('pack'), people: t('people'), picture: t('picture'),
    files: m.files.slice(0, 8).filter(Array.isArray).map((f: unknown[]) => [text(f[0], 40), num(f[1], 1e6), num(f[2], 6e5)]),
  };
}
