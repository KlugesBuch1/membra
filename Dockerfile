FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=build /app/dist ./dist
COPY server/index.mjs server/ai-proxy.mjs server/auth.mjs ./server/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD wget -q -O- http://127.0.0.1:8080/api/health || exit 1
USER node
CMD ["node", "server/index.mjs"]
