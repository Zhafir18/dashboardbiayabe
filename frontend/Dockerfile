# Build di laptop, JANGAN di server 1 GB RAM.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.28-alpine
RUN apk add --no-cache openssl
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 sertifikat.sh /docker-entrypoint.d/40-sertifikat.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-sertifikat.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80 443
