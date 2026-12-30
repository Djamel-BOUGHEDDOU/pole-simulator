#!/usr/bin/env bash
# Builds the game and puts what the server needs in one file: deploy/out/pole-life.tar.gz. Does not touch apps/client/dist.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf deploy/out && mkdir -p deploy/out/app/apps/client
(cd apps/client && npx vite build --outDir ../../deploy/out/app/client --emptyOutDir)
git archive HEAD package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json packages apps/server apps/client/package.json deploy/Dockerfile deploy/compose.yml | tar -x -C deploy/out/app
mv deploy/out/app/deploy/* deploy/out/app/ && rmdir deploy/out/app/deploy
tar -czf deploy/out/pole-life.tar.gz -C deploy/out/app .
ls -lh deploy/out/pole-life.tar.gz
