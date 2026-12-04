const fs = require('fs');

global.owner = ["242068570352", "242053323191"]; // Numéro du propriétaire
global.footer = "dentsu bug - V37.8"; // Section pied de page
global.status = true; // Mode "self/public" du bot
global.prefa = ['.', '😈'];
global.xprefix = '.', '', '!', '?';
global.gambar = "https://files.catbox.moe/y05o1b.jpg";
global.OWNER_NAME = "@Natsu_or_Dentsu";
global.DEVELOPER = ["6405611529"];
global.BOT_NAME = "dentsu bug";
global.botName = "dentsu bug";
global.botname = "dentsu bug";
global.version = "V37.8";
global.bankowner = "Dentsuproject";
global.creatorName = "natsu";
global.ownernumber = '242065141056'; // Numéro du créateur
global.antilink = true;
global.location = "Congo, Brazzaville";

global.author = "dentsu bug";
global.themeemoji = '🦠';
global.wagc = 'https://chat.whatsapp.com/BhwZ0mop8cC0eAKXz6hIpd?s=cl&p=a&iam=2';
global.thumbnail = 'https://files.catbox.moe/y05o1b.jpg';
global.richpp = 'https://files.catbox.moe/b0xvcj.jpg';
global.packname = "Sticker par dentsu bug";
global.creator = "242065141056@s.whatsapp.net";
global.ownername = 'NATSUorDENTSU';
global.onlyowner = `Désolé, cette commande est réservée aux propriétaires du bot.`;
global.database = `Pour être ajouté à la base de données, contactez le propriétaire.`;

global.mess = {
  wait: "```Patientez svp... Traitement en cours```",
  success: "✅ Succès !",
  on: "dentsu bug V37.8 est activé.",
  prem: "RÉSERVÉ AUX UTILISATEURS PREMIUM. Ajoutez votre numéro à la base de données pour y accéder.",
  off: "Désactivé.",
  query: {
    text: "Veuillez fournir le texte manquant.",
    link: "Veuillez fournir un lien valide.",
  },
  error: {
    fitur: "Désolé, une erreur est survenue lors de l'exécution de cette fonctionnalité.",
  },
  only: {
    group: "Désolé, cette commande peut uniquement être utilisée dans les groupes.",
    private: "Désolé, cette commande peut uniquement être utilisée en message privé.",
    owner: "Désolé, cette commande est réservée au propriétaire de dentsu bug.",
    admin: "Désolé, cette commande est réservée aux administrateurs du groupe.",
    badmin: "Désolé, le bot doit être administrateur du groupe pour exécuter cette commande.",
    premium: "Cette fonctionnalité est réservée exclusivement aux membres Premium.",
  }
};

global.hituet = 0;
global.autoRecording = false;
global.autoTyping = false;
global.autorecordtype = false;
global.autoread = false;
global.autobio = false;
global.anti92 = false;
global.autoswview = true;

let file = require.resolve(__filename);
require('fs').watchFile(file, () => {
  require('fs').unwatchFile(file);
  console.log('\x1b[0;32m' + __filename + ' \x1b[1;32mmis à jour !\x1b[0m');
  delete require.cache[file];
  require(file);
});
