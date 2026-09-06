#!/bin/sh
# 一体镜像入口：先执行数据库迁移，再拉起 Caddy（前端 + 反代）与 NestJS API。
set -e

echo "==> [1/3] 应用数据库迁移（prisma migrate deploy）"
./node_modules/.bin/prisma migrate deploy

echo "==> [2/3] 启动 Caddy（站点：${SITE_ADDRESS:-:80}）"
caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &

echo "==> [3/3] 启动 API（端口：${PORT:-3000}）"
exec node dist/main.js
