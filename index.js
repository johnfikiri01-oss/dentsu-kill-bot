/**
 * DENTSU BUG - V37.8
 * Panel Ptérodactyle Console Launcher
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const chalk = require('chalk');
const startpairing = require('./pair');
const { autoLoadPairs } = require('./autoload');

console.clear();
console.log(chalk.bold.magenta(`
╔═══════════════════════════════════════════════════════════════╗
║                      DENTSU BUG - V37.8                       ║
║                 Système de Connexion WhatsApp                 ║
║                     Panel Ptérodactyle                        ║
╚═══════════════════════════════════════════════════════════════╝
`));

async function main() {
  const pairingDir = path.join(__dirname, 'richstore', 'pairing');
  if (!fs.existsSync(pairingDir)) {
    fs.mkdirSync(pairingDir, { recursive: true });
  }

  // Vérifier les sessions existantes valides
  let activeSessions = [];
  try {
    const entries = fs.readdirSync(pairingDir, { withFileTypes: true });
    activeSessions = entries
      .filter(d => d.isDirectory())
      .map(d => d.name)
      .filter(name => {
        const credsPath = path.join(pairingDir, name, 'creds.json');
        if (!fs.existsSync(credsPath)) return false;
        try {
          const creds = JSON.parse(fs.readFileSync(credsPath, 'utf-8'));
          return creds && creds.registered;
        } catch (e) {
          return false;
        }
      });
  } catch (err) {
    activeSessions = [];
  }

  if (activeSessions.length > 0) {
    console.log(chalk.green(`✅ Session WhatsApp existante trouvée (${activeSessions[0]}).`));
    console.log(chalk.cyan(`🔄 Reconnexion automatique à WhatsApp en cours...\n`));
    try {
      await autoLoadPairs({ concurrent: true });
    } catch (e) {
      console.log(chalk.yellow(`Connexion directe pour ${activeSessions[0]}...`));
      await startpairing(activeSessions[0]);
    }
    return;
  }

  // Aucune session : numéro depuis l'environnement (Render, Docker) ou la console
  console.log(chalk.yellow(`ℹ️  Aucune session active trouvée.`));

  const envNumber = (process.env.WHATSAPP_NUMBER || '').replace(/[^0-9]/g, '');
  if (envNumber && envNumber.length >= 8) {
    console.log(chalk.cyan(`🔄 Génération du code de connexion pour : ${envNumber}...`));
    try {
      await startpairing(envNumber);
      // On garde le process en vie : la connexion WhatsApp doit rester ouverte.
      await new Promise(() => {});
    } catch (err) {
      console.log(chalk.red(`\n❌ Erreur lors du couplage : ${err.message}`));
      process.exit(1);
    }
    return;
  }

  if (!process.stdin.isTTY) {
    console.log(chalk.red(`\n❌ Aucun terminal et aucune variable WHATSAPP_NUMBER.`));
    console.log(chalk.yellow(`   Définissez WHATSAPP_NUMBER (ex: 242065141056) dans les variables d'environnement.`));
    process.exit(1);
  }

  console.log(chalk.cyan(`📱 Entrez votre numéro WhatsApp avec l'indicatif pays (ex: 242065141056 ou 33612345678) :`));

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  rl.question(chalk.bold.green('> Numéro : '), async (answer) => {
    rl.close();
    const cleanNumber = (answer || '').trim().replace(/[^0-9]/g, '');

    if (!cleanNumber || cleanNumber.length < 8) {
      console.log(chalk.red('\n❌ Numéro invalide. Veuillez redémarrer le bot sur le panel et entrer un numéro valide.'));
      process.exit(1);
    }

    console.log(chalk.cyan(`\n🔄 Génération du code de connexion pour : ${cleanNumber}...`));
    try {
      await startpairing(cleanNumber);
    } catch (err) {
      console.log(chalk.red(`\n❌ Erreur lors du couplage : ${err.message}`));
    }
  });
}

// Gestion des erreurs
const ignoredErrors = [
  'Socket connection timeout',
  'EKEYTYPE',
  'item-not-found',
  'rate-overlimit',
  'Connection Closed',
  'Timed Out',
  'Value not found',
  'Conflict'
];

process.on('unhandledRejection', (reason) => {
  if (ignoredErrors.some((e) => String(reason).includes(e))) return;
  console.log('Erreur non gérée : ', reason);
});

process.on('uncaughtException', (err) => {
  if (ignoredErrors.some((e) => String(err).includes(e))) return;
  console.log('Exception non interceptée : ', err);
});

main().catch(console.error);
