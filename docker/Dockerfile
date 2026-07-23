# docker/Dockerfile — optimized version

# ──────────────────────────────────────────────────────────────
# STAGE 1: Builder
# ──────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma

RUN npm ci

ENV DATABASE_URL="postgresql://user:password@localhost:5432/db"

# Generate the client ONCE here — both builder and runtime
# share the same base (node:22-alpine), so the generated
# binary is compatible in both stages.
RUN npx prisma generate

COPY . .

RUN npm run build

# ──────────────────────────────────────────────────────────────
# STAGE 2: Runtime — does NOT install Prisma CLI
# ──────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime

WORKDIR /app

RUN addgroup -g 1001 nodejs && adduser -S nodejs -u 1001

COPY package*.json ./

# Skip postinstall scripts because @prisma/client is already
# pre-generated and copied from the builder stage — no production
# package relies on install hooks to function.
RUN npm ci --omit=dev --ignore-scripts

# Copy the ALREADY GENERATED client from the builder — includes
# the correct native binaries since both stages share the same alpine base
COPY --from=builder /app/generated ./generated

COPY --from=builder /app/dist ./dist

COPY --from=builder /app/prisma ./prisma

COPY --from=builder /app/prisma.config.mjs ./prisma.config.mjs

RUN chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

CMD ["node", "dist/server.js"]
