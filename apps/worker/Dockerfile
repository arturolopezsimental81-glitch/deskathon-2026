# Zene worker: agents, scene assembly and the job loop. Build context: the repo root.
# No Chromium here: screenshots belong to the renderer service (RF-WRK-02). No port is exposed.
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --prod --filter "@zene/worker..."
ENV NODE_ENV=production
USER node
CMD ["node", "--experimental-strip-types", "apps/worker/src/main.ts"]
