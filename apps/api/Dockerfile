FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --workspace=@vivu/api

COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json apps/api/nest-cli.json ./apps/api/
COPY apps/api/drizzle ./apps/api/drizzle
COPY apps/api/migrations ./apps/api/migrations
COPY apps/api/scripts ./apps/api/scripts
RUN npm run build -w @vivu/api

FROM node:24-alpine AS runner
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --omit=dev --workspace=@vivu/api && npm cache clean --force

COPY --from=builder --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=node:node /app/apps/api/drizzle ./apps/api/drizzle
COPY --from=builder --chown=node:node /app/apps/api/migrations ./apps/api/migrations
COPY --from=builder --chown=node:node /app/apps/api/scripts/migrate.cjs ./apps/api/scripts/migrate.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/environment.cjs ./apps/api/scripts/environment.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/migration-runner.cjs ./apps/api/scripts/migration-runner.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/legacy-schema.cjs ./apps/api/scripts/legacy-schema.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/seed-catalog.cjs ./apps/api/scripts/seed-catalog.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/discovery-source.cjs ./apps/api/scripts/discovery-source.cjs
COPY --from=builder --chown=node:node /app/apps/api/scripts/catalog-places.json ./apps/api/scripts/catalog-places.json

COPY --from=builder --chown=node:node /app/apps/api/scripts/hanoi-restaurants.json ./apps/api/scripts/hanoi-restaurants.json

RUN mkdir -p /app/.private-storage/review-evidence && chown -R node:node /app/.private-storage

ENV NODE_ENV=production
USER node
EXPOSE 8080
CMD ["node", "apps/api/dist/main.js"]
