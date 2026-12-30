# Putting the game online

One container, `pole-life-game`, on the owner's server. **Other containers there are in production: never touch them.** No `docker system prune`, no `docker stop $(docker ps -q)`, no change to Docker itself. Only commands with `-p pole-life` or `pole-life-game`, and only when the owner asks.

    bash deploy/pack.sh                       # on the laptop, from a commit
    # send deploy/out/pole-life.tar.gz to ~/pole-life on the server, unpack, then there:
    docker compose -p pole-life up -d --build
    docker compose -p pole-life logs --tail 50
    docker compose -p pole-life exec game node --import tsx src/logs.ts   # ping and FPS of the players

The web server with the certificate passes `https://<domain>` to `127.0.0.1:2570`, WebSocket included, and sets `X-Forwarded-For`. The inspector is closed from outside. Logs and ideas of players are in the volume `pole-life_data`: never delete it.
