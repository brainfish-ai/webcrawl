# Stdio MCP server entrypoint for directory build and introspection.
# Local mode needs no API key for initialize and tools/list.
FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json tsconfig.json tsconfig.packages.json ./
COPY packages ./packages
COPY src ./src

RUN npm ci && npm run build && npm prune --omit=dev

ENV WEBCRAWL_MODE=local
ENTRYPOINT ["node", "packages/mcp/dist/bin.js"]
