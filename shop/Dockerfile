# Production image: Next.js standalone + Payload. VPS (Oracle Cloud Always Free гэх мэт) дээр docker compose-оор ажиллана.
# Өгөгдөл: Postgres (compose дахь db), зураг: /data/media volume. Заавар: ../DEPLOY.md

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.27.0 --activate

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-ийн үед өгөгдлийн сан, нууц түлхүүр хэрэггүй: зөвхөн Payload-ийн тохиргоог уншихад хуурамч утга өгнө.
# Жинхэнэ утгууд нь ажиллах үед .env-ээс орно (image-д хадгалагдахгүй).
RUN BUILD_STANDALONE=1 \
    DATABASE_URL=postgres://build:build@127.0.0.1:1/build \
    PAYLOAD_SECRET=build-time-placeholder \
    pnpm build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 MEDIA_DIR=/data/media
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs \
    && mkdir -p /data/media && chown -R nextjs:nodejs /data
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
