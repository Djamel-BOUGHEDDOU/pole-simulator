#!/usr/bin/env bash
# Sets who can open the admin panel, from ADMIN_EMAIL and ADMIN_PASSWORD in .env. Only a hash leaves this computer. No restart needed.
set -euo pipefail
cd "$(dirname "$0")/../apps/server"
to=$(sed -n "s/^DEPLOY_SSH=['\"]\{0,1\}\([A-Za-z0-9@._-]*\).*/\1/p" ../../.env)
[ -n "$to" ] || { echo "DEPLOY_SSH is missing in .env"; exit 1; }
keys=$(node --import tsx src/admin-keys.ts)
printf '%s' "$keys" | ssh -i ~/.ssh/polelife_deploy -o IdentitiesOnly=yes -o BatchMode=yes "$to" "docker exec -i \$(docker ps -q -f name=^pole-life-blue -f name=^pole-life-green | head -1) sh -c 'umask 077; cat > /data/admin.new && mv /data/admin.new /data/admin.json'"
echo "Done. Everybody who was logged in must log in again."
