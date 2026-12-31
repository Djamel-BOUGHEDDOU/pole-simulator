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
export const CHAT_SPOT_NAMES = { wolf: 'the Loup-Garou circle', kiosk: 'the kiosk' };

/** Words the chat covers with stars, in Darija, Arabic, French and English. Whole words only, and case, accents, vowel signs and repeated letters do not matter.
 * A star at the end: also longer words. With a space: the words one after the other, or written together. Insults only, and none that is also an ordinary word or a common name. */
export const INSULTS: string[] = [
  // Darija in Latin letters
  'kahba', 'ka7ba', '9ahba', '9a7ba', 'qahba', 'qa7ba', 'k7ab', '9hab', '97ab', 'lkahba', 'lka7ba', 'l9ahba', 'l9a7ba', 'zebi', 'zebbi', 'zeby', 'zebbek', 'nik mok', 'nik mouk', 'nik omok', 'nik ymak', 'nik yemak', 'nikomok', 'niktek', 'zamel', 'zaml', 'zwamel', 'mibun', 'miboun', 'ta7an', 'tahan', 'charmouta*', 'sharmouta*', 'yn3al dinek', 'yen3al dinek', 'yn3al din', 'n3al dinek',
  // Darija and Arabic
  'قحبة', 'قحاب', 'قحبات', 'زبي', 'زب', 'زبك', 'زبور', 'نيك', 'نيكك', 'نيكو', 'ينيك', 'نيك مك', 'نيك امك', 'نيك يماك', 'منيوك', 'زامل', 'زوامل', 'طحان', 'ميبون', 'شرموطة', 'شرموط', 'شراميط', 'عاهرة', 'كس', 'كس امك', 'كس اختك', 'ولد الحرام', 'ابن الحرام', 'ينعل دينك', 'نعل دينك', 'ينعل دين', 'يلعن دينك',
  // French
  'pute', 'putes', 'putain', 'putains', 'salope*', 'salaud*', 'connard*', 'connasse*', 'encul*', 'nique', 'niquer', 'niquez', 'nique ta mere', 'fdp', 'ntm', 'batard*', 'pede', 'pedes', 'tapette', 'bougnoul*', 'negre', 'negres', 'negresse*',
  // English
  'fuck*', 'motherfuck*', 'bitch*', 'asshole*', 'cunt*', 'whore*', 'slut*', 'nigger*', 'nigga*', 'faggot*', 'dickhead*', 'cocksuck*', 'suck my dick',
];
