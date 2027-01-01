import { describe, expect, it } from 'vitest';
import { mask, SPELLINGS } from '../../apps/server/src/systems/mask.ts';
import { RESIDENCES } from '../../packages/content/src/index.ts';

/** Ordinary text, in the languages people use on the campus. Add here whatever was covered by mistake. */
const FINE = `
salam khouya labes? cv hmd | wach rak 3amel | win rakom | rani f la cite | ana jay dork | sma3 ya sahbi | wallah ma na3ref | mazal ma jitch | 3lah ma jitch | kifach ndir | choufha | rouh l kiosk
nrouhou ngeddou | wa9tach la classe | rani nkhamem | yak 3andek l examen ghodwa | khali | khti | yemma | baba | mok wach rahi | dinek 3la rassek | nhar kbir | zid zid
kamel | l9ahwa | 9ahwa | nechrob 9ahwa | atay | jib atay | zebda | tahya ldzayer | hna f tizi ouzou | tizi | bejaia | setif
sidi abdellah | mahelma | khraj | khrajt | ro7 tor9od | tergoud | na9ra | ta9ra | hadi hiya | hbibi | 7biba | khawti
el khir | sbah lkhir | ma tnakerch | tanaka | nikon | nike | nika | nikita | nikolas | nicki | tfarrej | bezzaf
bzaf | barka | 3ayyit | nta3 | nta3ek | dyalek | moulay | ma3liche | maalich | saha ftourek | saha | rabi y3awnek
rabi ma3ak | rabek | inchallah | hamdoullah | din w donya | lycee | tla3 | hbat | hbet | rak ghalet | rak hayel | kalb
9albi | galbi | nhabek | nhebek | kayen | makach | makanch | ktar | tkawen | gawri | kawkaw | 9a3ed
ga3ed | tga3ed | nawal | khawla | zoubir | zahra | zakaria | zineb | zinou | zohir | kosai | houssem
hassan | tahar | tayeb | taha | wassila | charaf | chahra | amina | amine | aminata | kamel daoud | ksentini
benikhlef | yanis | nabil bezzaz | bouzid | nassim | khaoula | salim | samel | djamel | zamalek | nabila | 3attar
attar | atallah | oued | ould | weld 3ami | weld khali | wlad nas | wlad hlal | bent nas | bent khali | bent 3ami | ana weld l hay
khobz | kho | kha | khrif | kouskous | kes lma | kess latay | ras | y3ayet | lhasa | tarmac | terminal
terme | termite | hwa | lahwa | ya khouya | ya zine | ya l7biba | wlad lycee | kho rani f terminale | din | islam | rab
rebbi | rab l3alamin | glace | guelma | guedj | oran | kouba | koba | kosovo | naal | sandala | chrab
chlef | charrat | charmante | charme | chaima | sif | sara | tawil | t9il | khfif | t3awed | 3awed
t3awdi | 3awdi | ta3raf | bach | kho wa9ila | wa9t | w9t | bnat | ness | nas mlah | n3ales | na3ous
n3as | nn3as | yn3as | yel3ab | nel3ab | yel3bou | na3lam | l3achiya | l3icha | تقود السيارة | هو يقود الفريق | القسم راه معمر
وين القسم | كلاس | عكس | الفاكس | عطيني كاس قهوة | كاس | كسكس | كسكسي | كسر | كسرة | مكسور | نكتة
نكتك شابة | زبدة | زبون | زبالة | زكي | زكرياء | عرس | العرس | خالي | خرج | اخرجوا | خريطة
الخريف | خراب | رب العالمين | يا رب | يا ربي | الله يبارك | دين الاسلام | الدين | ولد عمي | ولد حلال | ولاد الناس | بنت عمي
بنات الجامعة | كلب | الكلب راه يجري | حمار | رخيصة | شحال هذي رخيصة | العطلة | عطاني | عطية | طيارة | طحين | قلوب
قلبي | القلعة | قهوة | قهوة بالحليب | نيكوتين | نيسان | تنادي | متناول | منك | ترمي | ترميم | ترمب
الشرطة | شرط | شروط | فاتح | داعم | داعش | يا عبد الله | عبد الرحمن | وسخ | الارض وسخة | سافر | الزنك
الزاد | امك لاباس | والديك كيراهم | باباك وين | تفاح | مصر | مص | لحسن | الحسن | الحسين | محسن | بنك
ابن خلدون | ابن سينا | بن عكنون | بنت الحلال | اولاد فايت | الحمد لله | حرام عليك | الزاوية | لوط | الخنزير حرام | رخيص | سكن
السكن | سكساوي | حقيبة | الحقيقة | قذيفة | نذير | منحة | المنحة | محنة | المحن | شلال | عاهد
عهد | فجر | فاجأ | زانا | je suis en retard, attends | c'est la pause con | tu as fini | tu as as | la basse | on se baisse | il a baissé | les chats
pique-nique demain | on fait un pique nique | j'ai eu du succès | accès | sucre | sucette | niveau | le nickel | niquel | assez | casser | passe
masse | connaître | connaissance | connecté | connexion | console | concours | le concours | un concours | contre | ce contrôle | tes conseils
tes contrôles | es-tu la | bite the dust | habite | j'habite a la cité | la bitume | cul de sac | reculer | calcul | le calcul | culture | la culture
particule | pd = td | TP TD | la pédale du vélo | pédagogie | pédestre | putatif | disputer | réputation | député | imputation | salon
sale temps | salade | garçon | gare | bâtiment | bâton | négocier | le Niger | Nigeria | merci | mercredi | bordel
chien | le chien est gentil | va voir | va te reposer | va te coucher | ta mère va bien? | ta mere | fils de ta tante | la fille de ma tante | fils de paysan | viande | violon
violet | violer | emmener | boules | boucherie | bouche | ferme la porte | ferme ta porte | porc | c'est du porc | échiquier | bougie
sodium | pornic | partout | tapis | tapisserie | foutaise | arctan tg | cos sin tg | TDC | class at the assembly | I passed the assessment | as soon as
but | butter | button | buttons | bass | pass | grass | glass | brass | assign | assassin | assistant
cockpit | cocktail | peacock | dickens | shiitake | shift | shirt | fuchsia | country | count | scunthorpe | therapist
grape | hello | shell | analysis | analog | canal | sextant | sussex | essex | sixty | title | titan
titanic | boost | boot | bobs | bob | moose | moss | hostel | host | hoe | shoes | horn
hornet | organism | organize | peninsula | pen is red | pennies | spice | spicy | spider | pakistan | pakistani | japan
nip | kick your ball | suck | sucks | that sucks | succeed | success | rapper | raping? | kill the enemy | i kill you in this game | go to bed
go diet | you are good | goodie | cracker | cook | cooks | cool | raccoon | tycoon | cocoon | the dogs bite | a b c d
x y z | n i k o n | CS 101 b2 k7 | 7 8 9 | C4 | s4 | as4 | a4 | mp4 | 3D | f1 | GG wp
f u | see u | u r | con permiso | vamos con amigo | papa | Putin | pizza | pasta | casa | carambola | cazorla
kurt | kurdish | nutella | nutrition | nature | arsenal | arsenic | arsene | marschall | wichita | hurry | hurricane
fixe | fichier | fiche | ficus | figue | figaro | figure | kosmos | tangente tg(x) | la chatte | سهلة القسم | نروح للقسم`.split(/[|\n]/).map(t => t.trim()).filter(Boolean);

const covered = (t: string) => mask(t).replace(/[*\s.\-_]/g, '') == '';
describe('the list of bad words', () => {
  it('leaves ordinary words, names and towns alone', () => { expect(FINE.length).toBeGreaterThan(400); for (const t of FINE) expect(mask(t), t).toBe(t); expect(Object.keys(RESIDENCES)).toHaveLength(6); });
  it('knows Darija however it is spelled', () => { for (const t of ['9a7ba', 'Qahba', 'KA7BAA', 'ya9a7ba'.slice(2), 'weld el 9a7ba', 'wlid lka7ba', 'nik yemmak', 'n i k m o k', 'nikomok', 'yen3al dinek', 'yn3el'.replace('e', 'a') + ' dinmok', 'yel3an waldik', 'zebbi', 'ZEBI', 'zeb.bi', 't9awed', 'tqawed', 'm3aras', '3attay', 'charmouta', 'sharmota', 'ya kelb', 'ya 7mar', 'weld zna']) expect(covered(t), `${t}: ${mask(t)}`).toBe(true); });
  it('knows Arabic letters, also with signs, lines and other keyboards', () => { for (const t of ['القحبة', 'ڨحبة', 'ولد القحبة', 'نيك يماك', 'نـيـك', 'يا كلب', 'ينعل والديك', 'يلعن دينك', 'كسمك', 'والزامل', 'ق ح ب ة', 'يا ولد الحرام'.slice(3)]) expect(covered(t), `${t}: ${mask(t)}`).toBe(true); });
  it('knows the other languages', () => { for (const t of ['fils de pute', 'Nique ta mère', 'ENCULÉ', 'ta gueule', 'gros con', 'sale arabe', 'va te faire foutre', 'f.u.c.k', 'fu-ck', 'fuck', 'a$$hole', 'sh1t', 'kys', 'hijo de puta', 'vaffanculo', 'Arschloch', 'Scheiße', 'filho da puta', 'orospu çocuğu'.slice(0, 6), 'siktir', 'сука', 'blyat', 'kurwa', 'taqehbet', 'mmis n teqjunt']) expect(covered(t), `${t}: ${mask(t)}`).toBe(true); });
  it('covers the finger, and a Russian letter in a Latin word', () => { expect(mask('hi 🖕🏽')).toBe('hi *'); expect(mask('fuсk')).toBe('****'); });
  it('covers only the bad part', () => expect(mask('ya kho rak ka7ba, aya saha')).toBe('ya kho rak *****, aya saha'));
  it('is big, and quick', () => {
    expect(Object.values(SPELLINGS).flat().length).toBeGreaterThan(8000);
    const t = performance.now();
    for (let i = 0; i < 500; i++) mask(FINE[i % FINE.length].repeat(4).slice(0, 160));
    expect(performance.now() - t).toBeLessThan(1000);
  });
});
