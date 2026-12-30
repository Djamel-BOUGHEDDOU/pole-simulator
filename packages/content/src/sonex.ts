/** Sonex, the owner's real delivery service, shown inside the game. Texts come from its poster. Prices here are game money. */
export const SONEX = {
  name: 'Sonex',
  url: 'https://www.sonexDelivery.com',
  slogan: ['Your meals and groceries,', 'delivered in a flash.'],
  notice: 'This is a game order: nothing is really sold or delivered.',
  riderLines: ['Sonex! Your order is here.', 'Delivered in a flash!', 'Here you go. Enjoy!'],
};

export interface Item { id: string; group: 'Fast-food' | 'Groceries' | 'Custom orders'; name: string; icon: string; price: number; health: number }
export const GROUPS = [
  { id: 'Fast-food', text: 'burgers, pizzas, sandwiches…', color: '#fbe58e' },
  { id: 'Groceries', text: 'your everyday shopping', color: '#d9ebb0' },
  { id: 'Custom orders', text: 'we pick up and deliver anything you need', color: '#a9c8e8' },
] as const;
export const ITEMS: Item[] = [
  { id: 'pizza', group: 'Fast-food', name: 'Pizza', icon: '🍕', price: 60, health: 100 },
  { id: 'burger', group: 'Fast-food', name: 'Burger', icon: '🍔', price: 45, health: 70 },
  { id: 'sandwich', group: 'Fast-food', name: 'Sandwich', icon: '🥪', price: 30, health: 45 },
  { id: 'fruits', group: 'Groceries', name: 'Fruits', icon: '🍇', price: 30, health: 45 },
  { id: 'vegetables', group: 'Groceries', name: 'Vegetables', icon: '🥦', price: 25, health: 35 },
  { id: 'parcel', group: 'Custom orders', name: 'A parcel', icon: '📦', price: 20, health: 0 },
];
