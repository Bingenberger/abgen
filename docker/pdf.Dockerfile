# PDF-Dienst: rendert die Druckansicht mit headless Chromium (Playwright).
FROM node:26-bookworm-slim AS build
RUN npm install -g pnpm@12.15.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm --filter @abgen/model --filter @abgen/render --filter @abgen/generators --filter @abgen/text --filter @abgen/server build

# Das Playwright-Image bringt Chromium samt Systemabhängigkeiten mit.
FROM mcr.microsoft.com/playwright:v1.64.1-noble AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app /app
USER pwuser
EXPOSE 3001
ENV PORT=3001
CMD ["node", "apps/server/dist/pdf/index.js"]
