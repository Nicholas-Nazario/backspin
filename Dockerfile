FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM build AS catalog
ARG DISCOGS_MASTERS_SNAPSHOT
ARG MUSICBRAINZ_SNAPSHOT
COPY scripts/install-catalog-snapshots.sh /usr/local/bin/install-catalog-snapshots
RUN mkdir /catalog && \
    if [ -n "$DISCOGS_MASTERS_SNAPSHOT$MUSICBRAINZ_SNAPSHOT" ]; then \
      apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && \
      install-catalog-snapshots /catalog "$DISCOGS_MASTERS_SNAPSHOT" "$MUSICBRAINZ_SNAPSHOT" && \
      node --import tsx scripts/build-genre-prevalence.ts /catalog; \
    fi
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 DATABASE_PATH=/data/mystery.sqlite
RUN mkdir /data && chown node:node /data
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=catalog --chown=node:node /catalog /app/catalog
ENV DISCOGS_MASTER_INDEX_PATH=/app/catalog/discogs-masters.sqlite \
    MUSICBRAINZ_INDEX_PATH=/app/catalog/musicbrainz.sqlite
USER node
EXPOSE 3000
CMD ["node","server.js"]
