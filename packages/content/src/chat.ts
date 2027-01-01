/** Ready messages in the Chat app. place: a key of a door or a spot, the message then shows the way. */
export const CHAT_PHRASES: { icon: string; text: string; place?: string }[] = [
  { icon: '👋', text: 'Salam! Who is here?' },
  { icon: '🐺', text: "Let's play Loup-Garou!", place: 'wolf' },
  { icon: '🏁', text: 'Who wants to race?' },
  { icon: '🥖', text: 'Hungry? See you at the kiosk.', place: 'kiosk' },
  { icon: '📣', text: 'وين راكم؟' },
];
export const MEET_AT = 'Meet me at {place}';
/** Places to meet that are not a building. The others come from places/. */
export const CHAT_SPOT_NAMES = { wolf: 'the Loup-Garou circle', kiosk: 'the kiosk', arena: 'the arena' };
