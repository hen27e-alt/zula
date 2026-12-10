FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm -r build
ENV NODE_ENV=production ENGINE_HOST=0.0.0.0
EXPOSE 8004
CMD ["pnpm", "--filter", "@zula/lipsync-engine", "start"]
