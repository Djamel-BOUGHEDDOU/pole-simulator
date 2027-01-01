# Changelog

## Next

### Added
- Report a name, in the settings while online: choose somebody of everybody here whose name got around the list of bad words. It works like the other reports: three people on two connections, and they are out for ten minutes. The owner sees it in the panel.
- 36 campus bikes instead of 5: at every school, the Library, the restaurant and all six residences.
- A punch or a kick also catches somebody on a bike at full speed, and they fall off. Before, it nearly always missed: the bike was gone when the foot arrived.
- The Simulator shows the way to class: orange arrows on the ground, from where you stand to a free seat in the right room, the same line on the map of ENSIA, and the metres that are left. Outside they lead to the school.
- Fights everywhere, when the owner wants it: a switch in the admin panel opens them outside the ring and closes them again while people play. Everybody is told at once, and the choice survives a restart.
- Knocked out by a player: a card says who did it, their K/D and yours, and you stand up after 3 seconds. No ambulance: it still comes after a guard or a dog. Knock-outs are counted for good, everywhere, and move to the account when Google is linked.
- The floor of the ring is plain again: circles and the word, without the two crossed squares. "In the ring" no longer shows through the list of an organised fight.
- The title has two modes, Arcade and Simulator. The Simulator opens with the first semester of ENSIA: three classes and an exam on the real seats of the school, in five sessions a day, together with whoever sits there. Energy, money and the next class are on the screen, the rest in "My studies". Study at the Library, eat and wash dishes at the university restaurant, sleep in your residence. A button asks everybody what to change in this first version. Somebody in the arcade sees nothing of it. The story of before is "Play alone".
- The rules of the Simulator: energy, money, time, classes, absences, marks, retake, and lessons from older students. The students are kept on the server, where a phone cannot write marks or a diploma, and linking Google moves them to the account.
- The game can be installed on the home screen (progressive web app): its own icon, full screen, opens without the bars of the browser. A button on the title, in the settings and in the online menu, and an invitation after four minutes of play, at most three times ever. iPhones get the three steps, browsers inside Instagram and others are told to open Chrome or Safari.
- A new version always arrives. The page comes from the server every time, kept files change their name with their content, and an app left open asks every five minutes: on the title it updates by itself, in a game a green button waits for a calm moment and keeps the place. Without a connection the last version opens for playing alone.
- The square between the Library and the Auditorium has one exact edge for the picture, the walls and the server. It no longer hangs over the pavement of the ring road, has a wall everywhere except at its stairs, and is flat up to the edge: near it, people used to sink into the paving.
- The drum and the dome of the Auditorium stand in the middle of their base. They were 10 m beside it.
- The inside of ENSIA, by MHND09: entrance, two courts, classrooms, computer lab and amphitheatre, with a floor plan, 58 seats, computers, boards, vending machines, and doors and lights that everybody shares. Protocol 20.
- The camera never goes through a wall. In a room it stops in front of walls, closed doors, balconies and the wall above a door, comes closer when one is behind you, and looks from above in a corner.
- Nurses on bicycles. When both ambulances are busy, one nurse rides to each person who still lies on the ground, gets off, treats them alone and rides on. Up to 8 at once.
- Respect. Bad words in the chat are covered from a list of about 9,000 spellings in Darija (Latin and Arabic letters), Arabic, French, English, Tamazight and a dozen more languages, also when they are disguised. The writer gets a kind warning; the third one in a visit is a break of ten minutes from the online game, and playing alone stays possible. Phones and server need the same version: protocol 17.
- Report somebody with a reason, for what they said in the voice chat in the last five minutes or for a message. Three people on at least two connections, and that player has the same break. Nobody is told who reported. The owner sees reports and breaks in the inspector and can end a break. A new reason is one line in `packages/content/src/respect.ts`.
- A name with a bad word becomes "Student".
- A sky worked out from the air itself (Rayleigh scattering): blue by day, pale at the horizon, orange around a low sun, a long dark blue dusk, stars at night. The light on the campus, the clouds and the fog take their colour from the same sum, so far buildings fade into the sky behind them. On every graphics level.
- The lamps light the night: each one glows, with a cone of light in the air under it and a pool of light on the ground, from dusk to dawn, windows too. Two draws for all the lamps together, on every level, none by day.
- Glass, metal and the paint of cars reflect the sky (PBR materials), on the levels mid and high. The picture they reflect is small and is drawn again as the day goes on.
- Feet find the ground (inverse kinematics): whoever stands on a slope or on a kerb bends one knee and has both soles on the ground. Walking looks as before. For the people near the camera.
- The dogs and the parked cars lean with the ground under them (quaternions), instead of standing level on a slope.
- The two dogs have a coat (shell fur): short on the face and the legs, longer on the chest, the back and the tail, and it lies the way a dog's hair lies. On the levels mid and high, within 40 m of the camera, where single hairs can be told apart: three more draws for a dog, none further away.
- Parked cars have a rounded body (subdivision surface) in place of a folded box: a bonnet that runs down, a cabin that leans in, roof rails, a door post between the side windows. The same number of draws. A car is 912 triangles, 3 648 on the level high.
- The ground is darker where less sky can be seen (ambient occlusion by casting rays): at the foot of walls, in the corners of buildings, in the yards of the residences. Worked out once while the game opens, and painted into the picture of the ground: nothing more to draw afterwards. On every level.
- What crosses the picture when the view turns or the player runs is smeared along its way, as on film (motion blur). The player stays sharp. On the level high only, and not for whoever asked their device for less motion. It is the first thing given up, as soon as there are fewer than 50 frames a second: on a laptop with a weak chip it costs up to 8 ms for each frame.

### Changed
- Every colour goes through a film curve (ACES) on its way to the screen: bright things keep their colour instead of burning to white, and nights are dark without being black. On every level.
- Fewer draws: a bike at its stand is 3 pieces instead of 29, and the soda machines and bins are copies of one model. A view of the esplanade on the lowest level: 222 draws before, 192 now.

- Organised fights in the arena: 1 vs 1, 2 vs 2, 4 vs 4, or everyone against everyone (3 to 8). The first side to win two rounds wins, a round lasts 90 seconds at most, and a coloured circle shows each side. While a fight is on, only its fighters can hit or be hit in the ring and everybody else stays outside. Leaving, or ten seconds without a connection, gives the fight away. Everybody online is told when a fight opens, at most once in four minutes. Protocol 19.
- Scores of the organised fights: wins, losses, knock-outs and K/D, and a board with the best of the week beside the gate. It starts again every Sunday. The same people count three times a day.
- On a computer, Enter presses the button that the game offers: the way to the arena, a fight, a race, Loup-Garou. The mouse turns the camera and could not reach them.
- Settings, from the title, online and alone: graphics (automatic or one of four levels), sounds, FPS. Online the game restarts in the same place.
- Link a Google account to keep the story and the arena scores on any phone, with a place ready for the simulation mode. Only a fingerprint of the number Google gives is kept: no email, name or picture. Signing out and deleting everything are in the settings. It stays hidden until the server has a `GOOGLE_CLIENT_ID`.
- The arena, in a clearing in the north next to the wide road: a ring, three stands, flags, lamps at night and a gate. Online, players can hit each other only inside the ring; the server decides. The punch and kick buttons appear only in the ring. Whoever is knocked out there counts to five and stands up, without an ambulance. The arena is invented, it does not exist on the real campus. Four trees made room. Protocol 18. `FIGHTS=everywhere` on the server brings the old rule back.

### Fixed
- Ordinary words were covered: "Niger", "pique-nique", the French "as".
- A player who is refused, because of an old version or a full campus, is no longer written to the log as a server error.

### Known
- Nobody can check a voice automatically: only reports help there. The Tamazight list has to be read by somebody who speaks it. Whoever clears the browser and also changes name can come back before the break is over.
- The new graphics were tried on one phone only, by hand: the game plays well there, and nothing was measured. Measured on a laptop: low costs the same as before, mid about 1 ms more for each frame on a weak chip, high 2 to 8 ms more there, most of it the motion blur. To compare on a phone: `?q=lite`, `?q=low`, `?q=mid`, `?q=high` at the end of the address.
- Opening the game takes a little longer, for the shade of the ground: 0.2 s more on a laptop slowed down four times (6.2 s before, 6.4 s now).
- Motion blur follows the camera only. A car, a dog or a person that moves by itself is not smeared.
- Rays are cast once, for the shade of the ground. Light that is followed ray by ray in every frame is out of reach of a phone's browser, and is not in the game.

## v0.7.0, 31 December 2026

Games to play together, runs and races, a chat, and three restaurants. The restaurants, the kiosk at night and the new rescue are by mohammed-el-amine-kichah.

### Added
- A green light, a hopping arrow and a sign in front of every main door: this building can be entered, and it waits for somebody to build the inside. Red on the grounds of a residence where you do not live. The Enter button glows when the door opens for you.
- Jerya, a running app on the phone in the game. Start a run or a ride, alone or in a group with friends who stand near you; the server measures time, distance, pace and climb, and draws the way on the map. Its clock runs 6 times faster than a real one, so that paces look like those of real runners while everybody still crosses the campus quickly. Upload it with a title, see what others did, give a bravo, comment, look at each 500 m and at your own sums. Alone it keeps your best times on the phone. What players write can be reported, and the owner removes it in the inspector.
- Loup-Garou with more cards: Voyante, Sorcière, Cupidon and Ancien join the Loups, the Chasseur, the Salvateur and the villagers. The first player who sits down chooses how many people play, from 5 to 12, how many wolves, and which cards. The circle grows and shrinks, and grows by itself when more friends sit down.
- Lookmah, a pink pastry shop on the grass behind ENSCS and ENSTSA. Go in, look at the food, order at the counter, sit at a round table outside, and a waiter brings it. Alone you pay, online it is on the house. Every restaurant is one `restaurant.json`: name, colour, menu and place, no code. See `places/README.md`. Phones and server need the same version: protocol 14.
- Two more restaurants. Karim Jijli is a simple place with loubia, brochettes and roz. شاي تيميمون is a tent of the desert with tea, peanuts, mint and sweets, and a menu in Arabic. A `restaurant.json` can now also choose a style (`shop`, `simple`, `tent`) and how the staff look. After ordering, the chairs next to the door offer Sit, not Enter.
- Two dogs live on the campus: a light shepherd between the residences and the ring road, and a small nervous one on the square. Mostly they are friendly: they follow you, bow, run circles around you. Now and then one growls, barks and runs after you: walk away in time, or it bites. Then it goes to do something else. Alone and online.
- The kiosk closes at night, from 21:00 to 07:00, alone and online. The shutter is down and Senkouchi sleeps on cardboard at the corner, next to a note.
- Four tables with stools near the Loup-Garou circle, to play games together. Whoever sits down first chooses the game and how many people play, the computer takes the free seats, and a friend who loses the connection finds their seat again. Six games: domino, Last Card, ludo, ronda, four in a row and a quiz.
- Chat, an app on the phone: what you write reaches everybody online at once. Ready messages, places to meet with the way to them, Arabic and Latin. New messages show at the edge of the screen while you play, which can be switched off, and the last 50 wait for whoever arrives. Links, phone numbers and insults are covered. Players can hide somebody or report a message, and the owner removes it or stops the writer in the inspector. It is closed for the people in a Loup-Garou match until the match ends.
- Races on foot and by bike: go to the start line on the ring road, choose the course and the laps, alone against the computer or with up to 12 people. Best times are kept, and a finished race can go to Jerya with its place.

### Changed
- The two medics are a man and a woman in white tunics with a green cross; one carries a first aid case. They kneel at the chest and the head, and stay a moment while the person sits up, a hand on the head, and stands.
- Whoever is knocked out lands on their back with a thud, breathes, and moves under the hands of the medic.
- Only real players have a name above their head. The students moved by the computer have none; in the Loup-Garou circle they get a number while you play.
- Fewer students moved by the computer: 14 instead of 30 on the campus, 6 instead of 8 in the circle.
- Sonex riders come by now and then instead of all the time, and never two together. Two people who order side by side get two riders who keep their distance.

### Fixed
- Whoever is knocked out lies on the ground, along its slope, and no longer half under it.
- Joining again with the same ticket no longer protects a player or gives them another meal.
- Campus bikes come back to their stands on a full campus too, after 5 minutes. Whoever only sits on one for a minute and a half gets off.
- A group cannot close a narrow passage, and nobody hangs in the air when their phone goes quiet. Whoever is knocked out on a wall falls to the ground.
- The ambulance says معالمة 3, as it should.
- The ground of the campus no longer now and then gets the rough heights of the town: a fault in the compiler of Node 24, avoided in `decodeGrid`.
- Admin panel: strangers with wrong passwords no longer keep out a browser that has logged in before, no other website can read an answer, and a flood of new entries hides nothing from contributors.
- Coming back on the same phone keeps your name, without a number behind it.

### Known
- Not tried on many real phones yet. The computer's riders may be hard to beat.
- The places of two restaurants and some prices are guesses, see `docs/unknowns.md`.

## v0.6.0, 31 December 2026

The first version with work from the community: bikes, benches, kiosk, guards, light and sound are by mohammed-el-amine-kichah.

### Added
- Contributors: the owner can give somebody an account that reads what players ask for, and nothing else of the admin panel. They get a temporary password and choose their own.
- The campus can be heard: steps that sound different on stone, grass, road and floors, wind, birds by day and crickets at night. Made by the page, nothing more to download. It can be switched off in the pause menu.
- Trees, palms, grass and flags move in the wind, unless the phone asks for less movement.
- Light that changes with the hour: warm mornings, orange evenings with long shadows, blue nights. Bright walls and paving keep their detail instead of turning plain white.
- The guards of the residences carry a bat, alone and online. They warn you at the gate; whoever goes into a residence of the other girls or boys is chased and hit until they leave. Online, six hits knock you out and the ambulance comes. Alone, you are thrown out in front of the gate. The doors inside stay closed too.
- The curved benches of the eight oval gardens are for sitting too: eight people on each, alone and online. Their seat is a little higher, so that nobody floats above it.
- The kiosk next to the Library is open, alone and online. Senkouchi stands behind the counter and sells garantita and pizza carré. Eating gives energy back, and everybody sees what you eat.
- Six wooden benches with metal frames on the central square: three on each side of the palm trees, facing each other. Three people fit on each. Stand next to one and press Sit, alone and online.
- Campus bikes online. Stand next to one and press Ride. The five bikes are shared: everybody sees who rides which, a bike stays where it is left, and goes back to its stand when it is forgotten and nobody is near. No fighting from the saddle, and whoever is hit falls off.
- The game is open source. The first screen and the banners inside the buildings lead to the code.
- Every building can be entered by its main door. Inside is an empty hall with a banner that asks the community to build it. Friends in the same building see and hear each other.
- Laptops: the mouse looks around without holding a button, left click punches, right click kicks. Every key can be changed, French keyboards show ZQSD, and the first screen shows the keys.

### Changed
- For builders: a building can have a `near.js` with fine detail that phones only download when somebody is close, and forget when they leave. No building uses it yet.
- Online, players no longer walk through each other: you step around whoever stands in the way. Nobody can be pushed, and nobody can block a door.
- The low walls between the schools can be jumped over online too, and you can stand on them.
- Mahelma 6 is for girls, like 2, 4 and 5. Boys: 1 and 3.
- Each building has its own folder in `places/`, so many people can build at the same time. Licence, contributor guide and agent rules.
- "Play online" is a real button now. The ambulance is less than half as loud. Both asked by players.

## v0.5.0, 31 December 2026

### Changed
- Updates no longer disconnect anybody. The new version starts next to the old one, and every player keeps their place, name, health and voice. After a crash of the server, phones come back by themselves.
- Up to 200 players at once instead of 20. Each phone shows the 40 nearest, fewer on weak phones, and the map shows everybody. When the server is too busy, nobody new comes in.
- Voices carry about 100 m instead of 40 m. At most the 8 nearest are heard.

### Fixed
- Calling an ambulance could stop the game for everybody for up to a second.

## v0.4.0

### Added
- Friends on the map: everybody online is on both maps, each with a colour, and on the big one with name and distance. Tap a friend and the orange line leads to them until you meet.

### Changed
- The game is called Pole Simulator, like its address. Saved games are kept.

### Fixed
- Getting on a campus bike while playing alone froze the picture, on every phone. Found in the log of the first evening online.

## v0.3.0

First version online for everybody, at polesimulator.online.

### Added
- The inspector is now an admin panel the owner can open from anywhere, with an email and a password, only over https and on its own address, on a phone too: the last hour of players, ping, frames, processor and memory of the game and of the whole machine, what broke, the log of each day. Without a password file it stays closed to everybody outside.
- When the game breaks on a phone, it tells the server what broke and on which kind of phone, at most five times. No name, no address.
- Fights between players, online. Two buttons, Kick and Punch. Tap for a quick move, never the same twice: spinning kick, somersault, cartwheel, both feet together, uppercut, windmill arm, burst of boxing. Hold for a big one that leaps up to 16 m: flying kick or rocket punch. Whoever is hit spins or flies away, with comic words. Six hits knock somebody out, a big one counts double. Health comes back after a rest. Nobody can hit you for 5 s after you join.
- Ambulances: whoever is knocked out stays down until one comes. It arrives by the real roads with its siren, parks where the walk is shortest, two medics run over, take care of the person, go back, and it drives off the campus. Two at most, the others wait.
- A log of each day on the server, in `data/logs`: who joined and left, ping, frames and data of each player every minute, errors. `pnpm logs` sums it up. No addresses.
- "Ideas and bugs" in the pause menu, alone and online: players report a bug, ask for a feature or a mode, or give an opinion. It is kept in a database on the server (`data/pole.db`). The owner approves, declines and sets the priority in the inspector.
- Voice between players who are close, online only: heard within about 40 m, louder when closer, cut off beyond 45 m, at most 8 voices at once. The microphone is off until you choose "Hold to talk" or "Always on". Hear nobody, mute one player, mute everybody around you, report. A green sign and the name show who is speaking. Nothing is recorded: the sound goes straight from phone to phone.
- `pnpm online` also opens an https address, because phones only give the microphone there. The phone warns once about the home-made certificate.
- The inspector lists voice reports and can remove a player from the voice chat.
- Frames per second and ping under the small map. Tap for details, hide it from the pause menu.
- An inspector on the computer that runs the server, at `/inspector`: ping, frames and data of each phone, what the server spends its time on, and which step of opening the game is slow on which phone. Closed to everybody else.
- A fourth graphics level, "Very light", for old phones.
- Your own look: height, skin, glasses, hair or headscarf, hats, top, trousers, shoes and backpack, in 12 colours, with the real character shown while you choose. Change it at the start or from the pause menu. Friends online see it at once.
- A username online instead of a real name, with a dice that proposes one. Two players never have the same one.
- Loup-Garou between the Auditorium and the Main Library. Sit down with the students, alone or with online friends: 2 wolves, a Salvateur, a Chasseur and 4 villagers. A student animator stands in the middle and says, in French and aloud, who closes and opens their eyes; your screen goes dark when your eyes are closed. Computer students fill the empty seats.
- A phone in the player's hand (blue button, or O on a keyboard) with the Sonex app: order food, groceries or a parcel, and a rider in blue brings it by bike in a few seconds. Riders also deliver to students around the campus. Works alone and online, where friends see the rider and the package.
- Play online, first version: up to 20 players on the same Wi-Fi see each other walk and jump, with names, among the same students and guards. The server decides every position. Start it with `pnpm online`.
- Choose who you are at the start: boy or girl, and your school. You start in your own residence and go to class at your own school.
- Residences are closed by walls that cannot be climbed, with one main gate each, the upper one on the east side, and guards on duty. Boys: Mahelma 1 and 3. Girls: 2, 4 and 5. The guards chase you out of the wrong one.
- Low walls between the schools, which the player can hop over.

### Fixed
- With the microphone on, its button no longer covers Punch.

### Changed
- The promenade in front of the schools shows its real stamped stone, made from our own photo. 30 KB more to download.
- Lighter: about 40% fewer things to draw in the same view, for the same picture. Scenery is merged after the first picture, each person is one body instead of many parts, and what is behind the camera is skipped.
- The first download went from about 2 MB to 0.7 MB.
- When a device is slow, the game lightens itself step by step (shadows, distance, sharpness) instead of only lowering the resolution.
- The game now lives in `apps/`, `packages/` and `tools/` (TypeScript, Vite, pnpm). `web/` stays as the reference until the split is finished.
- Graphics levels: Very light, Light, Medium, Full. Picked automatically, can be changed in the pause menu or forced with `?q=lite|low|mid|high`.
- Much less graphics memory and far fewer triangles. If the device still drops the 3D view, the game saves, steps down one level and offers a restart.
- The game starts where the camera has room behind the player.
- Look closer to photos: sloping Library, school towers, rectorate tower, dome, stone promenade, kerbs, terraces, curved benches, flags.

### Known problems
- Voice has only been tried with a pretend microphone on one computer, not on real phones. Without a relay server, two phones on different mobile networks may not hear each other.
- Phones that hear each other connect directly, so they know each other's network address. The plan for a public version is a voice server (LiveKit) and accounts.
- A muted player can still hear you.
- Usernames are not checked for insults.
- Loup-Garou: the animator's voice depends on the French voice installed on the phone, and has not been heard on a real phone yet.
- No fights in the Loup-Garou circle, and students and guards cannot be kicked online, and you still walk through them. The ambulance drives through people and does not follow traffic rules.
- Somebody knocked out in a place without a way in is helped anyway after 25 s.
- Online has no missions and no skateboard yet.
- Online was tested with two browsers on one computer, also through the public address, not yet with two phones on mobile data.
- The server is in Finland: from Algiers the ping was about 120 to 180 ms.
- Not yet confirmed on a real phone.
- Small flickering patches where road layers meet, seen from far away.
- The distance under the mission name is half the real distance.

## v0.1.0-prototype
- Imported prototype.
