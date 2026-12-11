# Zene web: Vite build served by nginx. HTTPS comes from the EasyPanel proxy.
# Build context: the repo root.
FROM node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY . .
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
ARG VITE_API_URL="https://api-zene.pluver.com"
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_API_URL=$VITE_API_URL
RUN pnpm install --frozen-lockfile --filter "@zene/web..." \
 && pnpm --filter @zene/web build

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
