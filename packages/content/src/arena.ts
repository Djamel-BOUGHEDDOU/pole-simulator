/** Everything written at the arena and about it. */
export const ARENA_WORDS = {
  name: 'the arena', map: '⚔️ Arena', gate: 'ARENA', gateAr: 'الحلبة',
  way: 'Show me the way', later: 'Later',
  enter: 'You are in the ring. Show us your skills!', leave: 'Out of the ring. Nobody can hit you here.', leaveOpen: 'Out of the ring.',
  everywhere: '⚔️ Fights are open everywhere!', only: 'Fights are only in the ring now.',
  badge: 'IN THE RING', rise: 'Back on your feet in {s} s',
};

/** After a knock-out. {kd}: knock-outs / times knocked out. */
export const KO_WORDS = { by: 'Knocked out by', them: 'Their K/D: {kd}', mine: 'Your K/D: {kd}', back: 'Back in {s}', won: 'You knocked out {who}! Your K/D: {kd}' };

/** The organised fights. */
export const BOUT_WORDS = {
  organise: '⚔️ Organise a fight', join: '⚔️ Join the fight', title: 'Organise a fight', close: 'Not now',
  help: 'First to win 2 rounds. Everybody else watches from outside the ring.',
  modes: { duel: ['1 vs 1', 'Two people'], pairs: ['2 vs 2', 'Four people'], fours: ['4 vs 4', 'Eight people'], all: ['Everyone', '3 to 8, last one standing'] },
  sides: ['Blue', 'Red'], waiting: 'Waiting for {n} more', ready: 'Ready when you are', start: 'Start', leave: 'Leave', giveUp: 'Give up', sure: 'Sure?',
  round: 'Round {n}', fight: 'FIGHT!', wonRound: '{who} won the round', drawRound: 'Nobody won the round', out: 'You are out until the next round',
  won: 'You won!', lost: 'You lost', draw: 'Nobody won', winner: '{who} won the fight', kos: 'knock-outs', ok: 'Close',
  board: '🏆 Board of the week', best: 'Best of the week', again: 'A new week starts every Sunday.', nobody: 'Nobody yet. Be the first!', head: ['wins', 'K/D'], me: 'You', week: 'This week', ever: 'Ever', lineText: '{wins} wins, {losses} losses, {kos} knock-outs, K/D {kd}', place: 'Number {n} this week', counts: 'Only organised fights count, three a day with the same people.',
  call: 'A fight is starting in the arena!', callText: '{who} opened {mode}. Fight, or watch from the stands.',
} as const;
