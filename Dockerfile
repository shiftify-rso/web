# Shiftify web: SvelteKit static build served by unprivileged nginx (non-root, port 8080).
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31.7-alpine
# Alpine fixes reach the base image only when upstream rebuilds it; take them now.
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/shiftify/security-headers.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 8080
