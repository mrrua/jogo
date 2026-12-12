FROM node:22-bookworm-slim AS deps
WORKDIR /opt/jogo
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /opt/jogo
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x
COPY --from=deps /opt/jogo/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build
# Fail the image build if migrate would be missing its engine at runtime
RUN test -x node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x \
  || (echo "Missing Prisma schema-engine binary" && ls -la node_modules/@prisma/engines && exit 1)

FROM node:22-bookworm-slim AS runner
WORKDIR /opt/jogo
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Game times are stored as the wall-clock time players typed and read back the
# same way (see src/lib/calendar.ts). That only holds while the server's zone
# never changes, so pin it.
ENV TZ=UTC
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Standalone first (includes a trimmed node_modules), then restore full
# node_modules so prisma migrate deploy still has schema-engine.
COPY --from=builder /opt/jogo/public ./public
COPY --from=builder /opt/jogo/.next/standalone ./
COPY --from=builder /opt/jogo/.next/static ./.next/static
COPY --from=builder /opt/jogo/node_modules ./node_modules
COPY --from=builder /opt/jogo/prisma ./prisma
COPY --from=builder /opt/jogo/prisma7.config.ts ./prisma7.config.ts
COPY --from=builder /opt/jogo/package.json ./package.json
COPY --from=builder /opt/jogo/package-lock.json ./package-lock.json
COPY --from=builder /opt/jogo/src/generated ./src/generated
COPY --from=builder /opt/jogo/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh

RUN chmod +x ./scripts/docker-entrypoint.sh \
  && test -x node_modules/@prisma/engines/schema-engine-debian-openssl-3.0.x

EXPOSE 3000
ENTRYPOINT ["./scripts/docker-entrypoint.sh"]
