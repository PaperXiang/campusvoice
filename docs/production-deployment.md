# 生产部署

## 1. 服务器要求

推荐 Ubuntu 22.04/24.04，安装 Docker Engine、Buildx 和 Docker Compose Plugin。服务器至少开放：

- TCP 22：SSH
- TCP 80：HTTP、证书校验
- TCP 443：HTTPS
- UDP 443：HTTP/3（可选）

PostgreSQL、Redis 和 IMGHub 不在本 Compose 中启动，继续使用现有远程服务。

## 2. 域名

将域名 A 记录指向服务器公网 IPv4。等待解析生效后再启动 Caddy。

如果暂时没有域名，可在 `.env.production` 中使用 `SITE_ADDRESS=:80`，通过 `http://服务器IP` 访问；但 PWA 安装和浏览器安全能力在正式环境应使用 HTTPS。

## 3. 上传项目

可使用 Git：

```bash
git clone <your-repository-url> /opt/campus-feedback-wall
cd /opt/campus-feedback-wall
```

也可以将整个项目目录上传到 `/opt/campus-feedback-wall`，不要上传本机的 `node_modules`、`dist` 和 `.env`。

## 4. 配置环境变量

```bash
cd /opt/campus-feedback-wall
cp .env.production.example .env.production
nano .env.production
```

必须修改：

- `SITE_ADDRESS`
- `CORS_ORIGIN`
- `ADMIN_API_KEY`
- `DATABASE_URL`
- `REDIS_URL`
- `IMGHUB_BASE_URL`
- `IMGHUB_API_KEY`

生产管理员密钥请使用长随机值，例如：

```bash
openssl rand -hex 32
```

不要把 `.env.production` 提交到 Git。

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

检查：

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

## 8. 回滚与备份

更新前备份 PostgreSQL。Caddy 证书保存在 `caddy_data` Docker Volume，不要在普通更新时删除该 Volume。

## 9. 安全

- PostgreSQL 与 Redis 只允许应用服务器 IP 访问。
- 不要将 PostgreSQL 5432、Redis 端口直接开放给所有公网地址。
- 正式上线前更换聊天中出现过的数据库密码、Redis 密码、IMGHub Token 和管理员密钥。
- 定期备份 PostgreSQL 和 IMGHub 对象存储。