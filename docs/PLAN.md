# Plan: games at the tables, runs and races

Written 31 December 2026, at the owner's request, so that any session can go on from here. Read `CLAUDE.md` first; it wins.
**How to resume:** look at the task table, take the first task that is not done, open its branch (`git fetch && git branch -r`), read the last commits, go on. Tick tasks here in the same commit that finishes them.

## What the owner asked for (31 December 2026)

1. Loup-Garou with more cards and a group size that players choose. Computer players only fill seats to attract people. No names on them, fewer of them, fewer Sonex riders. **Done**, branch `feat/loup-garou-roles`.
2. Other games people play together: a card game like Uno, Domino, Ludo, and other common ones, for 2, 4 or 10 players, on the campus.
3. An app on the phone inside the game, like Strava under another name: start a run, alone or in a group, upload it, see what others did, like it, comment on it. A real simulation of athletes on the campus.
4. Races, on foot and with the campus bikes.

## Decisions

- **Names.** "Uno" and "Strava" are trademarks and must not appear in the game, the code or the texts. The card game is **Last Card**: our own deck, colours and texts, and the common rules of shedding games. The app is **Jerya** (جرية, "a run"). Domino, Ludo, Ronda and four in a row are traditional games.
- **One table system, many games.** A game is only its rules (`TableGame` in `packages/shared/src/tables/table.ts`) and its board on screen (`Board`, below). Seats, turns, time limits, computer players, leaving and coming back are written once.
- **The server decides.** Phones send moves; the server checks them. A phone never receives a secret: hands, the pile, the right answer.
- **Computer players** take the free seats, are called "Student 3", have no name above the head, and give their seat to a real player when a new match starts.
- **Alone too.** Everything at the tables works in single player: the same code runs in the page, as for Loup-Garou. Jerya and races alone: against your own best time, nothing uploaded.
- **Distances come from the server**, measured from where it saw the player. 1 unit = 2 m. Doors, the ambulance, being thrown out and coming back are not distance. On a bike and on foot are never mixed.
- **What players write** (titles, comments) is data: short, cleaned, limited in number, written with `textContent`, can be reported by players and removed by the owner in the inspector.
- Things placed on the campus that are not there in reality (tables, start arches) are listed in `docs/unknowns.md`.

## Games at the tables

Six games. `min`-`max` players, usual number.

| Game | Players | Rules in one line |
|---|---|---|
| `domino` | 2-4, usually 4 | Double six, 7 tiles each. Cannot play: draw from the boneyard, or pass when it is empty. Blocked: the fewest points wins. First to 50 points |
| `lastcard` | 2-10, usually 4 | Match colour or number. Skip, turn back, take two, choose a colour, choose and take four. Forget to press "Last card!" with one card left and somebody catches you: take two |
| `ludo` | 2-4, usually 4 | Four pieces, a 6 to come out and to play again, hit sends home, safe squares, exact number to finish |
| `ronda` | 2-4, usually 2 | The Maghreb game with the 40 Spanish cards: take the same card and the ones that follow, missa, ronda and tringla |
| `four` | 2 | Four in a row, seven columns, six rows. Best of three |
| `quiz` | 2-10, usually 5 | Ten questions, everybody answers at once, faster is worth more. Algeria, science, computing, sport, general knowledge. Questions are data in `packages/content` |

Screen: `apps/client/src/ui/tables/<id>.ts` exports `board: Board`:

```ts
export interface Board {
  /** Builds the board in `root`. `send` is called with a move. */
  mount(root: HTMLElement, h: { send(move: unknown): void; beep(up: boolean): void }): void;
  /** After every change. seat null: watching. names[i] belongs to seat i. left: seconds of this turn. */
  draw(view: unknown, seat: number | null, names: string[], turns: number[], left: number): void;
  /** Rules in short sentences, for the "How to play" button. */
  rules: string[];
  title: string; icon: string;
}
```

To add a game: its line in `apps/server/src/systems/games.ts` (rules) and in `apps/client/src/ui/tables/boards.ts` (rules and board), and `export *` in `packages/shared/src/index.ts`. The host is `packages/shared/src/tables/host.ts`.

Boards are HTML and CSS, not Three.js. Portrait 390 x 844, thumb-sized buttons (44 px), readable without colour alone, everything scoped under `#table .<id>`.

## Jerya, the running app

- Open it from the phone. **Start**: run or ride. It counts time, distance, pace (min/km) or speed (km/h), climb, and draws the way on the map. **Pause**, **Finish**, then a title, then **Upload** or throw away.
- **Together**: open a group; others near see "Join Ali's run" and start with the same button. The finished activities are linked: "with Omar and Sara".
- **Feed**: the newest activities: who, when, title, distance, time, pace, the way as a small drawing. **Bravo** (like), comments. Tap for details and time for each kilometre. My own list and my totals: this week, all time, longest, best kilometre.
- Stored in `data/pole.db` with plain SQL like the feedback. An author is a random key kept on the phone, only its hash is stored. Route: at most 300 points. Kept: the newest 2000 activities.
- Built like this: splits are 500 m, because the campus is about 1 km wide; a long way gets splits of 1 km, 2 km. The clock starts with the first step and stops half a second after the last one, so taking the phone out costs nothing. Only somebody who is in the game can write in the feed, under the name they carry there.
- For task 5: `activities.fromRace({ author, name, title, result, race: { course, place, of }, party })` from `apps/server/src/jerya/index.ts`. `author` is `player.run.athlete` in the room, '' while the phone has not said its key (`['hello', key]` on `y`). `result` comes from `trackResult()` of a `newTrack()` fed with `trackStep()`. It returns `{ id }` or `{ wrong }`.
- Sport time (the owner, 31 December 2026): movement stays fast, but the app counts 6 seconds for one second of play (`SPORT_TIME` in `packages/shared/src/sport.ts`), so a sprint is about 3:50 per km, walking 7:08, a bike 22 km/h. Distances are true. Everything measured, limited, stored or given to `fromRace` is in seconds of play; only `packages/shared/src/jerya/show.ts` turns it into sport time.
- Limits: at least 100 m and 10 s of play (1:00 on the clock) to upload; 20 uploads, 60 comments a day for one author. Speeds that legs or bikes in the game cannot reach are cut out.

## Races

- Start line on the ring road, on foot or on a bike of the campus. Somebody opens a race: which course, laps, foot or bike. Others join at the line. 2 to 12 people. Computer runners fill up to 4 when somebody is alone.
- Countdown, everybody held at the line, then checkpoints in order: a light beam at the next one, an arrow, the distance left, your place. Times and places come from the server. A finish list, then the record of each course.
- Courses are data (`packages/content/src/courses.ts`), made of road points that exist: a short one (about 400 m), the ring road, a long one through the campus. A test walks each of them.
- The bikes of the campus stay the same five for everybody. For a race the server lends a race bike to each rider, taken back at the end.
- A finished race can be uploaded to Jerya with its place.

## Chat

Asked for on 31 December 2026: "from the phone of the game, a message reaches all the other players online".

- App **Chat** on the phone inside the game. One room for everybody who is online now. A new message shows for a few seconds at the edge of the screen while playing, with a number on the phone button. It can be switched off.
- The server sends the last 50 messages to whoever arrives. They stay in memory for the visit of the server, survive an update like the seats, and are not kept for longer than a day.
- Text only, at most 160 characters, Arabic and Latin in the right direction. Name and time from the server. No links that can be pressed.
- One message in 2 seconds, 12 in a minute, the same text not twice in a row. Phone numbers and links are hidden, insults in Darija, Arabic, French and English are masked: the list is data.
- Covered words: a warning, and at the third a break of ten minutes. The same after reports by three people. Lists in `packages/content/src/insults.ts`, reasons in `respect.ts`, rules in `apps/server/src/systems/respect.ts`.
- Every player can hide somebody and report a message. The owner sees reports in the inspector and can remove a message or keep somebody from writing. Contributors cannot.

## Tasks

| # | Task | Branch | State |
|---|---|---|---|
| 0 | Loup-Garou, names, students, riders | `feat/loup-garou-roles` | done, in `main` (#8) |
| 0b | Two dogs | `feat/dogs` | done |
| 1 | Table system: server, alone, screen, tables on the campus, and **Domino**, whole | `feat/tables` | done |
| 2 | Rules and boards of **Last Card, Ludo, Four in a row** | `feat/table-games-1` | done |
| 3 | Rules and boards of **Ronda** and **Quiz** | `feat/table-games-2` | done |
| 4 | **Jerya**: measuring, groups, storage, feed, likes, comments, app | `feat/jerya` | done |
| 5 | **Races** on foot and by bike | `feat/races` | done |
| 8 | **Chat** for everybody online | `feat/chat` | done |
| 6 | Bring 1 to 5 and 8 together, one protocol number, whole test list, screenshots, changelog, inspector pages to remove comments | `feat/games-and-runs` | done, `v0.7.0` |
| 7 | Live update, with a copy of the database first | owner says yes | |

## Rules for everybody working on this at the same time

- The branches started from commit `e7b0039`, now squashed into `main`. Before a pull request: `git rebase --onto origin/main e7b0039`.
- New people or animals on the server shift the numbers of players, and with them the exact start place: a test must not depend on it.
- Only your own branch and your own worktree. Commit small and push often: the branch is the backup. Only the owner in commits, no co-author line.
- Touch `game.js`, `campus.ts`, `online.ts` and `index.ts` files only to plug in, a few lines each, code in new files. Tasks 2 and 3 do not touch them at all.
- `PROTOCOL_VERSION` becomes 14 once, in task 6. Leave it alone.
- New room messages: tables `t`, Jerya `y`, races `r`, chat `x`. Check that nobody else uses the letter in either direction.
- Browser tests are heavy. Take the lock first, one suite at a time on this computer: `until mkdir "$LOCK" 2>/dev/null; do sleep 5; done; ...; rmdir "$LOCK"`.
- Rules get unit tests: whole matches with only computer players for every number of players all end; no view ever shows a secret; every wrong or late move is refused and changes nothing.
