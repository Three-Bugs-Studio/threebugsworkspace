# The API as Render builds it. The commands are the ones in DEPLOYMENT.md.
FROM node:24-bookworm
RUN npm install --global pnpm@10.26.2
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @threebugs/database build && pnpm --filter @threebugs/api build
CMD ["node", "apps/api/dist/main.js"]
