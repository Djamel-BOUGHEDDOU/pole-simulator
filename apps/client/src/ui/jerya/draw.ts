import { type Sport } from '@pole/shared';

/** The logo of Jerya: a J that is a lane of a running track, and the runner who leaves it, the dot of the letter jim. */
export const JERYA = '<svg class="jylogo" viewBox="0 0 48 48" role="img" aria-label="Jerya"><path d="M30 17v13a10 10 0 0 1-20 0" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><path class="lane" d="M30 19v11a10 10 0 0 1-20 0" fill="none" stroke-width="1.6" stroke-dasharray="4 3.4"/><circle class="dot" cx="35.500" cy="7.500" r="5"/></svg>';
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON = {
  run: svg('M14 5.500a1.700 1.700 0 1 0 .1 0M5 11l3.500-3 4 1-2.500 5 3.500 2.500V21M10 14l-2 3.500H4M12.500 9l2.500 3h3.500'),
  ride: svg('M5.500 13a4 4 0 1 0 .1 0M18.500 13a4 4 0 1 0 .1 0M5.500 17l3.500-7h6l3.500 7M9 10l4 7 2-7M14 6.500h2.500L15 10M7.500 8h3'),
  bravo: svg('M12 3l2.600 5.600 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z'),
  talk: svg('M4 5h16v11H11l-4.500 4v-4H4z'),
  feed: svg('M4 5h16v6H4zM4 15h16M4 19h10'),
  me: svg('M12 4a4 4 0 1 0 .1 0M4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6'),
  back: svg('M14.500 5l-7 7 7 7'),
};
export const COLOUR: Record<Sport, string> = { run: '#0b8f6a', ride: '#6b46d9' };

export const time = (s: number) => { const n = Math.round(s), m = Math.floor(n / 60) % 60, z = String(n % 60).padStart(2, '0'); return n >= 3600 ? `${Math.floor(n / 3600)}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; };
export const far = (m: number) => m < 1000 ? `${Math.floor(m)} m` : `${(Math.floor(m / 10) / 100).toFixed(2)} km`;
/** Runners think in minutes for a kilometre, riders in kilometres an hour. */
export const pace = (sport: Sport, m: number, s: number) => m < 20 || !s ? '–' : sport == 'run' ? time(s / m * 1000) : (m / s * 3.6).toFixed(1);
export const paceUnit = (sport: Sport) => sport == 'run' ? 'min/km' : 'km/h';
export const ago = (s: number) => s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : s < 172800 ? 'yesterday' : `${Math.floor(s / 86400)} days ago`;
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');

/** The map of the campus as one picture: k pixels for a unit, x0 and z0 at its corner. */
export interface Plan { picture: HTMLCanvasElement; x0: number; z0: number; k: number }

/** The way over a pale piece of the campus map. here: also show where somebody is now. */
export function drawWay(c: HTMLCanvasElement, lines: number[][], sport: Sport, plan: Plan, here?: { x: number; z: number }): void {
  const w = c.clientWidth || 260, h = c.clientHeight || 130, dpr = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d')!;
  c.width = w * dpr; c.height = h * dpr;
  g.scale(dpr, dpr);
  const xs = lines.flatMap(l => l.filter((_, i) => i % 2 == 0)), zs = lines.flatMap(l => l.filter((_, i) => i % 2));
  if (here) { xs.push(here.x); zs.push(here.z); }
  if (!xs.length) { xs.push(0); zs.push(0); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), pad = 20;
  const k = Math.min((w - 2 * pad) / Math.max(40, x1 - x0), (h - 2 * pad) / Math.max(24, z1 - z0)), X = (x: number) => w / 2 + (x - (x0 + x1) / 2) * k, Z = (z: number) => h / 2 + (z - (z0 + z1) / 2) * k;
  g.fillStyle = '#b5c485';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(plan.picture, X(plan.x0), Z(plan.z0), plan.picture.width / plan.k * k, plan.picture.height / plan.k * k);
  g.fillStyle = '#eef3ee8c';
  g.fillRect(0, 0, w, h);
  g.lineJoin = g.lineCap = 'round';
  for (const [colour, width] of [['#fff', 7], [COLOUR[sport], 4]] as const) {
    g.strokeStyle = colour; g.lineWidth = width;
    for (const l of lines) { g.beginPath(); for (let i = 0; i < l.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(l[i]), Z(l[i + 1])); g.stroke(); }
  }
  const dot = (x: number, z: number, fill: string, r: number) => { g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fillStyle = fill; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
  const a = lines[0], b = lines.at(-1);
  if (a) dot(a[0], a[1], '#fff', 4.5), g.strokeStyle = COLOUR[sport], g.stroke();
  if (here) dot(here.x, here.z, '#10241f', 6); else if (b) dot(b[b.length - 2], b[b.length - 1], '#10241f', 5);
}
