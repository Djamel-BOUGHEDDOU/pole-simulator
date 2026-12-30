/** Something that broke on a phone, sent so that it can be repaired. No name, no address. */
export interface Problem { message: string; stack: string; device: string; screen: string; build: string; mode: string; seconds: number }

const text = (v: unknown, n: number, lines = false) => (typeof v == 'string' ? v.replace(lines ? /[^\P{C}\n]/gu : /\p{C}/gu, ' ').slice(0, n) : '');

export function parseProblem(m: any): Problem | null { // any: raw text from the network
  if (!m || typeof m != 'object' || !text(m.message, 300).trim()) return null;
  return { message: text(m.message, 300), stack: text(m.stack, 900, true), device: text(m.device, 160), screen: text(m.screen, 20), build: text(m.build, 40), mode: text(m.mode, 12), seconds: Number.isFinite(m.seconds) ? Math.max(0, Math.min(1e6, Math.round(m.seconds))) : 0 };
}
