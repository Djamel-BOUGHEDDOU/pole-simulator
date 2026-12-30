/** Units (1 unit = 2 m). Voices connect at 40 m and disconnect at 45 m: the gap avoids switching on and off at the edge.
 * Full volume up to 9 m, so that everybody round the Loup-Garou circle, 18 m wide, is easy to hear. */
export const HEAR = 20, UNHEAR = 22.5, CLEAR = 4.5;
/** At most this many voices at once, the nearest first. */
export const MAX_VOICES = 8;

/** 'v' from the phone. on: wants to hear or speak. sig: something for the phone of player id, to set up the direct connection. */
export type VoiceMsg = ['on', 0 | 1] | ['sig', number, Signal] | ['report', number];
export type Signal = { sdp: string; type: 'offer' | 'answer' } | { ice: string; mid: string };
/** 'v' to the phone. near: exactly the players it may be connected to. The one with the smaller id calls. */
export type VoiceNews = ['near', number[]] | ['sig', number, Signal] | ['banned'] | ['ice', RTCIceServerLike[]];
export interface RTCIceServerLike { urls: string | string[]; username?: string; credential?: string }

const id = (v: unknown): v is number => typeof v == 'number' && Number.isInteger(v) && v > 0 && v < 2 ** 31;

export function parseVoice(m: unknown): VoiceMsg | null {
  if (!Array.isArray(m)) return null;
  if (m.length == 2 && m[0] == 'on' && (m[1] === 0 || m[1] === 1)) return ['on', m[1]];
  if (m.length == 2 && m[0] == 'report' && id(m[1])) return ['report', m[1]];
  if (m.length != 3 || m[0] != 'sig' || !id(m[1]) || !m[2] || typeof m[2] != 'object') return null;
  const s = m[2] as Record<string, unknown>;
  if (typeof s.sdp == 'string' && s.sdp.length < 12000 && (s.type == 'offer' || s.type == 'answer')) return ['sig', m[1], { sdp: s.sdp, type: s.type as 'offer' | 'answer' }];
  if (typeof s.ice == 'string' && s.ice.length < 1000 && typeof s.mid == 'string' && s.mid.length < 20) return ['sig', m[1], { ice: s.ice, mid: s.mid }];
  return null;
}

/** 1 up to CLEAR, 0 at the edge. */
export const loudness = (distance: number) => Math.max(0, Math.min(1, 1 - (distance - CLEAR) / (UNHEAR - CLEAR))) ** 1.5;

export interface Speaker { id: number; x: number; z: number }
/** Who may hear whom. now: the pairs of the last call. Both ways, always: nobody can listen without being in the other's list. */
export function hearing(all: Speaker[], now: Map<number, Set<number>>): Map<number, Set<number>> {
  const pairs: [number, number, number][] = [], next = new Map<number, Set<number>>(all.map(s => [s.id, new Set<number>()]));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < (now.get(a.id)?.has(b.id) ? UNHEAR : HEAR)) pairs.push([d, a.id, b.id]);
  }
  for (const [, a, b] of pairs.sort((p, q) => p[0] - q[0])) {
    const A = next.get(a)!, B = next.get(b)!;
    if (A.size < MAX_VOICES && B.size < MAX_VOICES) { A.add(b); B.add(a); }
  }
  return next;
}
