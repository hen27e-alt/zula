FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm -r build
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@zula/worker", "start"]
