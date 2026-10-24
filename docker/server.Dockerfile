# API und Dokumentspeicher
FROM node:26-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
RUN npm install -g pnpm@12.15.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm fonts:check \
  && pnpm --filter @abgen/model --filter @abgen/render --filter @abgen/generators --filter @abgen/text --filter @abgen/server build

FROM node:26-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /app/data/assets && chown -R node:node /app/data
USER node
EXPOSE 3000
# Migrationen beim Start einspielen (abschaltbar über RUN_MIGRATIONS=0).
ENV RUN_MIGRATIONS=1
CMD ["node", "apps/server/dist/index.js"]
