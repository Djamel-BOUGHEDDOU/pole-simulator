# Pole Simulator

Open-world student game on the Sidi Abdellah university pole. Runs in the browser, phone first.

```bash
pnpm install
pnpm online                      # build, then play on http://localhost:2567
pnpm typecheck && pnpm test      # more tests: see CLAUDE.md
```

- `apps/client` the game, `apps/server` the world that everybody shares, `packages/` what both use
- `deploy/` how it goes online
- `web/` the first prototype, kept as the reference
- `pipeline/` Python that generates the map data
- `tests/` automatic playtests and unit tests
- `docs/ARCHITECTURE.md` target design, rules and roadmap
- `docs/PHOTOS.md` how to photograph the campus
- `CLAUDE.md` instructions for the coding agent
- `NOTICE.md` data credits that must stay with the game
