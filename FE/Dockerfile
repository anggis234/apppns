FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_SITE_URL
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
ENV VITE_SITE_URL=$VITE_SITE_URL
ENV NODE_OPTIONS="--max-old-space-size=768"
RUN npm run build

FROM caddy:2-alpine

COPY --from=builder /app/dist /srv/frontend
