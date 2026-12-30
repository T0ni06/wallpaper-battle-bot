const config = require('../config');
const manager = require('../game/manager');

module.exports = async function onDM(message) {
  if (message.guildId || message.author.bot) return;
  const battle = manager.ofPlayer(message.author.id);
  if (!battle || battle.phase !== 'envoi' || !battle.alive.has(message.author.id)) {
    return message.reply('Tu n’as pas d’image à envoyer pour le moment.');
  }
  const done = 'Tu as déjà envoyé ton image pour cette manche.';
  if (battle.entries.has(message.author.id)) return message.reply(done);
  const round = battle.round;
  const file = message.attachments.first();
  const ext = config.types[file?.contentType];
  if (!ext || file.size > config.maxFileSize) return message.reply('Envoie une image PNG, JPG ou WEBP de 8 Mo max.');

  const res = await fetch(file.url);
  if (!res.ok) return message.reply('Je n’ai pas pu récupérer l’image, réessaie.');
  const data = Buffer.from(await res.arrayBuffer());
  if (battle.phase !== 'envoi' || battle.round !== round) return message.reply('Trop tard, les envois sont fermés.');

  if (battle.entries.has(message.author.id)) return message.reply(done);
  battle.entries.set(message.author.id, { data, ext });
  battle.panel?.received();
  if (battle.entries.size === battle.alive.size) battle.wake();
  return message.reply('Bien reçu ✅');
};
