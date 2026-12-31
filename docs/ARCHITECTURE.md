# Pole Simulator: architecture, rules and licensing

Pole Simulator is an online student-life game set on the Sidi Abdellah university pole. It runs in a phone browser, with a shared world and proximity voice chat.

This file explains how the project is built, the rules every change must follow, and how it is licensed.

**Status:** the single-player prototype works. Multiplayer, voice, interiors and accounts are planned, not built.

**Visibility:** the repository is **private** for now, and may become public if students are interested. Sections 9, 10, 12 and 14 say what applies now and what applies only after going public.

## Contents

1. [Decisions](#1-decisions)
2. [System overview](#2-system-overview)
3. [Repository layout](#3-repository-layout)
4. [Multiplayer](#4-multiplayer)
5. [Proximity voice](#5-proximity-voice)
6. [Map pipeline](#6-map-pipeline)
7. [Deployment](#7-deployment)
8. [Engineering rules](#8-engineering-rules)
9. [Contribution workflow](#9-contribution-workflow)
10. [GitHub setup](#10-github-setup)
11. [Security, privacy and conduct](#11-security-privacy-and-conduct)
12. [Licensing](#12-licensing)
13. [Roadmap](#13-roadmap)
14. [Checklist before going public](#14-checklist-before-going-public)

---

## 1. Decisions

| Topic | Decision | Reason |
|---|---|---|
| Repository | One monorepo, private at first | Client and server share the protocol, movement rules and map. One change stays in one pull request. |
| Runtime | Separate programs | The client, game server, voice server and database are deployed and restarted independently. |
| Language | TypeScript, plus Python for the map pipeline | The same movement code runs in the browser and on the server. |
| Client | Three.js, Vite | Already used by the prototype, and it runs in any browser. |
| Game server | Colyseus on Node.js | Open source, with rooms and state sync built in. |
| Voice | LiveKit | Open source and can be self-hosted. |
| Database | PostgreSQL | Accounts, progress and moderation records. |
| Limit | 200 players in one world, 40 shown at once on a phone | Measured with `tools/bots` on a laptop: 19 to 25 ms a step for 200, of 50 available; 300 in one square is the edge, 400 too many. When a step takes 30 ms, nobody new comes in. |
| Updates | Blue and green next to each other, players move with a secret ticket | One shared world, so no canary: it would split friends. The Loup-Garou round in progress is lost. |

To change one of these, open an issue first and record the result in `docs/decisions/`.

## 2. System overview

```mermaid
flowchart LR
  subgraph Phone["Player's browser"]
    C[Client: Three.js + UI]
  end
  S[Static host: game files, map]
  G[Game server: Colyseus]
  V[Voice server: LiveKit]
  D[(PostgreSQL)]

  S -- HTTPS --> C
  C <-- "WebSocket: inputs / state" --> G
  C <-- "WebRTC: audio" --> V
  G -- "tokens, moderation" --> V
  G <--> D
```

| Program | Does | Never does |
|---|---|---|
| Client | Draws the world, reads touch input, plays sound, predicts its own movement | Decides hits, rewards, positions or permissions |
| Game server | Runs the world, checks every input, sends state, issues voice tokens | Draws anything or handles audio |
| Voice server | Forwards audio streams | Knows game rules |
| Database | Stores what must survive a restart | Stores live positions |

**The main rule: the server decides, the client displays.** A browser game's code can always be read by its players, so assume anyone can run a modified client.

## 3. Repository layout

```
pole-simulator/
├─ apps/
│  ├─ client/            Browser game
│  │  └─ src/
│  │     ├─ render/      Three.js scene, characters, camera
│  │     ├─ net/         Connection, prediction, interpolation
│  │     ├─ voice/       Microphone, volume by distance
│  │     └─ ui/          Controls, menus, minimap
│  └─ server/            Colyseus game server
│     └─ src/
│        ├─ rooms/       Campus room, tick loop
│        ├─ systems/     NPCs, missions, trouble, interest
│        ├─ auth/        Login, voice tokens
│        └─ db/          Queries and migrations
├─ packages/
│  ├─ shared/            Code used by both client and server
│  │  └─ src/
│  │     ├─ protocol/    Message types, version number
│  │     └─ sim/         Movement, collision, combat rules
│  ├─ map/               Generated campus data and its loader
│  └─ content/           Missions, dialogue, NPCs, translations
├─ pipeline/             Python: open map data → packages/map
├─ assets/               Models, textures, sounds we may redistribute
├─ infra/                Docker Compose, proxy example, .env.example
├─ docs/                 Guides, PHOTOS.md, decisions/
├─ tests/                End-to-end tests and bots
└─ .github/              Workflows, CODEOWNERS, templates
```

### Dependency rules

```
apps/client ─┐
             ├─► packages/shared, packages/map, packages/content
apps/server ─┘
```

1. `apps/client` and `apps/server` never import each other.
2. Packages never import from `apps/`.
3. `packages/shared` never imports Three.js, Colyseus, the DOM or Node APIs. The map is passed to it as data.
4. `packages/content` contains data only, no logic.
5. Files in `packages/map` that the pipeline generates are never edited by hand.

CI must check these rules, for example with `dependency-cruiser`.

### Where the prototype goes

| Today | Becomes |
|---|---|
| `web/index.html` | Split across `apps/client`, `packages/shared` and `packages/content` |
| `web/campus.js`, `web/town.js` | `packages/map` |
| `pipeline/` | `pipeline/` |
| `docs/PHOTOS.md` | `docs/PHOTOS.md` |

## 4. Multiplayer

### One input, step by step

1. The player pushes the joystick. The client numbers the input and sends it.
2. The client applies it immediately with `shared/sim` (**prediction**).
3. The server applies the same input with the same code on its next tick.
4. The server sends the real state, with the number of the last input it processed.
5. The client compares, corrects itself and replays the inputs not yet confirmed (**reconciliation**).
6. Other players are drawn about 100 ms in the past, between two known states (**interpolation**).

### Starting values

| Setting | Value |
|---|---|
| Server tick | 20 per second, fixed |
| Input rate | 20 per second at most |
| Interpolation delay | 100 ms |
| Players visible | Within about 120 m, dropped at 140 m |
| Reconnection window | 30 seconds |

These are starting points to tune with measurements.

### Who owns what

| State | Owner | Saved to database |
|---|---|---|
| Position, animation, health | Server, in memory | No |
| World clock | Server, one clock for everyone | Periodically |
| NPCs, guards | Server, in memory | No |
| Mission progress, reputation, items | Server | Yes |
| Graphics quality, volume | Client | No (browser storage) |

### Consequences for the design

- There is one clock. Sleeping can't skip time for everybody.
- NPCs far from every player update less often.
- Missions are personal by default. A shared mission must be marked as such in its data.
- The server sends each player only what is near them.

### Protocol rules

- Every message has a type in `shared/protocol` and is validated on the server.
- Clients send **intentions** ("move forward", "punch"), never **results** ("I am here", "I hit Ali").
- Each message type has a rate limit.
- `PROTOCOL_VERSION` goes up on every incompatible change. An old client is asked to reload.

## 5. Proximity voice

1. The game server gives a logged-in player a short-lived voice token.
2. It decides who is in range: connect at **100 m**, disconnect at **110 m**, at most the 8 nearest voices (owner, December 2026). The gap prevents rapid switching at the edge.
3. The client subscribes only to those players and lowers the volume with distance using Web Audio.

**Range must be enforced, not just displayed.** If only the listener's client filters by distance, a modified client could listen to the whole campus. Each speaker's client must also limit its track to the nearby players named by the game server, using LiveKit's track subscription permissions.

Voice cannot be released without:

- push-to-talk as the default
- mute, block and report
- a visible sign of who is speaking
- a moderator action that removes someone from voice
- no recording

Browsers only allow the microphone over HTTPS.

## 6. Map pipeline

```
OpenStreetMap ─────┐
Copernicus DEM ────┼─► pipeline/ (Python) ─► packages/map
Sentinel-2 ────────┘
```

- Origin: 36.6891 N, 2.8661 E. `x` points east, `z` points south.
- 1 unit is 2 m horizontally. Height is `(metres − 112) × 0.8`.
- Road heights come from a bike ride with a barometer (`pipeline/ride_heights.csv`), which corrects the satellite heights.
- The same inputs must always produce the same output.
- To fix the map, change the source data or the pipeline, then regenerate. A correction to a real building or road should also go to OpenStreetMap.
- Convert units to metres only at the edges. Distances in this document are in metres.

### Loading by location

The game must not download the whole campus at once.

- The map is split into **zones**, one per building or block. A manifest lists each zone's position, files and sizes.
- Exterior: a zone loads when the player is within about 120 m and is released beyond 160 m. A plain version stays visible in the distance.
- Interior: a separate package, loaded at the door. While the player is inside, distant zones can be released.
- Releasing a zone frees its geometry, materials and textures. Repeat a load and release 20 times: memory must return to its starting level.
- First load target: under 5 MB before the player can move.

### From photo to texture

Raw photos stay outside the repository, in `campus-photos/`. Only processed textures are committed, in `assets/textures/<surface>/`.

1. Choose sharp, evenly lit `tex` photos. Use `ref` photos for shape and proportions only.
2. Correct the perspective, crop to one material, even out the light.
3. Make it tile, then check it repeated 4 × 4 for visible seams.
4. Export WebP, 1024 px at most, with a `meta.json`: real width in metres, source photo names, author.
5. Compare the result in the game with the original photo, from the same viewpoint.

No face, licence plate, name or phone number may remain in a texture. Location data is removed.

## 7. Deployment

First target: a shared server with 2 cores and 4 GB of RAM. The limits below protect the other services on it.

| Service | Memory limit | CPU limit | Public ports |
|---|---|---|---|
| Game server | 512 MB | 0.75 | None, behind the proxy |
| LiveKit | 512 MB | 0.75 | One UDP port and one TCP fallback |
| PostgreSQL | 256 MB | 0.25 | None |

- The client is static and is hosted elsewhere. GitHub Pages is not included for private repositories on the free plan, so use another static host while private.
- The existing reverse proxy handles HTTPS and WebSocket.
- Images are built by CI and tagged by version. Never build on the server.
- A deployment restarts the room. Warn players and save progress first.
- Back up the database daily, and test restoring it.
- If less than about 1.5 GB of RAM is free, move voice to a hosted service or a second server.

**Load test before each increase in the player limit.** Run bots from another machine and record tick time, memory and bandwidth. The 95th percentile tick time must stay under 25 ms.

## 8. Engineering rules

### Simulation

1. Fixed time step. Never use frame time inside `shared/sim`.
2. No `Date.now()` or `Math.random()` in `shared/sim`. Time and random seed are passed in.
3. Every movement or combat rule has a unit test.

### Client

4. Test on a real mid-range Android phone, in portrait. Target 30 frames per second.
5. Reuse geometry and materials. Use instancing for repeated objects.
6. Clamp time steps. A slow first frame must not break animation.
7. All visible text goes through the translation files.

### Server

8. Validate every message. Never trust a client value.
9. No blocking work in the tick: database calls happen outside it.
10. One player's error must never stop the room.

### General

11. TypeScript strict mode. Avoid `any`; explain it when unavoidable.
12. No secret in Git, ever. `infra/.env.example` lists the names with empty values.
13. A new dependency needs a reason and a licence compatible with section 12.
14. Asset budget: 500 KB per texture and 1 MB per model. Larger files need a maintainer's agreement.
15. Code written with AI is welcome. The author must understand it, test it and answer for it.

## 9. Contribution workflow

1. Pick an issue, or open one before a large change.
2. Branch from `main` (after going public, outside contributors fork first): `feat/…`, `fix/…`, `content/…` or `docs/…`.
3. Keep the pull request about one thing, ideally under 400 changed lines.
4. Add a screenshot or short video for anything visible.
5. Sign off each commit: `git commit -s` (see section 12).
6. CI passes, a maintainer reviews, and the change is squash-merged.

Commit format: `type(area): summary`, for example `fix(server): reject inputs while stunned`.

### Ways to help without writing engine code

| Contribution | Where |
|---|---|
| Missions and dialogue | `packages/content` |
| Translations: Darija, Arabic, French, English | `packages/content/locales` |
| Campus photos for textures | Follow `docs/PHOTOS.md` |
| 3D models, sounds, music | `assets/` |
| Map corrections | OpenStreetMap, then an issue here |
| Phone testing, bug reports | Issues |

### A change is done when

- [ ] CI passes
- [ ] The rules in section 8 are respected
- [ ] It was tried with two connected players, if it affects gameplay
- [ ] It was tried on a phone, if it affects the client
- [ ] Documentation and credits are updated

## 10. GitHub setup

**Organization**

- Free plan, two-factor authentication required.
- **While private:** required reviews and protected branches need a paid plan, which a teacher can request free for an organization through GitHub Education. Until then, follow the rules below by agreement.
- At least two owners, so the project survives if one account is lost.
- Teams: `maintainers`, `client`, `server`, `content`.
- Default member permission: read. Contributors work from forks.

**Rules on `main`**

- Pull request required, no direct or force pushes.
- CI must pass, and conversations must be resolved.
- One approval, from a code owner.
- GitHub does not let authors approve their own pull requests. While there is only one maintainer, give that person a bypass or set approvals to 0. Restore the rule when a second one joins.

**CI on each pull request**

1. Lint, formatting, type check
2. Dependency rules (section 3)
3. Unit tests
4. Build client and server
5. End-to-end: two players connect and see each other move
6. Sign-off and licence check

**CI security**

- Use the `pull_request` event for outside contributions. Do not use `pull_request_target` to run their code: it can expose repository secrets.
- Require approval to run workflows for all outside contributors.
- Give the workflow token read-only access by default.
- Deploy only from `main` or a version tag, through a protected environment.
- Turn on secret scanning, push protection and Dependabot.

**Releases:** semantic versions, starting with `v0.1.0-prototype` for the current game.

## 11. Security, privacy and conduct

**Accounts.** Check that the player is a student, for example by confirming a school email address. Store the minimum: an identifier, a display name and progress. Players can ask for their data to be deleted.

**Personal data.** Algerian Law 18-07 governs personal data. Check what must be declared to the national authority (ANPDP) before opening accounts to students.

**Reporting a vulnerability.** Use GitHub's private vulnerability reporting, never a public issue. Explain this in `SECURITY.md`.

**Real people and places**

- No real student, teacher or staff member as a character without written consent.
- Photos must not show recognisable faces, licence plates or restricted areas.
- Official logos need the school's permission. Use invented signs until then.
- Do not publish guard schedules, access codes or any real security weakness.
- State in the game that it is an unofficial student project, unless the schools say otherwise.

**Conduct.** Adopt the Contributor Covenant as `CODE_OF_CONDUCT.md` with a working contact. It covers the repository, the game and voice chat.

## 12. Licensing

**While the repository is private:** no open-source licence is applied yet. `LICENSE.md` says that all rights are reserved, except the parts below that already have their own terms. Each contributor agrees in writing that the project may use, change and later publish their contribution under the licences in this section. The map and elevation credits are required in the game in every case.

**When it becomes public:** a repository without a licence is not open source, so others would have no clear right to use or change it. Three licences are needed because code, art and map data are different things.

| Part | Licence | Meaning |
|---|---|---|
| Code: `apps/`, `packages/shared`, `pipeline/`, `infra/`, `tests/` | **AGPL-3.0-or-later** | Anyone can use and modify it. Whoever runs a modified version online must offer its source to the players. |
| Content: `assets/`, `packages/content`, `docs/` | **CC BY-SA 4.0** | Anyone can reuse it with credit, under the same licence. |
| Map data: `packages/map`, OSM files in `pipeline/` | **ODbL 1.0** | Required by OpenStreetMap for databases derived from it. |
| Name and logo "Sonex" | Not licensed | Belongs to the delivery service. A modified version must remove it (`packages/content/src/sonex.ts`, `apps/client/src/ui/phone.ts`). |
| Name and logo "Pole Simulator" | Not licensed | A modified version must use another name. |

### Why AGPL for the code

| Licence | Can someone run a closed copy online? | Choose it if |
|---|---|---|
| MIT | Yes | You want maximum reuse and accept closed copies |
| GPL-3.0 | Yes, running it as a service does not trigger sharing | You distribute installed software |
| **AGPL-3.0** | **No, players must be offered the source** | **You run an online game and want improvements shared** |

AGPL allows commercial use. No open-source licence forbids it.

**This also applies to you.** Once others contribute, your public server must offer the source of the version it runs. A "Source code" link in the menu does this.

### Contributions, once public

- Contributors keep their copyright and license their work under the licence of the folder they change.
- Each commit is signed off under the [Developer Certificate of Origin](https://developercertificate.org), which states that the author has the right to submit it.
- **Decide this before the first outside contribution:** with sign-off only, changing the licence later, or selling a closed version, needs the agreement of everyone whose work is included. If you want to keep that option, use a contributor licence agreement instead.

### What may be added

| Accepted | Refused |
|---|---|
| Your own work | Anything copied from Bully or another game |
| CC0, CC BY, CC BY-SA 4.0 | Creative Commons with NC or ND |
| MIT, BSD, Apache-2.0 libraries | "Free download" with no stated licence |
| Your own campus photos | Google Maps, Google Earth, Esri or websites' images |

Record every third-party asset in `NOTICE.md`: file, author, source, licence.

### Required credits

Put this text in `NOTICE.md`, and show it on a credits screen in the game:

```
Map data © OpenStreetMap contributors, available under the Open Database
License: https://www.openstreetmap.org/copyright

Elevation produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and
© Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the
European Union and ESA; all rights reserved.
The organisations in charge of the Copernicus programme by law or by
delegation do not incur any liability for any use of the Copernicus
WorldDEM-30.

Contains modified Copernicus Sentinel data 2026.

three.js, MIT License.
```

"© OpenStreetMap contributors" must also be visible on the loading screen or map, without searching for it.

### Licence files

```
LICENSE                       AGPL-3.0 full text
LICENSES/CC-BY-SA-4.0.txt     full text
LICENSES/ODbL-1.0.txt         full text
NOTICE.md                     credits and third-party assets
```

Take the texts from [spdx.org/licenses](https://spdx.org/licenses/) without changing them. Put a short `LICENSE.md` in each folder that is not AGPL, and `SPDX-License-Identifier: AGPL-3.0-or-later` at the top of each code file.

*This section is practical guidance, not legal advice. Ask your school's legal or technology-transfer office to confirm who owns student work and whether school names may be used.*

## 13. Roadmap

| Step | Result | Finished when |
|---|---|---|
| 0. Foundation | Private repository, CI, prototype imported and tagged | The current game runs from the repository |
| 1. Split | `shared/sim`, map and content separated from rendering | The five missions still pass, and `sim` runs without a browser |
| 2. Two players | Server, prediction, interpolation | Two phones walk together smoothly on mobile data |
| 3. Twenty players | Interest management, bots, limits | 20 bots for 30 minutes within the budget of section 7 |
| 4. Accounts | Student login, saved progress | Progress survives a server restart |
| 5. Voice | Proximity voice and moderation | All conditions in section 5 are met |
| 6. World | Shared NPCs, combat, missions | A full game day works with 20 players |

**In parallel, as soon as photos arrive:** textures (A1), loading by zone (A2), then interiors (A3), starting with Mahelma 3. A2 comes before A3, because interiors are what would make the game heavy.

Combat comes late because it is the hardest part to synchronise. Do not start a step before the previous one is finished.

## 14. Checklist before going public

**Decide**

- [ ] AGPL or MIT for the code
- [ ] Sign-off or contributor licence agreement
- [ ] Contact address for conduct and security

**Permission**

- [ ] Schools informed about the use of their names
- [ ] Ownership of student work checked

**Files**

- [ ] `README.md` with a screenshot and three commands to run the game
- [ ] `LICENSE`, `LICENSES/`, `NOTICE.md`
- [ ] `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`
- [ ] `.github/CODEOWNERS`, issue and pull request templates

**Safety**

- [ ] No secret, private photo or reference image, including in the Git history
- [ ] Test helpers (`ENDLESS_RUN`, `TEST_JUMP`) turned off by default
- [ ] Branch rules and CI active

**Welcome**

- [ ] 10 issues labelled `good first issue`, at least half of them not about code
