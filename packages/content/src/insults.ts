/* Words that players must not send to each other. They are covered with stars, and whoever writes one gets a warning: see respect.ts.
 * Rude words have to be written out here, or they could not be found. Nothing of this file reaches a phone.
 *
 * To add a word, put it in the list of its language, between two commas:
 *   word        the whole word. Case, accents, vowel signs and repeated letters do not matter; @ 4 $ 0 1 are read as a a s o i
 *   word*       also every longer word that begins like this
 *   word!       repeated letters do matter: ass! is not "as", baise! is not "baisse"
 *   two words   one after the other, or written together
 *   (a|e|)      one of these, or nothing: every combination counts
 * Arabic: also with و ب ل ف ك and ال in front. Darija in Latin letters: 7 = h, 9 = q = k, 3 = a, 5 = kh, 8 = h, ou = u, sh = ch, y = i.
 *
 * Leave out: words that are also ordinary words or names in one of our languages (French "con" is Spanish "with", "bite" is English, Tizi is a town),
 * and mild teasing. `tests/unit/insults.test.ts` must still pass. */
export const INSULT_LISTS: Record<string, string> = {
  /** Spelled as it sounds, so these are compared by sound. */
  darija: `
    (k|g)(a|e)hba, (k|g)(a|e)hbat, (k|g)(a|e)hbet, l(k|g)(a|e)hba, el(k|g)(a|e)hba, guehba,
    (w|ou)(e|)ld (el|l|)(k|g)(a|e)hba, (w|ou)l(i|a)d (el|l|)(k|g)(a|e)hba, b(e|i|)nt (el|l|)(k|g)(a|e)hba,
    (w|ou)(e|)ld (el|l|)(zna|zina|hram|haram|hmar|kelb|kalb|klab|hallouf|zebi|zamel), (w|ou)l(i|a)d (el|l|)(zna|zina|hram|haram|kelb|kalb|klab|hallouf|zebi|zamel), b(e|i|)nt (el|l|)(zna|zina|hram|haram|kelb|kalb|klab),
    zeb, zebi, zeby, zebk, zebek, zebo, zebou, zebour, zob, zobi, zobek, zobk, zb, zbi, zbk, zebbo, zebna, zebkom, zebhom, zebe, azebi, lzeb, ezeb,
    nik, nikek, nikak, nikou, nikouk, nikouh, nikouha, nikouhom, nikha, nikhom, nikkom, niktek, niktk, niktha, niktou, nikthom, niktlek, nikni, nikoni, n(a|)nik(ek|ak|ou|ha|hom|kom|), ynik, yenik, ynikek, ynikak, yniko, ynikou, ynikha, ynikhom, ynikna, tnik, tnikek, tnikou,
    tnak, tnaket, tnakti, yetnak, itnak, ytnak, tetnak, titnak, metnak, metnaka, metnakin, mtnaka, motanaka, nayek, niyak, nyaka, niyaka, nayka,
    mn(a|)y(a|e|ou)k, man(y|i)ouk, mniouk, mniok, mnaik, mnayka, manyouka, mnyouka,
    nik (ta |)(mok|mouk|omok|oumok|ommok|mek|mk|yemak|ymak|imak|yamak|yemmak|mma|yema|yemma|khtek|okhtek|oukhtek|khtk|rabek|rabk|rab|dinek|dink|din|dine|babak|bouk|baba|waldik|walidik|jedek|jed|rouhek|rohek|klab|hadak),
    nikom(o|e|)k, nikoumouk, nikmouk, nik lmok,
    z(a|)mel, zaml, zamla, zwamel, zouamel, zawamel, zamlin, zwaml, zoumel,
    t(a|e)7an, tahan, tahana, tahanin, t7ana, mib(ou|o|u)n, mibouna, maybouna, maaboun, moboun,
    ch(a|e|)rm(ou|o)t*, chlaka, chleka, chlaket, charamit, chramit,
    khra, khara, khraya, khrya, khrak, khrakom, (kol|koul|kouli|kel|takol|takoul) khra, khra (fik|alik|3lik|aalik),
    t(a|e|)rm(a|et|tek|tk|ti) (fik|ek|), termtek, termtk, tarmtek, tizek, tizk, tizak, tizha, lhas (terma|tizi|zebi|kess),
    (k|g)(a|e|)lawi, (k|g)(a|e|)laoui, klawek, klawik, kalwa, klaouik, glawek, krarez, krarzek, bz(a|)zel, bzazl, bezoula, bzoula, bzoul, bzaz, bzazek, bezazel,
    k(o|ou|e|)s (o|ou|e|i|a|)m(a|e|o|)k, k(o|ou)s (o|ou|)kht(a|e|)k, kosomok, kosomak, kosomek, kossomk, kosomk, ksomk, kosemk, kosek, kosak, kossek,
    (yen|yn|in|en|n|na|ne|ye|yena|ina|yna|ni)3(a|)l (din|dine|dinek|dink|dinak|dinkom|dinmok|dinomok|dinyemak|dinrabek|rab|rabek|rabk|rabkom|waldik|waldin|waldikom|walidik|walidin|mok|mouk|omok|yemak|bouk|bok|babak|jedek|jed|asl|aslek|bou),
    (yel|yal|yl|il|el|l|la|na|ye|yn)3(a|)n (din|dine|dinek|dink|dinak|dinkom|dinmok|dinomok|dinyemak|dinrabek|rab|rabek|rabk|rabak|rabkom|waldik|waldin|waldikom|walidik|mok|mouk|omok|omak|yemak|bouk|abouk|babak|jedek|jed),
    (naal|nal|inal|yenal|ynal|inaal|yenaal|ynaal) (din|dinek|dink|dinkom|dinmok|rabek|rabk|waldik|walidik|waldin|mok|mouk|yemak|bouk|babak|jedek),
    din (el |l|)(kelb|kalb|klab), din (mok|mouk|omok|yemak|ymak|rabek|rabk|zebi|kahba|babak), dinmok, dinomok, dinyemak, rab (mok|omok|yemak|zebi), rabomok, rabmok,
    (t|n|y|i|)(k|g)(a|)wed, k(a|)wdi, t(k|g)(a|)wdi, k(a|)wdo, t(k|g)(a|)wdo, k(a|)wd, tkawd, tgawd, mkawed, mgawed, mkawda, mgawda, mkawdin, tkouwed, (k|g)aouad, (k|g)awad, gouad, kawadin, gawadin, tkaoued, gaoued, kaoued,
    n7wik, n7wi, n7wih, n7wiha, n7wikom, nahwik, nahwiha, nehwik, yahwik, ya7wi, ta7wi, mahwi, mahwiya, mahwia, mahwiyin, (nhwi|nahwi|yahwi|yhwi|nehwi) (mok|mouk|omok|yemak|khtek|mmok),
    hallouf, halouf, halloufa, hlalef, hluf, khanzir, khenzir, khnazer, khanzira, fahcha, fahicha, fahisha, fa7icha, fwahech, dayoth, dayout, dayouth, dayoutha, mokhanath, mkhanet, mkhanath, moukhanath, mokhanat, khawal, khawalat, louti, lwatiya,
    mo3aras, mou3aras, kahlouch, kahloucha, khalouch, kahalcha,
    y(a|a |)(kelb|kalb|kelba|kalba|klab|hmar|hmara|hmir|bhim|bhima|bhayem|bghel|baghl|begra|bagra|hayawan|hayawana|jifa|khamej|khamja|khomaj|khanez|khenza|rkhis|rkhissa|rekhissa|zebala|zbel|safel|safla|ha9ir|hakir|hakira|waskha|weskha|wsekh|mseteh),
    rkhissa, rkhisa, rekhissa, ha9ira, tfou (3lik|alik|aalik|3likom|alikom|3la wejhek), safel, safla, kalb (ibn|ben|wld) kalb, wa7d lkalb`,
  /** Darija that would sound like an innocent word when written by sound. */
  darijaExact: `
    k7ba, 97ba, 9hba, q7ba, qhba, g7ba, k7ab, 97ab, 9hab, q7ab, g7ab, k7eb, 97eb, k7bat, 97bat, 9hbat, kh7ba, 5ra, 5raya, 5awal, 5anzir, 5enzir,
    3atay, 3attay, 3etay, 3taya, 3attaya, 3tay, t7an, 7atay, 7attay, 9wd, t9wd, t9wdi, 9ewed, t9ewed, 9od, t9od, 9lawi, 9lwa, 9laoui, 9lawik,
    nkmk, nkmok, nk mk, nkomk, n9mk, n9mok, ksmk, ksmak, ksm, kssmk, ksomk, zbr, zbri, zpi, zeppi, zebbii, zbbi, z3bi, zibi, zibbi, zaby, m3ars, m3aras, mo3ars, mnyk, tnk, 7allouf, 7alouf, 7louf`,
  arabic: `
    قحبة, قحب, قحاب, قحبات, قحيبة, قحوبة, قحبتك, قحبون, قاحبة, كحبة, كحاب, قهبة,
    (ولد|ولاد|اولاد|وليد|ولدات|ابن|بن|ابناء|بنت|بنات|ابنة) (ال|)(قحبة|قحاب|حرام|زنا|زنى|زانية|كلب|كلبة|كلاب|عاهرة|عاهرات|شرموطة|شراميط|متناكة|منيوكة|وسخة|خنزير|حمار|حلوف|زامل|زبي|عرص|فاجرة|ساقطة|كحبة),
    زب, زبي, زبك, زبكم, زبهم, زبه, زبو, زبها, زوب, زوبي, زوبك, زبر, زبري, زبرك, زبوبة, زبوب, ازبي, زبيي, ز ب ي,
    نيك, نيكك, نيكو, نيكوه, نيكوها, نيكوهم, نيكوك, نيكها, نيكه, نيكهم, نيكني, نيكوني, انيك, انيكك, انيكها, ننيك, ننيكك, ننيكو, ننيكها, نيكتك, ينيك, ينيكك, ينيكو, ينيكها, ينيكوك, تنيك, تنيكها, تنيكو, نيكت, هنيكك, هنيك, حنيكك, بنيكك, بنيك, سانيكك,
    تناك, اتناك, تتناك, يتناك, تناكت, تناكي, تناكو, متناك, متناكة, متناكين, مناك, نياك, نياكة, نياكين, منيك, منيكة, منيوك, منيوكة, منيوكين, منيوكات, منايك, مناييك, منياك, منيكين,
    (نيك|انيك|ننيك|ينيك|نكت|ناك|نيكو|تنيك|نك) (ا|)(مك|م|ماك|يماك|يماه|يمات|ميمتك|ختك|خوك|امه|امها|اختك|اختو|ربك|رب|دينك|دين|باباك|بوك|ابوك|عرضك|والديك|طيزك|كسك|الكلب|شرفك|جدك|راسك|مو),
    نيكمك, نيكامك, نيكيماك, نكمك, نكامك, نيكمو,
    زامل, زوامل, زاملة, زويمل, زاملين, طحان, طحانة, طحاحنة, طحانين, ميبون, ميبونة, مبون, مبونة, مايبون, ميابن, عطاي, عطايين, قواد, قوادة, قوادين, قاوود, قواويد, (روح|روحي|روحو|سير|سيري|برا) (تقود|تقودي|تقودو|قود|قودي|تتقود), قود (عليا|عليه|منا|من هنا), قودو (عليا|من هنا), تقود (عليا|من هنا),
    شرموط*, شراميط, شرمط*, متشرمط*, شلكة, شلاكة, شلك, عاهرة, عاهرات, عواهر, عاهر, داعرة, داعرات, داعر, فاجرة, فاجرات, مومس, مومسات, فحشاء, فاحشة, فواحش, زانية, زواني, بنت الليل,
    كس, كسك, كسها, كسكم, كسي, كسختك, كساختك, كسمك, كسمكم, كسامك, كسم, كسمه, كسمها, كسمين, كسمكو, اكساس, كس (ا|)(مك|م|مه|مها|مكم|مهم|ختك|خت|خته|اختك|اخت|امك|يماك|ربك),
    طيز, طيزك, طيزي, طيزها, طيزه, طيزو, اطياز, ترمة, ترمتك, ترمتها, ترمتي, ترايم, سوتك, قلاوي, قلاوك, قلاويك, قلاوين, قلاويه, قلوتك, قراوي, قلوة, بزاز, بزازل, بزازلها, بزول, بزولة, بزازك, بزازها, بيضاني, (مص|لحس|الحس|مصي|تمص|يمص|تلحس|يلحس) (لي|)(زبي|زب|طيزي|ترمة|كس|كسي|طيز), مصاص زب, مصاصة زب, لحاس, لحاسة, لحاسين,
    خرا, خراء, خرى, خرية, خراي, خرايا, خريان, خراك, (كول|كل|كولي|كلي|تاكل|ياكل|كولو) خرا, خرا (عليك|فيك|عليكم),
    (ينعل|نعل|انعل|ينعلن|ينعن|نعن|يلعن|لعن|العن|نلعن|الله يلعن|الله ينعل|ينلعن|ملعون) (ابو |)(دين|دينك|دينكم|دينه|دينو|دينها|دينمك|دينامك|ربك|رب|ربكم|ربه|والديك|والديكم|والدين|والديه|الوالدين|امك|امكم|مك|يماك|يمات|بوك|ابوك|ابوكم|باباك|جدك|جد|شرفك|سلسلتك|سلسفيلك|اصلك|عرضك|ميمتك),
    دين (امك|مك|يماك|ربك|الكلب|كلب|القحبة|زبي|بوك|باباك|ميمتك), رب (امك|مك|يماك|الكلب|زبي|القحبة), دينمك, ربمك,
    (يا |)(حلوف|حلوفة|حلاليف|سافل|سافلة|سفلة|حقير|حقيرة|حقيرين|منحط|منحطة|منحطين|نذل|انذال|ديوث|ديوثة|دياييث|دياثة|مخنث|مخنثة|مخنثين|مخانيث|خنيث|لوطي|لوطية|لواطي|خول|خولات|معرص|معرصة|معرصين|عرص|قذر|قذرة),
    يا (كلب|كلبة|كلاب|كليب|حمار|حمارة|حمير|حيوان|حيوانة|حيوانات|خنزير|خنزيرة|خنازير|بغل|بغلة|بقرة|بهيمة|بهايم|بهيم|وسخ|وسخة|وسخين|زبالة|زبل|رخيص|رخيصة|جيفة|خامج|خامجة|خماج|واطي|واطية|شاذ|شاذة|لبوة|حثالة|قمامة|صرصور),
    كلب ابن كلب, كلب بن كلب, كلب ولد كلب, تفو عليك, تفو عليكم, تفو على وجهك, تفوه عليك,
    زنجي, زنجية, زنوج, كحلوش, كحلوشة, كحالش, عبيد سود, يا عبد اسود, (نغتصبك|اغتصبك|ساغتصبك|هغتصبك|نغتصبها), افشخك, هفشخك, نفشخك, مفشوخة, اقتل نفسك, انتحر يا,
    سكس, سيكس, سكسي, بورنو, بورن, اباحي, نيودز, صور عارية, جنسيا معك, ممحونة, ممحون`,
  /** To be read again by somebody who speaks it. */
  tamazight: `
    taqehbet, taqahbet, taqahbets, takahbet, thaqahbet, thakahbet, thaqahvets, thakahvets, thakahvet, taqehbett, tiqehbin, tiqahbin, tikahbin, thiqahbin, thikahvin,
    (a |)(mmis|emmis|ammis|amis|mmi|mis|yelis|yellis|illis) (n |en |)(teqjunt|taqjunt|teqjount|taqjount|takjount|tekjount|teqcict|taqehbet|taqahbet|takahbet|thakahbet|thaqahvets|lehram|lahram|lhram|uqjun|weqjun),
    aheccun, ahetchoun, ahechoun, ahachoun, ahecun, taheccunt, tahetchount, iheccan, ihetchan, aqerqur, aqarqour, akarkour, aqerqour, axuzzid, akhouzidh, abbuc, ibbucen, ibouchen, aqewwad, akawad, aqawad, azamel, azamel, tazamelt, izumal, atehhan, atahan, ataḥan,
    (ak|akem|am|a k|kem|a kem) (yenaal|yen3el|yin3el|yen3al|in3al|inaal|yenεel) (rebbi|yemmak|yemma k|babak|baba k|ddin|din|ddinik|dinik|waldik), din (n |)(yemmak|babak|rebbik),
    ⵜⴰⵇⵃⴱⵜ, ⵜⵉⵇⵃⴱⵉⵏ, ⴰⵃⵛⵛⵓⵏ`,
  french: `
    pute, putes, putain*, ptain, putin de, ptn, puterie, puteri, pûte, petasse*, poufiasse*, pouffe!, pouffes!, salope*, salop, salops, slp, salaud*, garce, garces, grognasse*, conasse*, connasse*, connard*, conard*, conar, conars, connar, conne!, connes!,
    (sale|gros|pauvre|petit|quel|vrai|espece de|bande de|tete de|jeune|vieux|t es|tes|t as l air|il est|trop|ce|un) (con|cons) (de merde|)!, gros cons, con de (ta|ton|mes|merde|chien), a la con,
    encul*, enkul*, ancul*, enqul*, emcul*, enfoir*, batard*, btard, btrd, baatar, nique, niquer, niquez, niquee, niques, niquent, niquait, niker, nike ta mere, nike ta race, niqueur, niqueurs, (nique|niquer|nik|niké|niquez|niqu|nq) (ta |tes |sa |vos |votre |leur |la |ton |les )(mere|meres|race|races|soeur|sœur|grand mere|pere|mort|morts|daronne|famille|reum|tante|mer|police), niktamere, niktarace, nikzebi, ntm, fdp, fdps, vtff, vtf, ftg,
    fil(s|le|les|) de (pute|putes|putain|chien|chienne|batard), enfant de putain, (ta|sa|votre) mere (la |cette |est une |une |c est une )(pute|salope|chienne|putain|grosse), ta race, ta reum, ta daronne la,
    (va|vas|aller|allez) (te|vous) faire (foutre|enculer|mettre|baiser|voir ailleurs)*, va te faire, va chier, allez chier, foutre, va mourir, va crever, creve (salope|batard|connard|sale|toi), va te pendre, va te suicider, suicide toi,
    (ferme|fermez|fermes) (ta|vos|votre) (gueule|gueules|bouche), ta gueule, vos gueules, tagueule, taggle, ta gle,
    baise!, baises!, baiser!, baisee!, baisez!, baisable!, baise (ta|moi|la|les|ton)!, je (te|la|les) baise!, (une|ma|ta|sa|de|grosse|petite|des|ses|en) (bite|bites|bitte|bittes|teub|teubs|chatte|chattes|zob), biteux, suce!, suces!, sucez!, suceur*, suceuse*, sucer (moi|ma|la|des|ta|une), sucemoi, suce moi, teub, teubs, teube, chibre, couille*, casse couille*, cassecouille*, burnes, branleur*, branleuse*, branlette*, branler, branle, branles, branlez, pipe (a|aux) (putes|10)*, turlute, turluter, gorge profonde, levrette, partouz*, ejacul*, sodomi*, sodomie, nichon*, nibard*, roploplo*, zizi,
    merde*, merdique*, merdier*, merdi, merdeu*, mrd, emmerd*, demerdard, grosse merde, sous merde, chier, chie, chiez, chieur*, chieuse*, chiasse*, chiotte*, (fait|fais|font|faire) chier, caca boudin,
    (trou|trous) (du|de|d) cul, trouduc*, trou de balle, (ton|mon|son|gros|leche|le|au|petit|du|de|sale|dans ton|dans le) cul, lechecul*, leche botte*, culé,
    pede, pedes, pedé de, pederaste*, (sale|gros|un|espece de|bande de|petit|vieux|de|tous des|vrai) (pd|pds|pedale|pedales|gay|gays|lesbienne), tarlouz*, tarlouse*, tapette!, tapettes!, tafiole*, tantouz*, tantouse*, gouine*, fiotte, fiottes, folasse,
    negre, negres, negresse*, negro, negros, bougnoul*, bicot, bicots, youpin*, crouille*, bamboula*, chintok*, chinetoque*, niakoue*, bounioul*, melanoderme, sale (arabe|arabes|noir|noire|noirs|blanc|blanche|juif|juive|kabyle|kabyles|race|races|beur|bledard|negre|algerien|algerienne|marocain|marocaine|tunisien|africain|chinois|renoi|rebeu|musulman|musulmane|chretien),
    (sale|gros|grosse|espece de|bande de|petite) (porc|porcs|porcasse|truie|chien|chienne|chiennes|chiens|vache|thon|cochon|cochonne|rat|ordure|dechet|dechets|clochard|mongol|mongole|mongolien|trisomique|handicape|handicapee|debile|merdeux|pouffe|catin|trainee|boudin), raclure de*, mongolito, gogole, attarde mental, attardee mentale, triso, trizo,
    porno*, sexe anal, (je vais te|je te|te|va te faire) (violer|viole|defoncer le cul|demonter le cul)`,
  english: `
    fuck*, fuk, fuks, fuking, fukin, fuker*, fuc, fucc!, fck*, fcuk*, fvck*, phuck*, phuk, phuking, phuked, fuq, fux, effing, motherfuck*, motherfuk*, muthafuck*, mutherfuck*, mothafuck*, mfer*, mf, mfs, mofo, mofos, clusterfuck*, stfu, gtfo, gfys, kys, kms bitch, shut the fuck up, shut ur (bitch|dumb) ass up,
    bitch*, biatch*, biotch*, btch, btches, beyotch, bich, biches ass, bitchass*, son of a bitch, sonofabitch, basterd*, bastard*,
    ass!, asses!, asshole*, ashole, assholes, asshat*!, asswipe*, assface*, assclown*, assfuck*, arse, arses, arsehole*, jackass*, dumbass*, dumass*!, dumbfuck*, smartass*, lardass*, fatass*, kick your ass, kiss my ass, (your|my|ur|his|her|big|fat|dumb|bitch) ass!,
    shit, shits, shitt, shity, shiting, shite, sh1t, shitter, shittier, shithead*, shithole*, shitface*, shitbag*, shitass*, shitbird*, shitshow, bullshit*, bulshit*, horseshit*, dogshit*, batshit*, dipshit*, apeshit, chickenshit*, piece of shit, piece of crap, pos bitch,
    cunt*, cnt, whore*, whoring, manwhore*, slut*, skank*, hoes, hoe ass, thot, thots, trollop, hooker, hookers,
    dick, dicks, dickhead*, dickface*, dickwad*, dickless*, dick (pic|pics), cock, cocks, cok sucker, cockhead*, cocksuck*, cock suck*, suck (my|a|his|ur|your|this|deez) (dick|cock|balls|nuts|ass|toes|d)!, suck (me|it|deez), deez nuts, prick, pricks, knobhead*, bellend*, pussy, pussies, pusi, pussys, punani, twat*, minge, clit, clits, penis, penises, schlong, boner!, boners!, ballsack*, ball sack, nutsack*, butthole*, buttfuck*, buttplug*, butt plug, anal sex,
    wank*, bollock*, bugger off, bloody hell you, blowjob*, blow job*, blowie, handjob*, hand job*, footjob*, rimjob*, rim job, jerk off, jerking off, jack off, jacking off, jizz, jiz, cumshot*, cumslut*, cumming!, cum (on|in) (my|your|me|you|her|his), creampie*, bukkake, dildo*, fleshlight, strapon, strap on dildo, deepthroat*, deep throat, gangbang*, gang bang*, threesome*, foursome, masturbat*, orgasm*, orgy, orgies, ejaculat*, milf, milfs, gilf, hentai, porn*, pornhub, xvideos, xhamster, xnxx, onlyfans, upskirt, camslut*, camwhore*, bdsm, femdom, fellatio, cunnilingus, nympho*, horny, horney, boobs!, boobies!, boob!, tits, titties, titty, titi fuck, tittyfuck*, nudes, send nudes, (send|show) (me |)(nudes|boobs|tits|ass|pussy), sexting, sexy (bitch|ass|time), (wanna|want to|lets|let s) (fuck|have sex|sex), have sex with (me|you|her|him),
    nigger*!, niggers!, nigga*!, niga, nigas, niggah*, nigguh, nigglet, nig nog, n word pass, negroid*, coon!, coons!, jigaboo*, porch monkey*, sand nigger*, chink, chinks, gook!, gooks!, spic, spics, wetback*, beaner, beaners, kike, kikes, hymie, paki, pakis, raghead*, towelhead*, towel head*, camel jockey*, camel fucker*, goat fucker*, goatfuck*, gypo, pikey*, honky, honkey, cracker ass, redneck ass, zipperhead*, slant eye*, slanteye*, white trash, terrorist muslim,
    fag, fags, faggot*!, fagot ass, faggy, fagget*, dyke, dykes, tranny, trannies, shemale*, ladyboy*, poofter*, homo ass, no homo fag, lesbo, lesbos, batty boy,
    retarded, ur retarded, libtard*, fucktard*, spastic, spaz, mongoloid, scumbag*, scum bag, douchebag*, douche bag*, dirtbag, pedo, pedos, pedophile*, paedo*, pedobear, (rape|raping) (you|her|him|them), i will rape,
    kill (yourself|urself|yourselves|your self), neck yourself, hang yourself, go die!, drop dead, hope you die, slit your (wrist|wrists|throat)`,
  spanish: `
    puta, putas, puto, putos, putada, putadas, putita*, putito, puton, putero, hijoputa*, hijaputa*, hijueputa*, hijodeputa, hij(o|a|os) de (puta|perra|la chingada|su puta madre), jueputa*, (tu|su|la) puta (madre|vida|mierda), de puta madre, (me cago en|cago en) (tu|la|dios|todo)*, mierda*, mierdoso, gilipolla*, jilipolla*, pendejo*, pendeja*, pendejada*, cabron*, cabrona*, joder, jodete, jodido, jodida, jodanse, jodan, follar, follarte, follame, follada, follador, chinga, chingar, chingada*, chingado*, chingas, chingate, chingon, verga, vergas, a la verga, maricon*, marica, maricas, mariquita de mierda, culero*, culiao*, culiado*, culicagado, cojones, cojonudo, carajo, vete al carajo, mamon de, mamaguevo*, mamahuevo*, mamabicho*, mamada, mamadas, chupame (la|el), chupapolla*, chupapija*, soplapolla*, huevon*, guevon*, webon*, weon culiao, conchetumare, conchatumadre, conchesumadre, concha (de tu|tu|de su) madre, ctm, hdp, hp malparido, malparido*, malparida*, gonorrea, sudaca*, panchito de mierda, zorra de mierda, perra de mierda, coño de (tu|la) madre, pinche (puta|puto|pendejo|culero|cabron)`,
  italian: `
    cazzo!, cazzi!, cazzata!, cazzate!, cazzone!, cazzoni!, cazzuto!, incazzat*!, vaffanculo*, affanculo*, fanculo*, vafanculo, stronz*, puttana*, puttane, puttanata, puttaniere, figli(o|a) di (puttana|troia|una puttana|una mignotta), mignotta*, mignotte, zoccola, zoccole, baldracca, bagascia, sgualdrina, coglion*, rincoglionit*, minchia, minchione, merda, merde, merdoso, merdosa, pezzo di merda, testa di (cazzo|minchia), rottinculo, rotto in culo, (nel|in|ti rompo il|ti spacco il) culo, culattone*, ricchione*, frocio, froci, finocchio di merda, terrone di merda, succhia (mi il |il |)(cazzo), succhiacazzi, pompinar*, pompino, pompini, bocchinar*, bocchino, sborra*, scopare, scopata, trombare, chiavare, fica, fighetta, figa, porco dio, porca (puttana|troia|madonna), dio (cane|porco), porcodio, diocane, bastardi`,
  german: `
    scheiss*, scheiße*, scheisse*, scheis, arsch, arschloch*, arschlöcher*, arschgeige*, arschficker*, arschgesicht*, arschkriecher*, leck mich am arsch, fotze*, fotzen*, votze*, hurensohn*, hurensöhne*, huso, hure, huren, nutte, nutten, nuttensohn, schlampe*, flittchen, wichser*, wichsen, wichse, wixer, wixxer, wixxen, fick, ficken, ficker, fickt, ficke, fickst, fickfehler, gefickt, verfickt*, fick dich, missgeburt*, schwuchtel*, schwanzlutscher*, kanake*, kanacke*, neger, negern, kameltreiber, ziegenficker, spast, spasti, spasten, drecksau, dreckschwein, drecksack, drecksvieh, miststück, pimmel, titten, verpiss*, piss dich, halt (die|deine|dein) (fresse|maul|schnauze), halts maul, fresse halten, wichskopf, hackfresse, bastarde, bring dich um`,
  portuguese: `
    caralho*, krl, carai porra, porra, porras, foda, fodas, fodase, foda se, fodasse, fodido*, fodida*, foder!, fuder, fodeu, fudeu, vai (te foder|se foder|se fuder|tomar no cu|a merda|pro caralho), vsf, tnc, vtnc, buceta*, boceta*, xoxota*, xereca*, cuzao, cuzudo, cusao, viado*, viadinho*, viadao, veado de merda, arrombado*, arrombada*, filh(o|a|os) da (puta|mae puta), fdputa, puta que pariu, puta que te pariu, pqp, putaria, putinha*, piranha de merda, vagabunda*, vadia, vadias, paneleiro*, cabrao, cabroes, merdinha, bosta, bostas, desgracad(o|a), corno manso, punheta*, punheteiro*, boquete*, chupa (meu|minha) (pau|piroca|rola), piroca*, otario de merda, macaco de merda`,
  turkish: `
    orospu*, oruspu*, orosbu*, orosp, oc evladi, siktir*, siktir git, sikerim, sikeyim, sikecem, sikicem, sikiyim, sikim, sikimi, sikime, sikimde, sikik*, sikko, sikmek, sikismek, siktigim*, siktimin, amk, amq, amina (koyayim|koyim|koyum|koydugum|koyarim|koyayım|koydumun)*, aminakoyim*, aminakoyayim*, aminako*, amcik*, amcığ*, amcig*, anani (sikeyim|sikerim|avradini)*, ananı (sikeyim|sikerim)*, got (veren|lalesi|oglani), gotveren*, gotlek, yarrak*, yarak, yaraği, yarragi, tasak, tasakli, pezevenk*, pezeveng*, ibne*, kahpe*, kahbe, kaltak*, serefsiz*, pust, puşt, gavat*, kavat*, surtuk*, fahise*, yavsak*, dalyarak*, it oglu it, piç kurusu, pic kurusu, got herif`,
  /** In their own letters and in Latin ones. */
  russian: `
    хуй*, хуе*, хуи*, хуя*, хую*, нахуй*, нахуя*, нахер, похуй*, похую*, охуе*, охуи*, ахуе*, дохуя*, нихуя*, хуесос*, хер, хером, херня, пизд*, пезд*, распизд*, спизд*, отпизд*, припизд*, ебать*, ебат*, ебан*, ебал*, ебаш*, ебло, еблан*, ебну*, ебуч*, ебу, ебет, ебут, еби, ебись, заеб*, уеб*, наеб*, выеб*, отъеб*, проеб*, поеб*, доеб*, долбоеб*, долбаеб*, разъеб*, объеб*, съеб*, еб твою мать, твою мать, мать твою, бляд*, блят*, бля, блеат, блядь, сука, суки, суке, суку, сучка*, сучар*, сучий, мудак*, мудач*, мудил*, мудозвон*, пидор*, пидар*, пидр*, педик*, педрил*, гомик*, гандон*, гондон*, шлюх*, шалав*, проститутк*, залуп*, манда, мандавош*, гнида, гниды, мразь, мрази, ублюд*, выродок*, выблядок*, дроч*, жопа, жопу, жопе, жопы, говно*, говня*, дерьмо*, срать, насрать, засран*, хохол, хохлы, чурка, чурки, черножоп*, хач, хачи, жид, жиды,
    suka blyat, cyka, cyka blyat, blyat*, blyad*, bliat*, bljad*, blyadina, pizda, pizdec*, pizdets*, pizdetz, pizdet, pizdu, pizdun, nahui, nahuy, nahuj, na huy, na hui, idi na (hui|huy|xuy|hui blyat), xuy, xyu, xui, huylo, huilo, khuy, khuylo, xuilo, pohuy, pohui, ohuel, ohuet, yob (tvoyu|tvoju|tvou) mat, eb tvoyu mat, yoban*, eban*ny, ebany, ebanyy, yebat, ebat, ebalo, zaebal*, zaebis*, dolboeb*, dolbaeb*, dolboyob*, pidor*, pidoras*, pidaras*, pidar, pidrila, mudak*, mudila, gandon, gondon, shlyuha, shluha, zalupa, govno, mraz, ublyudok`,
  /** Only the strongest of each. Polish, Dutch, Romanian, Serbian and Croatian, Albanian, Greek, Hindi and Urdu, Indonesian, Tagalog, Korean, Swedish, Finnish, Hungarian. */
  others: `
    kurwa*, kurwy, kurwo, kurwie, skurwysyn*, skurwiel*, wkurw*, pierdol*, spierdalaj*, wypierdalaj*, zajebist*, jebac, jebany, jebana, jebane, zjeb, pojeb*, pizdo, chuj, chuja, chujowy, chujem, ciota, cioty, szmato, dziwko, dziwka, suko jebana,
    kankerlijer*, kankerhoer*, kankermongool*, kutwijf*, klootzak*, klootviool, godverdomme*, hoerenzoon*, hoeren, tyfushoer*, tering (hoer|lijer), teringlijer*, mierenneuker*, neuken, neuk je moeder, kut moeder, flikker op, sodemieter op, lul de behanger,
    pula mea, pizda matii, pizda ma tii, muie, futu ti, futut, futu ti (pizda|mortii) (matii|ma tii|), sugi pula, coaie, bulangiu,
    jebem ti*, jebote*, jebiga, jebeni, picka, picko, pička, pičko, pickica, kurac, kurcu, kurvo, kurva, kurvin sin, u picku materinu, supak,
    te qifsha*, qifsha, qir, pidhi, pidh, kurve, kurva e nanes, byth qir, robqir,
    μαλακα*, μαλακισ*, γαμωτο, γαμησ*, γαμω*, πουτανα*, πουτσ*, μουνι*, αρχιδ*, malaka, malakas, gamoto, gamisou, poutana, mouni, arxidi*,
    madarchod*, maderchod*, madarchood, behenchod*, bhenchod*, benchod*, behnchod*, bhen chod, bhosdi*, bhosdike, bhosda, bsdk, chutiya*, chutiye, chutiyapa, chutmarike, gaand, gandu, gaandu, gand mara, lavda, lavde, lodu, lawde, randi ki*, randwa, harami ki aulad, haramzada*, haramzadi, kutti ka, kutte ka, kutte kamine, teri maa ki*, teri ma ki, tmkc, tmkb, bhadwa, bhadwe,
    kontol*, memek*, ngentot*, entot, bangsat, jancok, jancuk, asu lu, babi lo, pepek, pukimak, puki mak, lancau, perek,
    putangina*, putang ina*, puta ng ina, tangina*, tang ina*, kingina, pakyu, pakshet, gago ka, bobo ka, ulol, kantot*, kantutan, hindot, titi mo, puke mo, pokpok,
    씨발*, 시발*, 씨팔*, 씹*, 병신*, 개새끼*, 좆*, 지랄*, 미친년*, 창녀*, 보지, 자지, ㅅㅂ, ㅂㅅ, ssibal*, shibal, sibal, byungshin, gaesaekki, gaesekki,
    fittan, kukhuvud, kuksugare, hora din, horunge*, jävla hora, perkele, vittu*, vitun, huora, kusipaa, mulkku, paskiainen,
    kurva anyad, bazdmeg*, baszd meg, basszameg, geci, gecik, faszom, fasz, faszfej, picsaba, köcsög, buzi`,
};

/** Ordinary words and names that would be caught by a list above. Write here what a player tells us was covered by mistake. */
export const ORDINARY = `niger, nigeria, nigerian, nigerians, nigerien, nigerienne, nigeriens, pique nique, pique niques, pic nic, branle bas, pornic`;
