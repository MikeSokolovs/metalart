# Build from the repository root:  docker build -f apps/api/Dockerfile .
FROM node:24-slim AS build
WORKDIR /repo
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
RUN npm ci
COPY . .
RUN npx prisma generate --schema apps/api/prisma/schema.prisma
RUN NX_DAEMON=false NODE_ENV=production npx nx build api --skip-nx-cache

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/
RUN npm ci --omit=dev --workspace @metalart/api && npm cache clean --force
COPY apps/api/prisma apps/api/prisma
RUN npx prisma generate --schema apps/api/prisma/schema.prisma
COPY --from=build /repo/apps/api/dist apps/api/dist
# Apply pending migrations, then start. Uploaded photos live in UPLOAD_DIR (a volume).
CMD ["sh", "-c", "npx prisma migrate deploy --schema apps/api/prisma/schema.prisma && exec node --max-old-space-size=320 apps/api/dist/main.js"]
