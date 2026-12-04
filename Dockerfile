FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY app.js ./
COPY controllers ./controllers
COPY data ./data
COPY middlewares ./middlewares
COPY public ./public
COPY routes ./routes
COPY utils ./utils

ENV NODE_ENV=production
EXPOSE 3000

USER node

CMD ["node", "app.js"]
