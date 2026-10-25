# Editor-Oberfläche: statisch gebaut, von nginx ausgeliefert.
FROM node:26-bookworm-slim AS build
RUN npm install -g pnpm@12.15.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm fonts:check \
  && pnpm --filter @abgen/model --filter @abgen/render --filter @abgen/generators --filter @abgen/text --filter @abgen/web build

FROM nginx:1.29-alpine AS runtime
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY docker/web-nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
