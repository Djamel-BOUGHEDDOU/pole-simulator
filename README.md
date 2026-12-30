# Pole Life

Open-world student game on the Sidi Abdellah university pole. Runs in the browser, phone first.

```bash
cd web && python3 -m http.server 8000                # play: http://localhost:8000
python3 tests/prototype/test_prototype.py            # automatic playtest
```

- `web/` the working prototype: `index.html` (all code), `campus.js`, `town.js` (generated, do not edit by hand)
- `pipeline/` Python that generates the two data files
- `tests/prototype/` automatic playtest of the prototype
- `docs/ARCHITECTURE.md` target design, rules and roadmap
- `docs/PHOTOS.md` how to photograph the campus
- `CLAUDE.md` instructions for the coding agent
- `NOTICE.md` data credits that must stay with the game
