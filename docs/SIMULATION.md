# Simulator mode: draft, to discuss

**Status: the split of the two modes is approved (1 January 2027), and the first parts are built on a branch: the rules (`packages/shared/src/sim/study.ts`), the students on the server (`apps/server/src/study/`), the title with two modes, and the classes and exam of the first semester of ENSIA. One can study at the Library, eat and wash dishes at the university restaurant, and sleep in one's residence. It is a **first version for the public**: what players ask for decides what comes next. Nothing of it is in the live game. The rest is a draft.** It is written for the friends who will help to design it, and for their coding agents. Change it by pull request, or write your opinion in an issue.

## Read this first

The game has two modes. Do not mix them.

| | Arcade | Simulator |
|---|---|---|
| State | Live | Rules and storage started, not in the game |
| What it is | The campus to walk, chat, play table games and race, with one arena for fights | The life of a student, from the first year to the diploma |
| Progress | Scores in the arena | Year, marks, knowledge, money, energy |
| Money, energy, absences | No | Yes |
| Who may change it now | Normal pull requests | The maintainer. Everybody else: this document |

The single-player story ("alone", with absences, money and missions) is a third, older thing. It can lend ideas and code, but it is not the Simulator.

**Rules for agents**
- Do not add energy, money or classes to the arcade. Somebody who only wants to chill must never see them.
- **Decided** below is the owner's word. **Proposed** is a suggestion that anybody may replace.
- All numbers are starting points for a first test. Put them in data, never in the middle of the code.

## Decided by the owner

- You are a student. You start in the first year, at one of the 5 schools: ENSIA, NHSM, ENSCS, ENSNN, ENSTSA.
- You have money, energy and time, and you must choose how to spend them.
- Going to class without absences, missions and helping people take you from year to year, up to the fifth. Then you graduate.
- Time is compact. A diploma must not need tens of hours.
- The diploma shows in your profile, where everybody sees it. Then you can study at another school.
- The Simulator is online only, and a diploma takes a real investment of time: **about 20 hours**, over **five years**.
- The fifth year has some modules and the final year project. The project needs a **binôme**: another player of the same school and the same level.
- Students share lectures, and somebody of the second year can help somebody of the first.
- What is taught follows the public programmes of the schools.
- There are hackathons and competitions. Whoever has studied more fields has more knowledge, and knowledge helps there.
- Progress can be linked to a Google account, so a lost phone does not lose years of study.
- The game asks for an account only in the Simulator, where there is progress to keep. The arcade never asks.

## Proposed: the way in, and the account

The title has two large buttons. The old story stays as a small link, because it is the only part that works without internet.

| On the title | Opens | Account |
|---|---|---|
| **Arcade** | The campus of today, online | Never asked. Linking stays possible in the settings, to keep the arena scores |
| **Simulator** | The same campus, with energy, money and classes | Asked once, at the end of the first day |
| Play alone | The older story, on this phone | No |

**Why after the first day and not before.** Somebody who has not played has nothing to lose yet, and a sign-in on the first screen makes people leave. After one day there is a mark to keep.

1. First opening: choose the school, start. The server makes an anonymous student, known by a key on this phone.
2. End of day 1: "Keep your studies", with *Continue with Google* or *Later*.
3. *Later*: asked again at the end of the semester, not every day. The student stays on this phone only.
4. A diploma needs a linked account, because everybody sees it and it must not get lost.
5. Another phone: "I already study: sign in" on the first screen of the Simulator.

One account has one student. Arcade and Simulator share the name and the look, never the scores, money or energy. To change the mode, go back to the title.

## Proposed: what a student has

| Name | Values | Goes up | Goes down | At the bottom |
|---|---|---|---|---|
| **Energy** | 0 to 100 | Sleep, meals, a coffee | Class, study, jobs, a short night | You walk slowly and cannot study. Never a game over |
| **Money** | DA | Grant, small jobs, prizes | Meals, photocopies, transport | You eat at the university restaurant, which is nearly free. Never a dead end |
| **Time** | The clock of the campus | | It always runs | You miss what you did not choose |
| **Marks** | 0 to 20 for each module | Class, exercises, exam | Absences | Under 10: retake |
| **Absences** | 0 to 2 in a semester | | An excuse from the administration removes one | Two without an excuse: the module is lost |
| **Knowledge** | 0 to 100 for each field | Class, study, hackathons, a second school | Never | |
| **Respect** | 0 and more | Helping people, missions | Broken promises | Fewer people ask you for things |

Five fields of knowledge, one for each school: AI, mathematics, cyber security, nanotechnology, autonomous systems.

Seven values are many on a phone. On the screen only three: **energy, money, next class**. The rest is in the phone of the player, in an app named "My studies".

## Proposed: time

The clock of the campus is shared by everybody. It runs 1.4 minutes each second, so a full day takes about **17 minutes**. It cannot be skipped for one player, because friends must be able to sit in the same class.

- **The time of day belongs to the server, the calendar to each student.** Whoever arrives starts with the first lesson, at any moment. Nobody waits for a semester to begin.
- Every class and exam is given five times a day: 9:00, 11:00, 14:00, 16:00, 18:00. Any session will do, so friends can choose the same one. A lecture starts at the hour for everybody in the room.
- Nobody has to attend more than two a day. Whoever was there from the morning to the evening and did less has an absence.
- 5 years = about **20 hours** of play for a diploma, 2 hours for a semester. You can stop and continue: your calendar waits for you, only the campus goes on.
- A day that you do not play is never an absence. You say "I am in today" in the morning, and only then classes count.

| Hour | What happens |
|---|---|
| 07:00 | Wake up at the residence. Breakfast, or 10 more minutes of sleep |
| 09:00 | Class 1 |
| 12:00 | Lunch: university restaurant, kiosk or a restaurant |
| 14:00 | Class 2. On the second day: **the exam** |
| 16:00 | Free: study at the Library, a job, a mission, friends |
| 20:00 | Dinner, last study, the gate closes later |
| 23:00 | Sleep. Later means less energy tomorrow |

## Proposed: one day in numbers

| Action | Energy | Money | Result |
|---|---|---|---|
| A class | -20 | 0 | Knowledge +4, and its exercise counts for the mark |
| Study at the Library | -15 | 0 | Knowledge +3, one more hint in the exam |
| Study with a friend next to you | -15 | 0 | Knowledge +4 for both |
| A lesson from an older student of the same school | -15 | 0 | Knowledge +5. The older one: knowledge +2, respect +5 |
| University restaurant | +25 | -10 | Free without money. Three meals between two nights |
| Kiosk or vending machine | +15 | -30 | Quick, no queue |
| A small job or delivery | -15 | +60 | |
| Helping somebody | -10 | 0 | Respect +5 |
| A full night, in bed between 20:00 and 01:00 | back to 100 | 0 | Later, or a nap by day: back to 70. One nap a day |
| Grant | | +150 | At the start of each semester |

Check: two classes, one study and one job cost 70 energy. Lunch gives back only the 20 that are missing, so the evening starts at 50. One can do one or two things more, not everything. That choice is the game.

## Proposed: a class, an exam, a year

**A class** takes 60 to 90 seconds. Sit on a real seat of the room, listen to three short ideas, then answer two questions. Friends in the same room see each other and may whisper. It must teach something true in one minute.

**The exam** is 5 questions from what was taught. Knowledge gives hints and a little more time. It never gives the answer, so a new player can still win.

**The mark of a module** = 40 % exercises in class + 60 % exam, out of 20. From 10 it is passed. Under 10 there is one retake exam. Failing the retake repeats the semester, and knowledge and money are kept. A module lost by absences goes straight to the retake. The average weighs each module with its real coefficient.

**Each year brings something new**, so that the fourth is not the first again:

| Year | New |
|---|---|
| 1 | Discover the campus, classes, the restaurant, the first friend |
| 2 | Clubs, small jobs, group work |
| 3 | Hackathons, an internship |
| 4 | Specialised modules, a stay in a company |
| 5 | Some modules, and the final year project with a binôme of the same level: the work, the defence in front of a jury, the diploma |

**Hackathon**: teams of 2 to 4 players, 5 minutes, a subject that mixes two fields. A team with different schools has an advantage. That is the reason to meet people from elsewhere.

## Proposed: how it is built

- **One world.** Simulator and arcade players walk on the same campus and see each other. Few people are online at once, and two half-empty worlds are worse than one. A small cap next to the name shows who studies.
- **The server decides** marks, money, energy and diplomas. The phone only says "I sit down", "my answer is B", "I buy this". A diploma that everybody sees must not be something a changed game can write.
- This means that the empty place `sim` of the accounts is not enough as it is: today the phone writes it and the server only stores it. The Simulator needs its own tables on the server.
- **The rules** are pure functions in `packages/shared/src/sim/`, with the time and the seed passed in, tested without a browser.
- **Modules, questions, jobs and missions are data** in `packages/content/`, so that a student of NHSM can write the mathematics without knowing the code.
- **Rooms** come from `places/<campus>/<building>/`. ENSIA has an inside with seats, so it is the natural first school. A school without an inside waits.

What a module could look like:

```json
{
  "id": "ensia-y1-s2-algebra",
  "school": "ai", "year": 1, "semester": 2,
  "name": "Linear algebra", "field": "math",
  "classes": [
    {
      "title": "What a vector is",
      "ideas": ["An arrow with a length and a direction", "Two vectors add tip to tail", "A number stretches it"],
      "questions": [
        { "ask": "(1, 2) + (3, 1) = ?", "answers": ["(4, 3)", "(3, 2)", "(4, 2)"], "right": 0, "why": "Add each part: 1+3 and 2+1" }
      ]
    }
  ]
}
```

The right answers stay on the server. The phone receives the question and the possible answers only.

## Proposed: the smallest version worth playing

One school, one semester, about 35 minutes: **ENSIA, year 1, semester 1**.

1. "I study" in the menu, energy, money and next class on the screen.
2. Two modules, three classes, one exam, real questions: **Foundational Mathematics** and **Data Structures and Algorithms 1**, the two heaviest modules of this semester at ENSIA.
3. The Library to study, two places to eat, one job.
4. A result at the end, saved on the server.

Then 5 to 10 students play it. If they want to start semester 2, we build the rest. If not, we change it while it is small.

Not in the first version: hackathons, jobs with a boss, clubs, other schools, a shop for clothes.

## Who could do what

Each part can move alone once the numbers and the format of a module are agreed.

| Part | For somebody who | Needs the code |
|---|---|---|
| Questions and modules of their own school | studies there | No |
| Rules: energy, marks, calendar, with tests | likes logic | `packages/shared` |
| Server: tables, exam, diploma | knows databases | `apps/server` |
| Screens: "My studies", exam, result | likes design | `apps/client/src/ui` |
| Insides of the other schools | can model in 3D | `places/` |

## Limits

- Real schools, invented life: no real teacher, student or exam paper. Questions are written by us, not copied.
- No real money, no purchases, no gambling.
- Nothing punishes somebody for not playing: no daily streaks, no energy that refills only after hours.
- Accounts hold personal data. Check Algerian law 18-07 before they open.

## To discuss with friends

1. **Which modules has the fifth year?** The public programme of ENSIA lists only the final project there, the owner knows that there are some modules too.
2. What happens when the partner of the final project stops playing? Proposed: after seven days without them, one may choose another partner and keeps the own part.
3. Real questions, easy or hard? Should somebody from outside be able to graduate?
4. Is failing possible, or does one only get a worse mark?
5. What does the diploma give, besides the profile: a gown, a key to a room, a new job?
6. Which mode does a new player see first?
7. Who writes the questions of each school, and who checks that they are right?
8. Which part of real student life here must not be missing? The queue, the bus, the night before the exam, the tea?
