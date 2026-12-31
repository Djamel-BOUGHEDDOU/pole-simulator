/** Loup-Garou in the circle. The animator speaks French aloud; say = voice, text = on screen. No names in say: phones may send speech to a voice service. */

/** Who fills the free seats. A number and no name, so that nobody takes them for a player. */
export const WOLF_BOTS = [...'mfmfmmfmfmmf'].map((g, i) => ({ name: `Student ${i + 1}`, g: g as 'm' | 'f' }));
export const ANIMATOR = 'Animator';

export const ROLE_INFO = {
  wolf: { name: 'Loup', icon: '🐺', text: 'Every night the wolves choose somebody to eat. By day, look innocent.' },
  voyante: { name: 'Voyante', icon: '🔮', text: 'Every night you look at the card of one person.' },
  sorciere: { name: 'Sorcière', icon: '🧪', text: 'You have two potions, one of each for the whole match: one saves whom the wolves chose, one kills.' },
  chasseur: { name: 'Chasseur', icon: '🏹', text: 'If you die, you take somebody down with you.' },
  cupidon: { name: 'Cupidon', icon: '💘', text: 'The first night you choose two lovers. If one dies, the other dies too. Alone together at the end, they win.' },
  salvateur: { name: 'Salvateur', icon: '🛡️', text: 'Every night you protect one person. Never the same twice in a row.' },
  ancien: { name: 'Ancien', icon: '👴', text: 'The wolves have to come for you twice. The village only once.' },
  villager: { name: 'Villageois', icon: '🌾', text: 'You have no power. Find the wolves and vote them out.' },
} as const;

/** {who}: the people it is about, with their cards once they are out. */
export const WOLF_LINES = {
  lobby: { say: '', text: 'Who is playing? Sit down with us!' },
  waiting: { say: 'On va jouer au loup-garou ! Installez-vous.', text: 'Take a seat, we start soon.' },
  deal: { say: 'Je distribue les cartes. Regardez votre carte, et ne la montrez à personne.', text: 'Look at your card. Show it to nobody.' },
  sleep: { say: 'La nuit tombe. Tout le monde ferme les yeux.', text: 'Night falls. Everybody, close your eyes.' },
  cupidon: { say: 'Cupidon, ouvre les yeux. Qui va tomber amoureux ?', text: 'Cupidon, open your eyes. Who falls in love?' },
  lovers: { say: 'Les amoureux, ouvrez les yeux, et regardez-vous.', text: 'Lovers, open your eyes and look at each other.' },
  salvateur: { say: 'Salvateur, ouvre les yeux. Qui veux-tu protéger cette nuit ?', text: 'Salvateur, open your eyes. Who do you protect tonight?' },
  voyante: { say: 'Voyante, ouvre les yeux. De qui veux-tu voir la carte ?', text: 'Voyante, open your eyes. Whose card do you want to see?' },
  wolves: { say: 'Les loups, ouvrez les yeux. Qui voulez-vous dévorer ?', text: 'Wolves, open your eyes. Who will you eat?' },
  sorciere: { say: 'Sorcière, ouvre les yeux. Veux-tu utiliser une potion ?', text: 'Sorcière, open your eyes. Will you use a potion?' },
  day: { say: 'C’est le moment de voter. Qui est le loup ?', text: 'Who is the wolf? Point at somebody.' },
  hunter: { say: 'C’était le chasseur ! Chasseur, qui emportes-tu avec toi ?', text: 'It was the Chasseur! Who do you take with you?' },
  quiet: { say: 'Le jour se lève. Ouvrez les yeux. Cette nuit, personne n’est mort.', text: 'Morning. Open your eyes. Nobody died tonight!' },
  killed: { say: 'Le jour se lève. Ouvrez les yeux. Cette nuit, il y a eu un malheur.', text: 'Morning. Open your eyes. Dead tonight: {who}.' },
  voted: { say: 'Le village a voté.', text: 'The village has voted. Out: {who}.' },
  tie: { say: 'Égalité ! Personne ne sort.', text: 'It is a tie. Nobody goes out.' },
  shot: { say: 'Le chasseur a tiré.', text: 'The Chasseur has shot. Out: {who}.' },
  spared: { say: 'Le chasseur n’a pas tiré.', text: 'The Chasseur did not shoot.' },
  village: { say: 'Il n’y a plus de loups. Le village a gagné !', text: 'No wolves left. The village wins!' },
  wolvesWin: { say: 'Les loups ont gagné !', text: 'The wolves win!' },
  loversWin: { say: 'Il ne reste que les amoureux. L’amour a gagné !', text: 'Only the lovers are left. Love wins!' },
} as const;
/** Said before the next one is called. */
export const WOLF_CLOSE: Record<string, string> = {
  cupidon: 'Cupidon, ferme les yeux.', lovers: 'Les amoureux, fermez les yeux.', salvateur: 'Salvateur, ferme les yeux.', voyante: 'Voyante, ferme les yeux.', wolves: 'Les loups, fermez les yeux.',
};
/** Bubbles above the players. {name} is the person they point at. */
export const WOLF_TALK = ['It is {name}!', '{name}, you are too quiet.', 'I vote {name}.', '{name} is lying!', 'Look at {name}…'];
