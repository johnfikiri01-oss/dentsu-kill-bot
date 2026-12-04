# Déploiement sur Render (plan gratuit)

Le service répond en HTTP sur `$PORT` (requis par Render) et connecte WhatsApp en arrière-plan.
L'ancienne console `index.js` reste disponible avec `npm run bot`.

## Option A — Service web + Dockerfile (recommandé)

Le `Dockerfile` installe ffmpeg, indispensable aux stickers et à l'audio.

1. Render → **New** → **Web Service** → connecte le dépôt GitHub `dentsu-kill-bot`.
2. Runtime : **Docker** (Render détecte le `Dockerfile`).
3. Instance : **Free**.
4. Variables d'environnement :

   | Nom | Valeur | Rôle |
   |---|---|---|
   | `WHATSAPP_NUMBER` | `242065141056` | Numéro à coupler au démarrage (indicatif inclus, sans `+`) |
   | `NODE_ENV` | `production` | Mode production |

   `PORT` est fourni automatiquement par Render, ne pas le définir.

5. **Create Web Service**, puis ouvre l'URL `https://<service>.onrender.com`.

## Option B — Sans Docker (plus rapide, ffmpeg absent)

1. New → **Web Service** → dépôt GitHub.
2. Runtime : **Node**, Build Command : `npm install`, Start Command : `npm start`.
3. Instance Free, même variable `WHATSAPP_NUMBER`.

Les stickers et la conversion audio/vidéo échoueront sans ffmpeg ; le reste fonctionne.

## Coupler WhatsApp

- **Via la page** `https://<service>.onrender.com` : saisis le numéro, le code à 8 caractères s'affiche.
- **Via `WHATSAPP_NUMBER`** : le code apparaît dans les logs Render au démarrage.
- Sur le téléphone : WhatsApp → Appareils connectés → Connecter un appareil →
  Lier avec un numéro de téléphone → saisir le code.

## Limites du plan gratuit, à connaître

| Limite | Effet |
|---|---|
| Mise en veille après 15 min sans requête HTTP | Le bot se déconnecte ; il redémarre à la première visite (environ 1 min) |
| Disque éphémère | `richstore/pairing/<numéro>/creds.json` est perdu à chaque redéploiement → il faut recoupler |
| 512 Mo de RAM | Suffisant pour un compte, pas pour plusieurs sessions simultanées |
| Background worker | Payant (7 $/mois) : c'est pourquoi ce projet utilise un service web |

Pour garder la session après redéploiement : monter un disque persistant (payant) sur
`/app/richstore/pairing`, ou externaliser `creds.json`.

## Vérifier que ça tourne

- `https://<service>.onrender.com/healthz` → `{"ok":true,"bot":true,...}`
- Les logs Render affichent `[web] bot démarré pour <numéro>` puis le code de couplage.
