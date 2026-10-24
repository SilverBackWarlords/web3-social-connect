FROM node:20-alpine

WORKDIR /app

# Copy pre-installed node_modules and files directly from your host
COPY package*.json ./
COPY node_modules/ ./node_modules/
COPY server.js ./
COPY public/ ./public/
COPY dist/ ./dist/

# Install PM2 globally (this is lightweight)
RUN npm install pm2 -g

# PM2+ Web Dashboard Integration Keys
ENV PM2_PUBLIC_KEY=ir4xnv1s5nllod6
ENV PM2_SECRET_KEY=dft3v6ttii2r1k0
ENV INSTANCE_NAME=docker-sovereign-backend

EXPOSE 3000

CMD ["pm2-runtime", "server.js"]

