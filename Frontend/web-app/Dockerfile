FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY landing/package.json ./landing/package.json
COPY web-app/package.json ./web-app/package.json
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_LANDING_URL=http://localhost:3002
ENV NEXT_PUBLIC_LANDING_URL=$NEXT_PUBLIC_LANDING_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build --workspace @clothing/web-app

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV CLOTHING_MOCK_DB=/data/catalog.json
COPY --from=build --chown=node:node /app/web-app/.next/standalone ./
COPY --from=build --chown=node:node /app/web-app/.next/static ./web-app/.next/static
COPY --from=build --chown=node:node /app/web-app/public ./web-app/public
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "web-app/server.js"]
