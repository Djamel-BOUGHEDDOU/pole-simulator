import { isReason } from './respect.ts';

/** One room for everybody online. Letters in a message at most, and messages the server keeps for whoever arrives. */
export const CHAT_MAX = 160, CHAT_KEPT = 50;

/** id: the server's time in ms, and different for each message. by: the number of the writer. place: a key of a place on the campus, to show the way. */
export type ChatLine = [id: number, by: number, name: string, text: string, place?: string];
/** 'x' from the phone. say: with a place, or without. report: the id of a message, and why: a key of REASONS. */
export type ChatMsg = ['say', string, string?] | ['report', number, string];
/** 0: may write. 1: plays a match of Loup-Garou, so nothing goes in or out until it ends. 2: the owner stopped this player from writing. */
export type ChatState = 0 | 1 | 2;
export type ChatNo = 'fast' | 'many' | 'same' | 'match' | 'muted' | 'bad';
/** 'x' to the phone. all: everything there is, instead of what the phone had. no: refused, and seconds to wait. */
export type ChatNews = ['all', ChatLine[], ChatState] | ['new', ChatLine] | ['gone', number] | ['state', ChatState] | ['no', ChatNo, number];
/** Places to meet that are not a door. */
export const CHAT_SPOTS = ['wolf', 'kiosk', 'arena'] as const;

/* What joins or colours emoji stays. Control characters, everything that turns the direction round, and everything invisible goes. */
const HIDDEN = /((?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})|(?<=\p{Emoji})\uFE0F)|[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu;
/** One line of visible text, whatever a phone sends. */
export const cleanChat = (t: string) => t.slice(0, 1000).normalize('NFC').replace(/\s+/gu, ' ').replace(HIDDEN, '$1').replace(/(\p{M}{4})\p{M}+/gu, '$1').replace(/ {2,}/g, ' ').trim();

export function parseChat(m: unknown): ChatMsg | null {
  if (!Array.isArray(m)) return null;
  if (m.length == 3 && m[0] == 'report') return Number.isSafeInteger(m[1]) && m[1] > 0 && isReason(m[2]) ? ['report', m[1], m[2]] : null;
  if (m[0] != 'say' || typeof m[1] != 'string' || (m.length != 2 && m.length != 3)) return null;
  const text = cleanChat(m[1]), place = m[2];
  if (!text || text.length > CHAT_MAX || !/[\p{L}\p{N}\p{P}\p{S}]/u.test(text)) return null;
  if (place === undefined) return ['say', text];
  return typeof place == 'string' && /^[a-z]\w{0,11}$/.test(place) ? ['say', text, place] : null;
}
