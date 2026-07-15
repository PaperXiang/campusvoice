# 校园反馈墙

一个自建的校园问题反馈墙 MVP：匿名提交、审核公开、处理进度与查询码追踪。

## 技术栈

- Web：Vue 3、Vite、TypeScript、Pinia、Vue Router、Element Plus
- API：NestJS、Fastify、Prisma、PostgreSQL、Redis
- 图片：已有 SanYue IMGHub（由 API 服务端代理调用）

## 快速开始

1. 复制环境变量：`Copy-Item .env.example .env`
2. 填写 PostgreSQL、Redis、IMGHub 与管理员密钥配置。
3. 安装依赖：`corepack pnpm install`
4. 生成 Prisma 客户端：`corepack pnpm db:generate`
5. 执行迁移：`corepack pnpm db:migrate`
6. 启动：`corepack pnpm dev`

- Web：`http://localhost:5173`
- API：`http://localhost:3000/api`
- Swagger：`http://localhost:3000/docs`

## 管理接口

首版使用 `x-admin-key` 请求头保护管理接口。生产环境接入学校 SSO 后，再替换为账号与角色权限体系。

## 图片上传

IMGHub 的调用仅发生在 API 服务端。未审核图片默认不在公开反馈墙返回；请根据你部署的 IMGHub API 调整 `.env` 中的上传路径、认证头与删除路径。