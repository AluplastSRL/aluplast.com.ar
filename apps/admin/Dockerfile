# Build context: repository root.
FROM node:22.23.5-alpine AS build
RUN npm install --global pnpm@11.29.1
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter admin...
RUN pnpm --filter admin run build
RUN pnpm --filter admin deploy --prod /out

FROM node:22.23.5-alpine AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4323
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 4323
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["./node_modules/.bin/srvx", "serve", "--prod", "--static=../client", "--entry", "dist/server/server.js"]
