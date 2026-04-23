# Multi-stage build for self-hosting Undraft.
FROM node:22-alpine AS builder

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY packages/api/package.json packages/api/
COPY packages/overlay/package.json packages/overlay/
COPY packages/dashboard/package.json packages/dashboard/
COPY packages/cli/package.json packages/cli/

RUN pnpm install --frozen-lockfile

COPY packages/api/ packages/api/
COPY packages/overlay/ packages/overlay/
COPY packages/dashboard/ packages/dashboard/
COPY packages/cli/ packages/cli/

ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID

RUN pnpm --filter @undraft/overlay build
RUN pnpm --filter @undraft/dashboard build
RUN pnpm --filter @undraft/api build

FROM node:22-alpine AS runner

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app
COPY --from=builder /app/pnpm-workspace.yaml /app/package.json /app/pnpm-lock.yaml ./
COPY --from=builder /app/packages/api/package.json packages/api/
COPY --from=builder /app/packages/overlay/package.json packages/overlay/
COPY --from=builder /app/packages/dashboard/package.json packages/dashboard/

RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/packages/api/dist/ packages/api/dist/
COPY --from=builder /app/packages/overlay/dist/ packages/overlay/dist/
COPY --from=builder /app/packages/dashboard/dist/ packages/dashboard/dist/

ENV PORT=3001
EXPOSE 3001

CMD ["node", "packages/api/dist/server.js"]
