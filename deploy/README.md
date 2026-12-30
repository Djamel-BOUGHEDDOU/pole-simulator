# Putting the game online

One container, `pole-life-game`, on the owner's server. **Other containers there are in production: never touch them.** No `docker system prune`, no `docker stop $(docker ps -q)`, no change to Docker itself. Only commands with `-p pole-life` or `pole-life-game`, and only when the owner asks.

    bash deploy/pack.sh                       # on the laptop, from a commit
    # send deploy/out/pole-life.tar.gz to ~/pole-life on the server, unpack, then there:
    docker compose -p pole-life up -d --build
    docker compose -p pole-life logs --tail 50
    docker compose -p pole-life exec game node --import tsx src/logs.ts   # ping and FPS of the players

The web server with the certificate passes `https://<domain>` to `127.0.0.1:2570`, WebSocket included, and sets `X-Forwarded-For`. It also sets `X-Forwarded-Proto`.

The site file is `nginx.conf`, copied there by the owner.

The admin panel is `https://admin.<domain>` and nowhere else (`ADMIN_HOST` in `compose.yml`). It does not exist until the owner writes `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (see `.env.example`) and runs this. Only a hash is sent. Run it again after any change, no restart needed:

    bash deploy/admin.sh

To close it again: `docker exec pole-life-game rm /data/admin.json`.

 Logs and ideas of players are in the volume `pole-life_data`: never delete it.
