# Contributing

Thank you for building this with us. French, Arabic and English are all welcome in issues. Code and documents are in English.

## Before you start

- **Something small** (a bug, a text, a texture): just do it and open a pull request.
- **Something larger** (the inside of a building, a new game mode): open an issue first and say you are working on it, so that two people do not build the same thing.
- Issues labelled `good first issue` are chosen for a first contribution.

## The way of a change

1. Fork the repository and make a branch: `place/enscs-hall`, `fix/bike-freeze`, `feat/dominoes`.
2. Keep it to one subject. A small pull request is read today, a large one next week.
3. Run `pnpm typecheck && pnpm test && pnpm build`.
4. Play it, on a phone if you can. For anything visible, add a screenshot in portrait, 390 × 844.
5. Open the pull request. The checks run by themselves, and a maintainer reads it. Nobody pushes directly to `main`.

Commit messages look like `feat(enscs): entrance hall`, `fix(voice): …`, `docs: …`, one subject each.

## Where to work, so that nobody is in your way

| I work on | I touch |
|---|---|
| A building | Only `places/<campus>/<building>/` |
| A texture | `assets/textures/<name>/` and `tools/textures/make.py` |
| Names, texts, items | `packages/content` |
| A rule of the world | `packages/shared`, with a test in `tests/unit` |
| Something on the screen | A new file in `apps/client/src/ui` or `apps/client/src/render`, not more lines in `game.js` |

`apps/client/src/game.js` is the old heart of the game and is being emptied step by step. If you touch it, moving your part out into its own file is a contribution in itself.

## Rules that keep the game healthy

1. **The server decides, the phone displays.** A phone sends what the player wants, never a result.
2. **`packages/shared` runs everywhere**: no Three.js, no browser, no Node, no clock, no `Math.random()`. A test checks it.
3. **Never present a guess as real.** If no photo shows it, keep it plain and add a line to `docs/unknowns.md`.
4. **It must run on a cheap phone.** Little geometry, few materials, textures of 1024 pixels at most.
5. **Never commit** raw photos, videos, location data, passwords, or a texture with a face, a licence plate or a name.
6. **Only what you may share**: your own work, or CC0, CC BY, CC BY-SA, MIT, BSD, Apache. Nothing from other games, nothing from Google Maps, Google Earth, Esri or somebody's website. Write the source in `NOTICE.md`.

## Working with an AI agent

Welcome, most of this game was written with one. Point it at [AGENTS.md](AGENTS.md). You are responsible for what it writes: read it, run it, and look at the result in the game.

## Your rights

You keep the copyright of your work. By contributing you license it like the rest: code under AGPL-3.0-or-later, textures, texts and pictures under CC BY-SA 4.0. Sign off your commits with `git commit -s`: it says that you have the right to give this work ([Developer Certificate of Origin](https://developercertificate.org)).

Be kind: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Found a security problem? Not in an issue, please: [SECURITY.md](SECURITY.md).
