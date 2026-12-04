# Image Render : Node 20 + ffmpeg (requis par les stickers, l'audio et le traitement vidéo)
FROM node:20-slim

# ffmpeg est indispensable à fluent-ffmpeg (allfunc/exif.js, case.js).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Les dépendances d'abord : la couche est réutilisée si package.json ne change pas.
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund \
    && npm cache clean --force

COPY . .

# Render fournit le port via $PORT ; 10000 est le défaut Render.
ENV NODE_ENV=production
ENV PORT=10000
EXPOSE 10000

CMD ["node", "server.js"]
