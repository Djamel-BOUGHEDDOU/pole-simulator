/** Why somebody can be reported. A new reason is one line here: the phone shows it and the server accepts it.
 * counts: enough reports from different people take the player out for a while. Without it only the owner sees them. */
export const REASONS = [
  { key: 'words', label: 'Bad words or insults', counts: true },
  { key: 'dirty', label: 'Sexual talk', counts: true },
  { key: 'hate', label: 'Against a region, a religion, girls or boys', counts: true },
  { key: 'bother', label: 'Does not leave somebody alone', counts: true },
  { key: 'noise', label: 'Shouting or loud noise', counts: true },
  { key: 'name', label: 'A bad or invalid name', counts: true },
] as const satisfies readonly { key: string; label: string; counts: boolean }[];
export type Reason = typeof REASONS[number]['key'];

export const RESPECT = {
  ask: 'What is wrong?',
  note: 'Nobody is told that it was you. Please only report what really happened.',
  thanks: 'Thank you. {name} is reported and muted for you.',
  /** After a message with a covered word. */
  first: 'Some words were hidden. Girls and boys play here together, please keep it kind. ({n} of {most})',
  last: 'Some words were hidden again. One more, and you take a break of {minutes} minutes. ({n} of {most})',
  title: 'Time for a short break',
  why: { words: 'A few of your messages had words that can hurt somebody.', reports: 'A few players did not feel comfortable with what they heard or read.' },
  text: 'It happens, and nobody is angry with you. It is just a game, and we all share it, girls and boys. Let us keep it respectful, and come back soon.',
  arabic: 'استراحة قصيرة، ثم مرحبا بعودتك. هي مجرد لعبة نتشاركها جميعا، فلنحافظ على الاحترام بيننا.',
  wait: 'You can join again in {time}',
  ready: 'Welcome back. You can join again now.',
};
