/** Every kind of food a restaurant can sell. health: alone, out of 100. hearts: online, out of 6. The model is in render/dishes.ts. */
export const DISHES = {
  slice: { icon: '🍰', health: 40, hearts: 1 },
  cake: { icon: '🎂', health: 100, hearts: 3 },
  drink: { icon: '🧃', health: 25, hearts: 1 },
  tea: { icon: '🍵', health: 25, hearts: 1 },
  peanuts: { icon: '🥜', health: 30, hearts: 1 },
  mint: { icon: '🌿', health: 15, hearts: 1 },
  sweets: { icon: '🍬', health: 35, hearts: 1 },
  beans: { icon: '🍲', health: 80, hearts: 3 },
  skewer: { icon: '🍢', health: 45, hearts: 2 },
  rice: { icon: '🍚', health: 60, hearts: 2 },
} as const;
/** What the staff of every restaurant says. */
export const SERVICE = {
  hello: (name: string) => `Welcome to ${name}!`,
  ordered: 'Thank you! Take a table outside.',
  served: 'Here you are. Saha!',
  busy: 'You already ordered. Sit at a table outside.',
  cancelled: 'Your order was cancelled: nobody sat at a table.',
};
