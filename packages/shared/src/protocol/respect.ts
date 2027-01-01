/** Covered messages in one visit before a break, reports by different people in one visit before a break, and how long it is. */
export const WARNINGS = 3, REPORTS = 3, BREAK = 600;
/** Whoever was in voice range this long ago can still be reported for what they said, in seconds. */
export const HEARD_FOR = 300;

/** 'z' from the phone: somebody said this in the voice chat, or, with why 'name', has a bad name: that needs no voice. why: a key of REASONS. A message is reported in the chat itself. */
export type RespectMsg = ['report', player: number, why: string];
export type BreakWhy = 'words' | 'reports';
/** 'z' to the phone. break: you are out for so many seconds. The connection ends right after it. */
export type RespectNews = ['warn', n: number, of: number, minutes: number] | ['break', seconds: number, why: BreakWhy];
/** The code of the refusal when somebody on a break wants to join. Its message: seconds, space, why. */
export const ON_BREAK = 423;

export const isReason = (v: unknown): v is string => typeof v == 'string' && /^[a-z]{2,12}$/.test(v);
export function parseRespect(m: unknown): RespectMsg | null {
  return Array.isArray(m) && m.length == 3 && m[0] == 'report' && Number.isInteger(m[1]) && m[1] > 0 && m[1] < 2 ** 31 && isReason(m[2]) ? ['report', m[1], m[2]] : null;
}
export function parseRefusal(message: unknown): { seconds: number; why: BreakWhy } | null {
  const m = /(\d{1,5}) (words|reports)$/.exec(String(message));
  return m ? { seconds: +m[1], why: m[2] as BreakWhy } : null;
}
