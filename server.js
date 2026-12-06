process.on('unhandledRejection', (reason) => {
  console.log('[garde-fou] rejet non géré :', reason?.message  reason);
});
process.on('uncaughtException', (err) => {
  console.log('[garde-fou] exception :', err?.message  err);
});/**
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
const sessionStore = require('./session');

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
  botReady: false,
  error: null,
  startedAt: new Date().toISOString(),
};

/** Le numéro demandé depuis la page web, consommé par le bot. */
let requestedNumber = null;
let botStarted = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Secret de pairing. S'il est defini, il faut le fournir pour lire un code ou
 * en demander un : sans lui, n'importe qui pouvait lire le code de la session.
 * Laisser vide garde l'ancien comportement (deconseille).
 */
const PAIR_SECRET = process.env.PAIR_SECRET || '';

function secretOk(req, url) {
  if (!PAIR_SECRET) return true;
  const given = req.headers['x-pair-secret'] || url.searchParams.get('secret') || '';
  return given === PAIR_SECRET;
}


function cleanNumber(input) {
  const digits = String(input || '').replace(/[^0-9]/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/**
 * Lit le code écrit par le bot. `since` (ms) évite d'afficher un ancien code
 * resté sur le disque après un redémarrage : seul un code plus récent compte.
 */
function readPairingFile(since = 0) {
  try {
    const raw = JSON.parse(fs.readFileSync(PAIRING_FILE, 'utf8'));
    const at = Date.parse(raw?.timestamp || '') || 0;
    if (!raw?.code || at < since) return null;
    return { code: raw.code, number: raw.number, at };
  } catch {
    return null;
  }
}

function watchPairingFile() {
  try {
    fs.mkdirSync(path.dirname(PAIRING_FILE), { recursive: true });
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
  state.code = null;
  state.botReady = false;
  state.requestedAt = Date.now();

  try {
    // Un creds.json d'un ancien déploiement empêche la génération d'un code :
    // le bot croit déjà être enregistré. On repart d'une session propre.
    const sessionDir = path.join(ROOT, 'richstore', 'pairing', number);
    if (fs.existsSync(sessionDir) && !isLinked(number)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
      console.log('[web] ancienne session non liée supprimée pour', number);
    }

    const startpairing = require(path.join(ROOT, 'pair.js'));
    // `startpairing` se résout dès que le socket est créé : ce n'est PAS une
    // connexion. La vraie connexion est vérifiée par `isLinked()`.
    state.sock = await startpairing(number);
    state.botReady = true;
    console.log('[web] socket ouvert pour', number, '- en attente du code');
  } catch (err) {
    botStarted = false;
    state.error = err?.message || String(err);
    console.log('[web] échec du démarrage du bot :', state.error);
  }
}

/**
 * Indique si l'appareil est réellement lié, en lisant `creds.json` à chaque fois.
 * Un simple retour de `startpairing` ne prouve rien : Baileys écrit ce fichier
 * dès le démarrage, avant toute validation WhatsApp.
 */
function isLinked(number) {
  if (!number) return false;
  return sessionStore.isLinked(path.join(ROOT, 'richstore', 'pairing', number));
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
      json(res, 200, { ok: true, bot: botStarted, ready: state.botReady, connected: isLinked(state.number), uptime: process.uptime() });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/pair') {
      if (!secretOk(req, url)) {
        json(res, 401, { error: 'Secret de pairing invalide.' });
        return;
      }
      const body = await readBody(req);
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch { /* ignore */ }
      const number = cleanNumber(payload.number);
      if (!number) {
        json(res, 400, { error: 'Numéro invalide : 8 à 15 chiffres, indicatif pays inclus.' });
        return;
      }

      // Chaque demande repart d'une session neuve : sans ça, une relance sur le
      // même numéro réutilise le socket existant et n'envoie aucun nouveau code.
      if (botStarted) {
        // Baileys expose end()/logout() sur le retour de makeWASocket ; on tente
        // les deux, puis on laisse 500 ms au socket pour se fermer.
        try { await (state.sock?.end?.(new Error('nouvelle demande de pairing')) ?? null); } catch { /* ignore */ }
        try { state.sock?.ws?.close?.(); } catch { /* ignore */ }
        state.sock = null;
        botStarted = false;
        await sleep(500);
      }

      requestedNumber = number;
      state.code = null;
      state.error = null;
      state.number = number;
      state.requestedAt = Date.now();

      json(res, 202, { number });
      startBot(number);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/status') {
      if (!secretOk(req, url)) {
        json(res, 401, { error: 'Secret de pairing invalide.' });
        return;
      }
      const number = cleanNumber(url.searchParams.get('number'));
      if (!number) {
        json(res, 400, { error: 'Numéro invalide.' });
        return;
      }
      if (state.number && state.number !== number) {
        json(res, 404, { error: 'Aucun pairing en cours pour ce numéro.' });
        return;
      }
      // Une session sauvegardee existe : on le signale pour que la page
      // propose de la copier dans la variable SESSION.
      let sessionAvailable = false;
      try {
        sessionAvailable = fs.existsSync(path.join(ROOT, 'richstore', 'pairing', 'session.txt'));
      } catch { /* ignore */ }

      json(res, 200, {
        code: state.code || readPairingFile(state.requestedAt || 0)?.code || null,
        sessionAvailable,
        connected: isLinked(number),
        botReady: state.botReady,
        error: state.error,
        number: state.number,
      });
      return;
    }

    // Session encodée à recopier dans la variable SESSION (Render), pour ne
    // plus jamais ressaisir de code après un redéploiement.
    if (req.method === 'GET' && url.pathname === '/api/session') {
      if (!secretOk(req, url)) {
        json(res, 401, { error: 'Secret de pairing invalide.' });
        return;
      }
      const number = cleanNumber(url.searchParams.get('number')) || state.number;
      if (!number) {
        json(res, 400, { error: 'Aucune session : indique le numéro.' });
        return;
      }
      const sessionPath = path.join(ROOT, 'richstore', 'pairing', number);
      if (!sessionStore.isLinked(sessionPath)) {
        json(res, 409, { error: 'Session pas encore liée à WhatsApp.' });
        return;
      }
      const value = sessionStore.snapshot(sessionPath, { save: false, throttle: false });
      if (!value) {
        json(res, 500, { error: 'Lecture de la session impossible.' });
        return;
      }
      json(res, 200, { number, session: value });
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
