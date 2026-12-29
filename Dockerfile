# Build di laptop, JANGAN di server 1 GB RAM.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
# migration + data awal (aman diulang), lalu API
CMD ["sh", "-c", "node dist/database/setup.js && exec node dist/main.js"]
