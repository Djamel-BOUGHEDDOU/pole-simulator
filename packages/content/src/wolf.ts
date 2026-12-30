/** Loup-Garou in the circle. The animator speaks French aloud; say = voice, text = on screen. No names in say: phones may send speech to a voice service. */
export const WOLF_BOTS = [
  { name: 'Yanis', g: 'm' }, { name: 'Meriem', g: 'f' }, { name: 'Sofiane', g: 'm' }, { name: 'Ines', g: 'f' },
  { name: 'Walid', g: 'm' }, { name: 'Nadir', g: 'm' }, { name: 'Lyna', g: 'f' }, { name: 'Adel', g: 'm' },
] as const;
export const ANIMATOR = 'Animator';

export const ROLE_INFO = {
  wolf: { name: 'Loup', icon: '🐺', text: 'Every night the wolves choose somebody to eat. By day, look innocent.' },
  salvateur: { name: 'Salvateur', icon: '🛡️', text: 'Every night you protect one person. Never the same twice in a row.' },
  chasseur: { name: 'Chasseur', icon: '🏹', text: 'If you die, you take somebody down with you.' },
  villager: { name: 'Villageois', icon: '🌾', text: 'You have no power. Find the wolves and vote them out.' },
} as const;

export const WOLF_LINES = {
  lobby: { say: '', text: 'Who is playing? Sit down with us!' },
  waiting: { say: 'On va jouer au loup-garou ! Installez-vous.', text: 'Take a seat, we start soon.' },
  deal: { say: 'Je distribue les cartes. Regardez votre carte, et ne la montrez à personne.', text: 'Look at your card. Show it to nobody.' },
  sleep: { say: 'La nuit tombe. Tout le monde ferme les yeux.', text: 'Night falls. Everybody, close your eyes.' },
  salvateur: { say: 'Salvateur, ouvre les yeux. Qui veux-tu protéger cette nuit ?', text: 'Salvateur, open your eyes. Who do you protect tonight?' },
  wolves: { say: 'Salvateur, ferme les yeux. Les loups, ouvrez les yeux. Qui voulez-vous dévorer ?', text: 'Wolves, open your eyes. Who will you eat?' },
  wolvesAlone: { say: 'Les loups, ouvrez les yeux. Qui voulez-vous dévorer ?', text: 'Wolves, open your eyes. Who will you eat?' },
  day: { say: 'C’est le moment de voter. Qui est le loup ?', text: 'Who is the wolf? Point at somebody.' },
  hunter: { say: 'C’était le chasseur ! Chasseur, qui emportes-tu avec toi ?', text: 'It was the Chasseur! Who do you take with you?' },
  quiet: { say: 'Le jour se lève. Ouvrez les yeux. Cette nuit, personne n’est mort.', text: 'Morning. Open your eyes. Nobody died tonight!' },
  killed: { say: 'Le jour se lève. Ouvrez les yeux. Cette nuit, les loups ont mangé quelqu’un.', text: 'Morning. Open your eyes. The wolves ate {name}{was}.' },
  voted: { say: 'Le village a voté.', text: 'The village voted against {name}{was}.' },
  tie: { say: 'Égalité ! Personne ne sort.', text: 'It is a tie. Nobody goes out.' },
  shot: { say: 'Le chasseur a tiré.', text: 'The Chasseur took {name}{was}.' },
  spared: { say: 'Le chasseur n’a pas tiré.', text: 'The Chasseur did not shoot.' },
  village: { say: 'Il n’y a plus de loups. Le village a gagné !', text: 'No wolves left. The village wins!' },
  wolvesWin: { say: 'Les loups ont gagné !', text: 'The wolves win!' },
} as const;
/** Bubbles above the players. {name} is the person they point at. */
export const WOLF_TALK = ['It is {name}!', '{name}, you are too quiet.', 'I vote {name}.', '{name} is lying!', 'Look at {name}…'];
