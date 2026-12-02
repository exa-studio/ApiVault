# syntax=docker/dockerfile:1

# Bun manages dependencies and scripts; Node.js runs Next.js, which is the
# runtime Next officially supports for `next build` and the standalone server.
FROM oven/bun:1.4.5-alpine AS bun

FROM node:24-alpine AS deps
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Used by docker-compose.dev.yml: the source is bind-mounted over /app, while
# node_modules stays in the image (an anonymous volume keeps the mount from hiding it).
FROM deps AS dev
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["bun", "run", "dev", "--hostname", "0.0.0.0"]

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
	NEXT_TELEMETRY_DISABLED=1 \
	HOSTNAME=0.0.0.0 \
	PORT=3000

# Configuration (API_URL, GOOGLE_CLIENT_ID) is injected when the
# container starts: see .env.example. Nothing environment-specific is baked in.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
