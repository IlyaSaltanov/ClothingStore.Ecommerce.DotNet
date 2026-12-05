# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
COPY landing/package.json ./landing/package.json
COPY web-app/package.json ./web-app/package.json
RUN npm ci

FROM deps AS build-landing
ARG NEXT_PUBLIC_WEB_APP_URL=/shop
ENV NEXT_PUBLIC_WEB_APP_URL=$NEXT_PUBLIC_WEB_APP_URL
COPY landing ./landing
RUN npm run build --workspace @clothing/landing

FROM deps AS build-web-app
ARG NEXT_PUBLIC_BASE_PATH=/shop
ARG NEXT_PUBLIC_LANDING_URL=/
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
ENV NEXT_PUBLIC_LANDING_URL=$NEXT_PUBLIC_LANDING_URL
COPY web-app ./web-app
RUN npm run build --workspace @clothing/web-app

FROM node:22-alpine AS landing
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3002
ENV HOSTNAME=0.0.0.0

RUN addgroup -S nextjs && adduser -S nextjs -G nextjs
COPY --from=build-landing --chown=nextjs:nextjs /app/landing/.next/standalone ./
COPY --from=build-landing --chown=nextjs:nextjs /app/landing/.next/static ./landing/.next/static
COPY --from=build-landing --chown=nextjs:nextjs /app/landing/public ./landing/public

USER nextjs
EXPOSE 3002
CMD ["node", "landing/server.js"]

FROM node:22-alpine AS web-app
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0
ENV CLOTHING_MOCK_DB=/data/catalog.json

RUN addgroup -S nextjs && adduser -S nextjs -G nextjs \
    && mkdir -p /data \
    && chown -R nextjs:nextjs /data
COPY --from=build-web-app --chown=nextjs:nextjs /app/web-app/.next/standalone ./
COPY --from=build-web-app --chown=nextjs:nextjs /app/web-app/.next/static ./web-app/.next/static
COPY --from=build-web-app --chown=nextjs:nextjs /app/web-app/public ./web-app/public

VOLUME ["/data"]
USER nextjs
EXPOSE 3001
CMD ["node", "web-app/server.js"]
