# Pole Simulator

**The university campus of Sidi Abdellah, Algiers, as an online game built by its students.**

Walk through the real campus from a phone or a laptop, meet your friends on the map, talk to whoever is near you, play Loup-Garou in the square, order food from a rider, or fight until the ambulance comes. No installation: **[polesimulator.online](https://polesimulator.online)**

![The campus seen from above: the Library, the Auditorium and the schools](docs/images/campus.webp)

Outside, the campus is real: its buildings, roads and heights come from open maps, satellites, measurements and photos. **Inside, it is waiting for you.** Every main door can be opened, and behind most of them hangs this banner:

![Three phones: the door of ENSIA, the empty hall behind it, and the banner "Waiting for the community"](docs/images/inside.webp)

You know what your school, your residence or your restaurant looks like. Help us build it.

## The idea

One campus is the start. The code does not care which one: a building is a folder, a campus is a folder of buildings. Students of other schools can add theirs, and one day the campuses connect into a digital twin of student Algiers.

## Take part

You do not have to write code.

| You can | Start here |
|---|---|
| Take photos and measure | [From real to game](docs/REAL_TO_GAME.md) |
| Build the inside of a building | [places/](places/README.md) |
| Write code, or repair a bug | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Suggest an idea or report a bug | In the game: menu, **Ideas and bugs**. Or open an issue |
| Add another campus | [Another campus](places/README.md#another-campus) |

## Run it

You need [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io) 12.

```bash
pnpm install
pnpm online        # build and play on http://localhost:2567
pnpm dev           # while you work: reloads on every change, single player
```

Before a pull request: `pnpm typecheck && pnpm test && pnpm build`.

## How it is made

```
places/          one folder for each building. Most contributions happen here
apps/client      what you see: Three.js, phone first
apps/server      the shared world: Node and Colyseus. It decides everything, the phones only show it
packages/shared  the rules both sides run: walking, fights, riders, Loup-Garou
packages/content names, texts and items, as data
packages/map     the map as data
pipeline/        turns open data into the map
tools/           photos to textures, simulated players
deploy/          updates without disconnecting anybody
docs/            architecture, photos, what is still unknown
```

The server holds up to 200 players in one world. Each phone receives only what is near it, 20 times a second, and voices go directly from phone to phone. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Licence

The game is free software and stays that way. Whoever runs a changed version online must share its source.

| What | Licence |
|---|---|
| Code | [AGPL-3.0-or-later](LICENSE) |
| Textures, texts, pictures, models | [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt) |
| Map data | [ODbL 1.0](LICENSES/ODbL-1.0.txt), © OpenStreetMap contributors |

All credits are in [NOTICE.md](NOTICE.md). This is a student project. It is not an official product of the schools, the residences or the businesses it shows.
