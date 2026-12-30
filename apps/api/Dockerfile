# Build context: repository root.
FROM node:22.23.5-alpine AS build
RUN npm install --global pnpm@11.29.1
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter api...
RUN pnpm --filter api run build

FROM node:22.23.5-alpine AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4324
WORKDIR /app
# The bundle is self-contained, so no dependencies are installed here.
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 4324
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/server.mjs"]
