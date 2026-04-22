FROM node:20-alpine AS builder
WORKDIR /app

# Install Deno in builder
RUN apk add --no-cache curl unzip && \
    curl -fsSL https://deno.land/install.sh | DENO_INSTALL=/usr/local sh

COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app

# Copy Deno binary from builder
COPY --from=builder /usr/local/bin/deno /usr/local/bin/deno

COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
ENV NODE_ENV=production
EXPOSE 3010
RUN addgroup -S metis && adduser -S metis -G metis
USER metis
CMD ["node", "dist/index.js"]
