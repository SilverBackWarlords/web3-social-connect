FROM node:20-alpine AS builder

WORKDIR /app
ENV NODE_OPTIONS="--max-old-space-size=1024"

# Copy package manifests only
COPY package*.json ./

# Clean production install skipping heavy dev/optional native binaries
RUN npm install express stripe cors helmet axios ethers --production --no-optional --ignore-scripts --legacy-peer-deps && npm cache clean --force

# Copy pre-built production assets
COPY server.js ./
COPY public/ ./public/
COPY dist/ ./dist/

EXPOSE 3000

CMD ["node", "server.js"]
