/** What the guards of the residences say. f, m: who lives there. */
export const GUARDS = {
  /** In front of the gate, before anything happens. */
  warn: { f: 'Girls only. Stay outside!', m: 'Boys only. Stay outside!' },
  /** One step too far. */
  shout: { f: 'Hey! Girls only! Barra!', m: 'Hey! Boys only! Barra!' },
  hit: ['Barra!', 'Out!', 'Wrong residence!', 'I told you!'],
  toast: { f: 'is for girls. Get out!', m: 'is for boys. Get out!' },
  door: { f: 'Girls only', m: 'Boys only' },
};
