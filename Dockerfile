FROM oven/bun:1.3 AS build
WORKDIR /app
COPY package.json ./
RUN bun install
COPY . .
RUN bun run build
FROM oven/bun:1.3
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /app/data && chown -R bun:bun /app/data
USER bun
EXPOSE 3000
CMD ["bun","run","start"]
