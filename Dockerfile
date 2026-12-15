FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
FROM base AS build
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci && npm run db:generate
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
FROM build AS migrate
CMD ["npm","run","db:deploy"]
FROM build AS deps
RUN npm prune --omit=dev --ignore-scripts
FROM base AS runtime
ENV NODE_ENV=production PORT=4000
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=20s --timeout=5s CMD node -e "fetch('http://localhost:4000/health/ready').then(r=>process.exit(r.ok?0:1))"
CMD ["node","dist/server.js"]
