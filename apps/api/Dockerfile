# API de Zene (Fastify). Contexto de build: la raíz del repo.
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --prod --filter "@zene/api..."
ENV NODE_ENV=production \
    PORT=3000
USER node
EXPOSE 3000
CMD ["node", "--experimental-strip-types", "apps/api/src/index.ts"]
