# 生产部署

本部署将镜像内的 Caddy 限制为本机 HTTP 服务；宿主机现有 Nginx 负责 TLS 证书、HTTPS 和公网入口。PostgreSQL、Redis 与 IMGHub 均使用外部托管服务。

## 1. 服务器要求

推荐 Ubuntu 22.04/24.04，并安装 Docker Engine、Buildx 和 Docker Compose Plugin。

- Nginx 监听公网 TCP 443；若证书续签使用 HTTP-01，也需监听 TCP 80。
- Docker 应用仅绑定 `127.0.0.1:30080`，无需在防火墙开放 30080、3000、5432 或 Redis 端口。
- PostgreSQL 与 Redis 仅允许应用服务器的出口 IP 访问。

## 2. 上传项目

```bash
git clone <your-repository-url> /opt/campus-feedback-wall
cd /opt/campus-feedback-wall
```

也可以将整个项目目录上传到 `/opt/campus-feedback-wall`，不要上传本机的 `node_modules`、`dist` 和 `.env`。

## 3. 配置环境变量

```bash
cd /opt/campus-feedback-wall
cp .env.production.example .env.production
nano .env.production
```

必须修改：

- `CORS_ORIGIN`：对外 HTTPS 地址，例如 `https://feedback.example.com`
- `ADMIN_API_KEY`
- `DATABASE_URL`
- `REDIS_URL`
- `IMGHUB_BASE_URL`
- `IMGHUB_API_KEY`

`SITE_ADDRESS` 必须保持 `:80`。生产管理员密钥使用长随机值，例如：

```bash
openssl rand -hex 32
```

不要把 `.env.production` 提交到 Git。

### 1Panel 数据库/Redis 容器网络

`DATABASE_URL` 或 `REDIS_URL` 使用 `1Panel-postgresql-3zbE` 这类容器名时，应用容器必须加入同一个 Docker 网络。生产 Compose 默认加入 `1panel-network`。

若实际网络名不同，在环境文件中设置 `DB_NETWORK`。在服务器执行以下命令获取名称：

```bash
docker inspect 1Panel-postgresql-3zbE --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}'
```

例如命令输出 `1panel-network` 时，无需额外设置；输出其他名称时：

```dotenv
DB_NETWORK=实际网络名
```

## 4. 配置 Nginx

将 `feedback.example.com` 替换为实际域名，并填入现有证书路径：

```nginx
server {
    listen 80;
    server_name feedback.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name feedback.example.com;

    ssl_certificate     /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;
    client_max_body_size 22m;

    location / {
        proxy_pass http://127.0.0.1:30080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

应用已启用代理信任。代理整个站点即可：镜像内 Caddy 提供前端静态文件，且将 `/api/*`、`/docs*` 转发到 API；不要将 Nginx 的 `/api` 单独转发到 `3000`。

## 5. 启动

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

API 容器启动时会自动执行：

```bash
prisma migrate deploy
```

## 6. 查看状态

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f --tail=200
```

在宿主机确认应用未被公网发布：

```bash
curl -I http://127.0.0.1:30080
```

再通过 Nginx 的公网入口检查：

```bash
curl -I https://你的域名
curl https://你的域名/api/health
```

## 7. 更新版本

```bash
cd /opt/campus-feedback-wall
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

更新前备份 PostgreSQL 和 IMGHub 对象存储。

## 8. 安全

- 不要将 Docker 的 `30080`、API 的 `3000`、PostgreSQL `5432` 或 Redis 端口暴露到公网。
- 不要把数据库密码、Redis 密码、IMGHub Token 或管理员密钥写入 Git。
- 定期备份 PostgreSQL 与 IMGHub 对象存储。