# Putting the game online

The game was first called Pole Life. The container, the volume and the folder on the server keep that name, because renaming the volume would lose what players wrote. So do the `polelife…` keys in the browser, which hold saved games.

Three containers on the owner's server: `pole-life-gate`, the front door, and `pole-life-blue` or `pole-life-green`, the game. **Other containers there are in production: never touch them.** No `docker system prune`, no `docker stop $(docker ps -q)`, no change to Docker itself. Only `-p pole-life` and those three names, and only when the owner asks.

The server has a copy of the repository in `~/pole-life/src`, with a GitHub key that can only read it. `main` is what is online. After a merge and a push:

    ssh -i ~/.ssh/polelife_deploy <user>@<server> pole-life/src/deploy/update.sh
    ... update.sh --back      # the version before, in seconds

Nobody is disconnected:

1. The new version is built with low priority and starts next to the old one. If it does not answer, it is removed and nothing changed.
2. The front door sends new connections to it.
3. The old version writes down where everybody is, each under a secret ticket that only that phone has, and tells the phones to move. They are back at the same place in a fraction of a second. A page too old for the new version reloads by itself.
4. The old version is removed. Old images go, and at most 800 MB of build cache stays. That cache is shared with the other projects, and only makes their next build slower.

Only a round of Loup-Garou in progress is lost. The update refuses when memory or disk is short. Other commands, there:

    docker logs --tail 50 pole-life-blue
    docker exec pole-life-blue node --import tsx src/logs.ts   # ping and FPS of the players

The web server with the certificate passes `https://<domain>` to `127.0.0.1:2570`, WebSocket included, and sets `X-Forwarded-For`. It also sets `X-Forwarded-Proto`.

The site file is `nginx.conf`, copied there by the owner.

The admin panel is `https://admin.<domain>` and nowhere else (`ADMIN_HOST` in `compose.yml`). It does not exist until the owner writes `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (see `.env.example`) and runs this. Only a hash is sent. Run it again after any change, no restart needed:

    bash deploy/admin.sh

Contributors log in at the same address and see only what players ask for, and only what the owner has moved out of "new", without names. The owner adds and removes them in the panel, under Contributors. The server allows them the few addresses in `CONTRIBUTOR` in `admin.ts` and refuses all others, so a new page of the panel is closed to them until it is added there.

To close it again: `docker exec pole-life-blue rm /data/admin.json`.

 Logs and ideas of players are in the volume `pole-life_data`: never delete it.
