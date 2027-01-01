# Wish list

Ideas of the owner for later. **Nothing here is approved or started.** Each one needs a plan and a yes first. What players ask for is elsewhere: `pnpm wishes`.

## Fun activities: the new direction (2 January 2027)

The owner wants more things that are simply fun to do together. Anybody may propose to build one: open an issue first, so that two people do not do the same.

### Paintball, the first one
- A paint gun that shoots balls of colour. You aim, and the paint stays visible on people, walls and the ground for a while.
- A hit takes health and can knock somebody out. Then it works like a fight: a card says who did it, K/D counts, and you are back after 3 seconds.
- Later: teams with a colour each, a limited number of balls with places to refill, and a match with a winner.

Notes for whoever plans it:
- It is a colourful toy, clearly not a real weapon, and nothing is copied from another game.
- The server decides every hit. The phone only says where it aims and that it shoots. The ball flies slowly enough to see it and to step aside, which is also fair when the ping is high.
- Aiming has to work with one thumb in portrait, and with the mouse. Some help with aiming on phones.
- Paint marks cost FPS: one shared picture, a fixed number of marks, the oldest disappears first.
- It follows the switch of the owner: only in the ring, or everywhere. Nobody is hit inside buildings, on a bench, at a table, in a race or in the first seconds.
- Small steps: one gun and one ball in the ring, then the marks, then everywhere, then teams.

Open questions: does everybody have the gun, or is it picked up or bought? Does it work together with punches and kicks?

## Two modes: arcade and simulation (1 January 2027, replaces the three modes below)

The owner's decision, because few people are online at once: chill and fights share one world.

- **Arcade** is the campus of today: chill, with one arena for fights. Nobody can hit anybody outside it. Since 2 January 2027 the owner can open fights everywhere with a switch in the admin panel, because players asked for it.
- The arena stands in the north of the map and attracts people. There you organise fights, and each player has a score: knock-outs and times knocked out (K/D), wins, losses.
- The punch and kick buttons appear only in the ring. At first they stayed everywhere and showed an invitation to the arena; players found it annoying.
- Step 1, the arena itself and peace everywhere else, is live. Step 2, organised fights, scores and the board of the week, is built. Accounts have an empty place named `sim` for the progress of the simulation mode.
- **Simulation** comes later. First draft, to discuss: [SIMULATION.md](SIMULATION.md).

## First idea: three modes (1 January 2027)

Why: some players only want to fight, some want to sit and talk, some want to live the student life. Today they share one campus and disturb each other. So the first screen would offer three modes.

### War
- Only for fights. Teams of 4. Capture the flag, team matches, perhaps a shooter.
- The place may be artificial, it does not have to be the real campus.
- Fast music, full of adrenaline.

### Chill
- No fighting at all. Walk, talk, drink tea, chat.
- Loup-Garou, Last Card, domino and the other table games.
- Calm music.

### Simulation
- A role-playing game of real student life. It depends on the insides of the buildings, and on classes.
- You start in the first year. Going to class without absences, missions and helping people take you to the second, third and fourth year, then you graduate.
- Time is compact: the last year must not need 10 hours of play.
- Graduating from a school shows in your profile, where everybody sees it. Then you can study in another one: there are 5 schools.
- Hackathons and competitions. Whoever has studied more fields has more knowledge, and knowledge helps there, for example with more hints.

### Who builds it
Different people could take different modes at the same time.

### Notes of the coding agent, to discuss
- **Few players at once:** the most so far was 31 online. Three separate worlds could each feel empty. Show how many people are in each mode, and keep friends and the chat common to all.
- **Cheapest first step:** the campus becomes Chill, and fighting moves to an arena with teams and a score. Most of it exists already, and it answers the complaints about being hit.
- **War:** this is a real university with real school names. Paint or water instead of guns, in an invented place, keeps the fun without showing shooting at a school. Own maps, names and sounds: nothing copied from other games. Shooting online also needs new work on the server, which has to decide every hit fairly despite the ping.
- **Simulation:** the largest part. It needs accounts, because years of study must survive a lost phone, and interiors. A first version can be small: one school, one classroom, one year.
- **Knowledge** should give hints or choices, not a sure win, so that new players still have a chance.

### Open questions
- Does the simulation happen in the same world as Chill, or apart?
- Are classes made of real questions from each school? Who writes them?
- Can somebody change mode without leaving their friends?
