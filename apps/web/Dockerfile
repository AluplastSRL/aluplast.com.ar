# Build context: repository root.
FROM node:22.23.5-alpine AS build
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@11.29.1
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter web...
RUN pnpm --filter web run build
RUN pnpm --filter web deploy --prod /out

FROM node:22.23.5-alpine AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 4321
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/server/entry.mjs"]
