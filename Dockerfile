# syntax=docker/dockerfile:1
# =====================================================================
# 前后端一体镜像：
#   阶段 1  构建前端（Vite 静态资源）与后端（NestJS dist + Prisma Client）
#   阶段 2  运行时：Caddy 托管前端并反代同容器 API，启动时先执行数据库迁移
#
# 可配置项（构建参数 / 运行时环境变量见 docker-compose.yml）：
#   --build-arg VITE_API_BASE_URL=/api   前端调用的 API 前缀（默认同源 /api）
#   SITE_ADDRESS                          Caddy 站点地址（如 feedback.example.com，默认 :80）
#   DATABASE_URL / REDIS_URL / ADMIN_API_KEY / CORS_ORIGIN / PORT / IMGHUB_*
# =====================================================================

# ---------- 阶段 1：构建 ----------
FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable

ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile

COPY apps/api apps/api
COPY apps/web apps/web
RUN pnpm --filter @feedback/api prisma:generate \
  && pnpm --filter @feedback/api build \
  && pnpm --filter @feedback/web build

# ---------- 阶段 2：运行时 ----------
FROM node:24-alpine
RUN apk add --no-cache caddy

ENV NODE_ENV=production
ENV PORT=3000

# 仅安装生产依赖（prisma 已归入 dependencies，供启动时执行迁移）
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN corepack enable && pnpm install --frozen-lockfile --prod

WORKDIR /app/apps/api
COPY apps/api/prisma ./prisma
RUN ./node_modules/.bin/prisma generate

COPY --from=build /app/apps/api/dist ./dist
COPY --from=build /app/apps/web/dist /srv

COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY deploy/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80 443
WORKDIR /app/apps/api
ENTRYPOINT ["/entrypoint.sh"]
