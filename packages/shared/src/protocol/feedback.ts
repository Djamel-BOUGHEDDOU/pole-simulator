import { cleanName } from './index.ts';

/** What a player can send. */
export const KINDS = ['bug', 'feature', 'mode', 'feedback'] as const;
export type Kind = (typeof KINDS)[number];
/** The life of an entry. Only the owner approves or declines, and nothing is built before it is approved. */
export const STATUSES = ['new', 'discussing', 'approved', 'building', 'done', 'declined', 'duplicate'] as const;
export type Status = (typeof STATUSES)[number];
export const TEXT_MIN = 5, TEXT_MAX = 600;

/** Where the player was and how the game ran, to find a bug again. No account, no address, no real name. */
export interface Context { x: number; z: number; mode: string; level: string; fps: number; ping: number; device: string; screen: string }
export interface FeedbackMsg { kind: Kind; text: string; name: string; context: Context }

const num = (v: unknown) => typeof v == 'number' && Number.isFinite(v) ? Math.round(Math.max(-1e5, Math.min(1e5, v))) : 0;
const str = (v: unknown, n: number) => typeof v == 'string' ? v.replace(/\p{C}/gu, '').slice(0, n) : '';

export function parseFeedback(m: any): FeedbackMsg | null { // any: raw text from the network
  if (!m || typeof m != 'object' || !KINDS.includes(m.kind) || typeof m.text != 'string') return null;
  const text = m.text.normalize('NFC').replace(/[^\P{C}\n]/gu, '').replace(/\n{3,}/g, '\n\n').trim(), c = m.context && typeof m.context == 'object' ? m.context : {};
  if (text.length < TEXT_MIN || text.length > TEXT_MAX) return null;
  return { kind: m.kind, text, name: cleanName(m.name), context: { x: num(c.x), z: num(c.z), mode: str(c.mode, 12), level: str(c.level, 12), fps: num(c.fps), ping: num(c.ping), device: str(c.device, 60), screen: str(c.screen, 12) } };
}
