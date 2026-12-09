FROM node:22-alpine

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

RUN mkdir -p /app/.next /app/node_modules && chown -R node:node /app

USER node

COPY --chown=node:node package.json package-lock.json* ./
RUN npm install

COPY --chown=node:node next.config.ts tsconfig.json ./
COPY --chown=node:node src ./src

EXPOSE 3000

CMD ["npm", "run", "dev"]