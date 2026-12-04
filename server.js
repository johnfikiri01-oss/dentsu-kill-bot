/**
 * Point d'entrée Render : sert la page de pairing ET connecte le bot WhatsApp.
 *
 * Pourquoi ce fichier : Render (plan gratuit) exige qu'un service web réponde
 * sur $PORT, sinon il le redémarre. Ce serveur répond immédiatement en HTTP,
 * puis lance le bot (pair.js) en arrière-plan.
 *
 * Variables d'environnement :
 *   WHATSAPP_NUMBER  numéro à coupler au démarrage (optionnel)
 *   PORT             fourni par Render
 *   BOT_DIR          dossier du bot (défaut : ce dossier)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = process.env.BOT_DIR ? path.resolve(process.env.BOT_DIR) : __dirname;
process.chdir(ROOT);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PAIRING_FILE = path.join(ROOT, 'richstore', 'pairing', 'pairing.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const PAGE = fs.readFileSync(path.join(PUBLIC_DIR, 'pairing.html'), 'utf8');

/** État exposé à la page web. */
const state = {
  code: null,
  number: null,
  connected: false,
  botReady: false,
  error: null,
  startedAt: new Date().toISOString(),
};

/** Le numéro demandé depuis la page web, consommé par le bot. */
let requestedNumber = null;
let botStarted = false;

function cleanNumber(input) {
  const digits = String(input || '').replace(/[^0-9]/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

function readPairingFile() {
  try {
    const raw = JSON.parse(fs.readFileSync(PAIRING_FILE, 'utf8'));
    if (raw && raw.code) {
      state.code = raw.code;
      state.number = raw.number || state.number;
      state.startedAt = raw.timestamp || state.startedAt;
    }
  } catch { /* fichier absent ou en cours d'écriture */ }
}

function watchPairingFile() {
  try {
    fs.mkdirSync(path.dirname(PAIRING_FILE), { recursive: true });
    fs.watchFile(PAIRING_FILE, { interval: 1000 }, readPairingFile);
    readPairingFile();
  } catch { /* ignore */ }
}

/**
 * Lance le bot. `startpairing` est le vrai code du bot : il gère la connexion,
 * l'enregistrement des creds et les événements WhatsApp.
 */
async function startBot(number) {
  if (botStarted) return;
  botStarted = true;
  state.number = number;
  state.error = null;
  state.connected = false;

  try {
    const startpairing = require(path.join(ROOT, 'pair.js'));
    // `startpairing` se résout dès que le socket est créé : ce n'est PAS une
    // connexion. La vraie connexion est détectée plus bas (voir connectionWatch).
    await startpairing(number);
    state.botReady = true;
    console.log('[web] socket ouvert pour', number, '- en attente du code');
  } catch (err) {
    botStarted = false;
    state.error = err?.message || String(err);
    console.log('[web] échec du démarrage du bot :', state.error);
  }
}

/**
 * Détecte la vraie connexion WhatsApp en lisant `creds.json`.
 * On ne se fie pas au retour de `startpairing`, qui ne signifie rien de tel.
 */
function watchCreds() {
  if (!state.number) return;
  const credsPath = path.join(ROOT, 'richstore', 'pairing', state.number, 'creds.json');
  fs.watchFile(credsPath, { interval: 1000 }, () => {
    try {
      const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
      if (creds?.me?.id && !state.connected) {
        state.connected = true;
        console.log('[web] WhatsApp connecté pour', state.number);
      }
    } catch { /* fichier en cours d'écriture */ }
  });
}

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 5000) req.destroy();
    });
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(PAGE);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/healthz') {
      json(res, 200, { ok: true, bot: botStarted, ready: state.botReady, connected: state.connected, uptime: process.uptime() });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/pair') {
      const body = await readBody(req);
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch { /* ignore */ }
      const number = cleanNumber(payload.number);
      if (!number) {
        json(res, 400, { error: 'Numéro invalide : 8 à 15 chiffres, indicatif pays inclus.' });
        return;
      }

      // Un seul couplage à la fois : on relance proprement si le numéro change.
      if (botStarted && state.number !== number) {
        json(res, 409, { error: 'Un couplage est déjà en cours. Redémarrez le service pour changer de numéro.' });
        return;
      }

      requestedNumber = number;
      state.code = null;
      state.error = null;
      state.number = number;
      state.connected = false;
      json(res, 202, { number });
      startBot(number);
      watchCreds();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/status') {
      const number = cleanNumber(url.searchParams.get('number'));
      if (!number) {
        json(res, 400, { error: 'Numéro invalide.' });
        return;
      }
      if (state.number && state.number !== number) {
        json(res, 404, { error: 'Aucun pairing en cours pour ce numéro.' });
        return;
      }
      json(res, 200, {
        code: state.code,
        connected: state.connected,
        botReady: state.botReady,
        error: state.error,
        number: state.number,
      });
      return;
    }

    json(res, 404, { error: 'Introuvable' });
  } catch (err) {
    json(res, 500, { error: err?.message || 'Erreur serveur' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[web] http://${HOST}:${PORT}`);
  watchPairingFile();

  const envNumber = cleanNumber(process.env.WHATSAPP_NUMBER);
  if (envNumber) {
    console.log('[web] WHATSAPP_NUMBER détecté, couplage au démarrage');
    startBot(envNumber);
  }
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000);
  });
}
