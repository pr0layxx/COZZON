FROM node:24-bookworm-slim AS compile
WORKDIR /site
COPY package*.json ./
RUN npm ci
COPY src ./src
COPY public ./public
COPY index.html tsconfig.json ./
ARG VITE_RAZORPAY_KEY_ID
RUN npm run build && npm prune --omit=dev --ignore-scripts
FROM node:24-bookworm-slim
WORKDIR /site
ENV NODE_ENV=production STOREFRONT_HOST=0.0.0.0
COPY --from=compile /site/dist ./dist
COPY --from=compile /site/node_modules ./node_modules
COPY package.json server.mjs ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=20s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1))"
CMD ["node","server.mjs"]
