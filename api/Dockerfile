# Imagen de la API para el perfil "app" de docker-compose (HU-E2: healthcheck contra /health).
# Para el desarrollo local no hace falta: ver README.
FROM node:22-alpine

WORKDIR /app

# Dependencias (incluye la CLI de Prisma, necesaria para "migrate deploy" al arrancar).
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

# Al arrancar: migraciones → carga idempotente del CSV (opcional) → API.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/main"]
