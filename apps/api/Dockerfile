FROM node:24-alpine
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile

COPY apps/api apps/api
RUN pnpm --filter @feedback/api prisma:generate \
  && pnpm --filter @feedback/api build

ENV NODE_ENV=production
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["sh", "-c", "pnpm prisma:deploy && node dist/main.js"]