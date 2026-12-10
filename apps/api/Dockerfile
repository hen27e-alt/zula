FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm -r build
ENV NODE_ENV=production API_HOST=0.0.0.0 API_PORT=4100
EXPOSE 4100
CMD ["pnpm", "--filter", "@zula/api", "start"]
