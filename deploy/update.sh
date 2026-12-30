#!/usr/bin/env bash
# Runs on the server: takes main from GitHub, builds, then replaces only the game. The old version plays on until the new one is built.
#   deploy/update.sh             update
#   deploy/update.sh --no-fetch  build what is here
set -euo pipefail
cd "$(dirname "$0")/.."
[ "${1:-}" = --no-fetch ] || git pull --ff-only origin main
[ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -ge 900 ] || { echo "Less than 900 MB of memory free: not now, other sites run here."; exit 1; }
[ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 5 ] || { echo "Less than 5 GB of disk free: not now."; exit 1; }
dc() { docker compose -p pole-life -f deploy/compose.yml "$@"; }
docker image inspect pole-life-game >/dev/null 2>&1 && docker tag pole-life-game pole-life-game:previous
nice -n 15 docker compose -p pole-life -f deploy/compose.yml build --quiet
dc up -d
for _ in $(seq 30); do
  if [ "$(docker inspect -f '{{.State.Health.Status}}' pole-life-game)" = healthy ]; then echo "Online: $(git describe --tags --always)"; exit 0; fi
  sleep 2
done
echo "The new version does not answer: going back to the previous one."
docker tag pole-life-game:previous pole-life-game && dc up -d --no-build
exit 1
