# ==============================================================================
# Dependencies are installed from the root package-lock.json (npm workspaces),
# so Docker, CI and Dependabot all resolve the same versions.
# ==============================================================================

# ==============================================================================
# Stage 1 — Build React frontend
# ==============================================================================
FROM node:20-alpine AS frontend-builder
WORKDIR /build
ENV HUSKY=0

ARG VITE_TURNSTILE_SITE_KEY=
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY

COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/
COPY backend/package.json ./backend/
# Root "prepare" runs husky, which is a root devDependency and not installed here.
RUN npm pkg delete scripts.prepare && npm ci --workspace=frontend

# package-lock is generated on Windows and omits Linux Rollup binaries (npm/cli#4828)
RUN set -e; \
    ROLLUP_PKG_JSON=$(node -p "require.resolve('rollup/package.json', { paths: ['./frontend'] })"); \
    ROLLUP_VERSION=$(node -p "require('$ROLLUP_PKG_JSON').version"); \
    NATIVE_PKG="@rollup/rollup-linux-$(node -p process.arch)-musl"; \
    npm install --no-save --no-package-lock --prefix /tmp/rollup-native "$NATIVE_PKG@$ROLLUP_VERSION"; \
    MODULES_DIR=$(dirname "$(dirname "$ROLLUP_PKG_JSON")"); \
    mkdir -p "$MODULES_DIR/@rollup"; \
    cp -r /tmp/rollup-native/node_modules/@rollup/. "$MODULES_DIR/@rollup/"

COPY frontend/ ./frontend/
RUN npm run build --workspace=frontend
# Output: /build/frontend/dist

# ==============================================================================
# Stage 2 — Backend + bundled frontend (single container, single port)
# The Express server serves both the REST API (/api/*) and the built React app.
# ==============================================================================
FROM node:20-bookworm-slim
WORKDIR /app
ENV HUSKY=0

# System deps: openssl (Prisma) + ca-certificates (HTTPS) + xvfb (virtual display for headed browser)
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    xvfb \
    && rm -rf /var/lib/apt/lists/*

# Install backend dependencies (devDependencies included: entrypoint runs the prisma CLI)
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm pkg delete scripts.prepare && npm ci --workspace=backend

WORKDIR /app/backend

# Install Playwright + Chromium (used by the test execution engine)
RUN npx playwright install --with-deps chromium

# Copy backend source & database schema
COPY backend/src ./src
COPY backend/prisma ./prisma
COPY backend/scripts ./scripts

# Copy built React frontend → Express serves it as static files
COPY --from=frontend-builder /build/frontend/dist ./public

# Generate Prisma client (uses ./prisma/schema.prisma)
RUN npx prisma generate

EXPOSE 3000

# Strip Windows CRLF (common on Windows checkouts) then make executable
RUN sed -i 's/\r$//' scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh

# Migrations always run; seed only when RUN_SEED=true (first deploy / dev)
CMD ["scripts/docker-entrypoint.sh"]
