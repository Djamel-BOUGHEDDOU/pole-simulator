# Built on the server from the repository, see update.sh
FROM node:24-slim AS base
WORKDIR /app
RUN npm install -g pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY packages packages
COPY apps apps
COPY places places

FROM base AS client
COPY assets assets
RUN pnpm install --frozen-lockfile --filter pole-simulator --filter "@pole/client..." && pnpm build

FROM base
LABEL app=pole-life
RUN pnpm install --prod --frozen-lockfile --filter "@pole/server..." && mkdir /data && chown node:node /data
COPY --from=client /app/apps/client/dist client
ENV NODE_ENV=production PORT=8080 CLIENT_DIR=/app/client DATA_DIR=/data
USER node
WORKDIR /app/apps/server
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --start-interval=1s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--max-old-space-size=400", "--import", "tsx", "src/main.ts"]
