# 部署说明

## 现有依赖

- PostgreSQL：现有 `17.3-alpine`
- Redis：现有 `8.8.0`
- 图片：现有 SanYue IMGHub

本项目的 Compose 不重复启动这些服务。

## 数据库准备

创建独立数据库与最小权限账号：

```sql
CREATE USER feedback_app WITH PASSWORD 'replace-me';
CREATE DATABASE feedback_wall OWNER feedback_app ENCODING 'UTF8';
```

将连接串写入根目录 `.env`。如果 PostgreSQL/Redis 运行在 Docker 宿主机，容器中的主机名使用 `host.docker.internal`；如果它们位于其他服务器，则使用对应内网地址。

## IMGHub

根据已部署实例的 API 调整：

- `IMGHUB_UPLOAD_PATH`
- `IMGHUB_UPLOAD_FIELD`
- `IMGHUB_API_KEY_HEADER`
- `IMGHUB_API_KEY_PREFIX`
- `IMGHUB_DELETE_PATH`

后端兼容常见的 `data.url`、`data.key`、`result.url` 等响应结构。若实例返回结构不同，只需调整 `ImgHubStorageService.unwrapPayload`。

## 启动

```powershell
Copy-Item .env.example .env
# 编辑 .env 后：
docker compose up -d --build
```

默认访问 `http://服务器地址:8080`。正式域名可以由服务器现有反向代理转发到 8080，或修改 Web Caddy 配置直接签发 HTTPS 证书。

## 上线前

- 将 `ADMIN_API_KEY` 设置为至少 32 字节的随机值。
- PostgreSQL 和 Redis 仅开放给内网或应用服务器。
- 对数据库和 IMGHub 对象存储配置定期备份。
- 接入校园 SSO 后移除共享管理员密钥。