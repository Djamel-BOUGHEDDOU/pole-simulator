# The game is already built: this only installs what the server needs. See deploy/README.md
FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY packages packages
COPY apps apps
RUN pnpm install --prod --frozen-lockfile --filter "@pole/server..." && mkdir /data && chown node:node /data
COPY client client
ENV NODE_ENV=production PORT=8080 CLIENT_DIR=/app/client DATA_DIR=/data
USER node
WORKDIR /app/apps/server
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:8080/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--max-old-space-size=160", "--import", "tsx", "src/main.ts"]
