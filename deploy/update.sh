#!/usr/bin/env bash
# Runs on the server. Nobody is disconnected: the new version starts next to the old one, and players move over only once it answers.
#   deploy/update.sh             take main from GitHub, build, switch
#   deploy/update.sh --no-fetch  build what is here
#   deploy/update.sh --back      return to the version before, without building
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-}" != --no-fetch ] && [ "${1:-}" != --back ] && [ -z "${FETCHED:-}" ]; then git pull --ff-only --tags origin main; FETCHED=1 exec bash deploy/update.sh "$@"; fi # start again: this file may have changed

main() {
  mkdir -p ../state
  exec 9>../state/lock; flock -n 9 || { echo "Another update is running."; exit 1; }
  [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -ge 900 ] || { echo "Less than 900 MB of memory free: not now, other sites run here."; exit 1; }
  [ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 5 ] || { echo "Less than 5 GB of disk free: not now."; exit 1; }
  local old next
  old=$(grep -oE 'blue|green' ../state/active.conf 2>/dev/null || true)
  [ "$old" = blue ] && next=green || next=blue

  if [ "${1:-}" = --back ]; then docker image inspect "pole-life-game:$next" >/dev/null 2>&1 || { echo "There is no version before."; exit 1; }
  else nice -n 15 docker compose -p pole-life -f deploy/compose.yml build --quiet "game-$next"; fi

  dc up -d --no-build --no-deps --force-recreate "game-$next"
  if ! healthy "pole-life-$next"; then
    echo "The new version does not answer. Nothing changed for the players. Its last words:"
    docker logs --tail 20 "pole-life-$next" || true
    docker rm -f "pole-life-$next" >/dev/null
    exit 1
  fi

  echo "map \$server_port \$game { default game-$next; }" > ../state/active.new && mv ../state/active.new ../state/active.conf
  if [ -n "$(docker ps -q -f name='^pole-life-gate$')" ]; then docker exec pole-life-gate nginx -c /gate.conf -s reload
  else # the first time: the old way had no front door, so its players have to reload
    docker rm -f pole-life-game >/dev/null 2>&1 || true
    dc up -d --no-build --no-deps gate
  fi
  sleep 1
  door || { sleep 3; door; } || { echo "The front door does not answer!"; if [ -n "$old" ]; then echo "map \$server_port \$game { default game-$old; }" > ../state/active.conf; docker exec pole-life-gate nginx -c /gate.conf -s reload; fi; exit 1; }

  if [ -n "$old" ] && [ -n "$(docker ps -q -f name="^pole-life-$old$")" ]; then
    for _ in $(seq 20); do [ "$(hand_over "pole-life-$old")" = 0 ] && break; sleep 1; done
    docker stop -t 5 "pole-life-$old" >/dev/null && docker rm "pole-life-$old" >/dev/null
  fi
  echo "Online: $(git describe --tags --always) on $next"
  clean
}

dc() { docker compose -p pole-life -f deploy/compose.yml "$@"; }
door() { curl -fsS -m 5 -o /dev/null http://127.0.0.1:2570/health; }
healthy() { for _ in $(seq 60); do [ "$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null)" = healthy ] && return 0; sleep 1; done; return 1; }
# tells the old version to send its players over, and says how many are still there
hand_over() { docker exec "$1" node -e "fetch('http://localhost:8080/handover',{method:'POST',headers:{'x-inspector':'1'}}).then(r=>r.json()).then(r=>console.log(r.left),()=>console.log(0))" 2>/dev/null || echo 0; }
# Only our own images. The build cache is shared, but holds nothing that runs: at most 800 MB of it stays, not counting what our images use, the most recent.
clean() {
  docker image prune -f --filter label=app=pole-life >/dev/null || true
  docker builder prune -af --max-used-space 800MB 2>/dev/null | tail -1 || true
  df -h / | tail -1 | awk '{print "Disk: " $4 " free of " $2}'
}
main "$@"; exit
