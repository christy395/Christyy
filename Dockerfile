# Build a repeatable NEXUS RP-branded Worldhood preview.
FROM node:22-bookworm-slim AS build

ARG WORLDHOOD_COMMIT=04d55256545ed3498ad893a203df2cdb1a0dac78
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY scripts/brand-nexus.mjs /app/scripts/brand-nexus.mjs
COPY src/nexus-online.js /app/worldhood/src/nexus-online.js
COPY scripts/build-game-manifest.mjs /app/scripts/build-game-manifest.mjs

RUN git init /app/worldhood \
    && git -C /app/worldhood remote add origin https://github.com/worldhood/worldhood.git \
    && git -C /app/worldhood fetch --depth 1 origin "${WORLDHOOD_COMMIT}" \
    && git -C /app/worldhood checkout --detach FETCH_HEAD

COPY public/ /app/worldhood/public/

RUN node --check /app/scripts/build-game-manifest.mjs \
    && node --check /app/worldhood/public/sw.js \
    && node /app/scripts/brand-nexus.mjs /app/worldhood

WORKDIR /app/worldhood
RUN npm ci && npm run build && node /app/scripts/build-game-manifest.mjs /app/worldhood/dist

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/worldhood/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
