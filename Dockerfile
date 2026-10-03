# syntax=docker/dockerfile:1
#
# HANYA UNTUK DEPLOY. Development lokal pakai `pnpm dev` — jangan build image
# ini untuk mengecek perubahan sehari-hari (lambat, dan tidak perlu).
#
# Build:  docker build -t prototype --build-arg VITE_APP_NAME="Nama Klien" --build-arg VITE_THEME=navy .
# Run:    docker run -p 8080:80 prototype
#
# VITE_* dibaca saat BUILD (Vite menanamnya ke bundle), bukan saat container
# jalan — ganti nilainya berarti build ulang image.

FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.12.2 --activate

# Manifest dulu supaya layer install ter-cache selama dependensi tidak berubah.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/prototype/package.json apps/prototype/
COPY packages ./packages
RUN pnpm install --frozen-lockfile

COPY . .

ARG VITE_USE_MOCK=true
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_APP_NAME="Ozwals Prototype"
ARG VITE_THEME=sky
ENV VITE_USE_MOCK=$VITE_USE_MOCK \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_NAME=$VITE_APP_NAME \
    VITE_THEME=$VITE_THEME

# @ozwals/config dikonsumsi dari dist/, jadi dibangun dulu.
RUN pnpm --filter @ozwals/config build && pnpm --filter @ozwals/prototype build

FROM nginx:1.27-alpine AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/prototype/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/healthz || exit 1
