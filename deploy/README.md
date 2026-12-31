# Putting the game online

The game was first called Pole Life. The container, the volume and the folder on the server keep that name, because renaming the volume would lose what players wrote. So do the `polelife…` keys in the browser, which hold saved games.

One container, `pole-life-game`, on the owner's server. **Other containers there are in production: never touch them.** No `docker system prune`, no `docker stop $(docker ps -q)`, no change to Docker itself. Only commands with `-p pole-life` or `pole-life-game`, and only when the owner asks.

The server has a copy of the repository in `~/pole-life/src`, with a GitHub key that can only read it. `main` is what is online. After a merge and a push:

    ssh -i ~/.ssh/polelife_deploy <user>@<server> pole-life/src/deploy/update.sh

It builds with low priority while the old version plays on, replaces only the game (players are cut off for a few seconds), and goes back to the previous version if the new one does not answer. It refuses when memory or disk is short. Other commands, there, in `~/pole-life/src/deploy`:

    docker compose -p pole-life logs --tail 50
    docker compose -p pole-life exec game node --import tsx src/logs.ts   # ping and FPS of the players

The web server with the certificate passes `https://<domain>` to `127.0.0.1:2570`, WebSocket included, and sets `X-Forwarded-For`. It also sets `X-Forwarded-Proto`.

The site file is `nginx.conf`, copied there by the owner.

The admin panel is `https://admin.<domain>` and nowhere else (`ADMIN_HOST` in `compose.yml`). It does not exist until the owner writes `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (see `.env.example`) and runs this. Only a hash is sent. Run it again after any change, no restart needed:

    bash deploy/admin.sh

To close it again: `docker exec pole-life-game rm /data/admin.json`.

 Logs and ideas of players are in the volume `pole-life_data`: never delete it.
