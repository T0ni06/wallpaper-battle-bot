const { MessageFlags, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const config = require('../config');
const manager = require('../game/manager');
const { secret } = require('../ui');
const { roast } = require('../game/ambiance');

async function play(i, battle) {
  const id = i.user.id;
  if (battle.joined.has(id)) return i.reply(secret('Tu es déjà inscrit.'));
  const current = manager.ofPlayer(id);
  if (current && current !== battle) return i.reply(secret('Tu joues déjà dans une autre battle.'));
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await i.user.send(`Inscription à la battle « ${battle.theme} ». Attends le lancement pour envoyer ton image.`);
  } catch {
    return i.editReply('Je ne peux pas t’écrire. Active les messages privés pour ce serveur, puis reclique.');
  }
  if (battle.phase !== 'lobby') return i.editReply('Les inscriptions sont fermées.');
  if (battle.joined.size >= config.maxPlayers) return i.editReply('Plus de place pour jouer.');
  manager.join(id, battle);
  battle.names.set(id, i.member?.displayName ?? i.user.username ?? id);
  battle.voters.add(id);
  await i.message.edit(battle.lobby());
  return i.editReply('Tu es inscrit comme joueur ✅');
}

function vote(i, battle, round, index) {
  if (battle.phase !== 'vote' || round !== battle.round) return i.reply(secret('Ce vote est fermé.'));
  if (!battle.voters.has(i.user.id)) return i.reply(secret('Seuls les inscrits de cette battle peuvent voter.'));
  if (!battle.eligible.has(i.user.id)) return i.reply(secret('Les finalistes ne votent pas.'));
  if (battle.list[index].userId === i.user.id) return i.reply(secret('Pas de vote pour toi-même 😏'));
  battle.votes.set(i.user.id, index);
  return i.reply(secret(`Vote enregistré : Image ${index + 1}.`));
}

function bet(i, battle, isChoice) {
  if (battle.phase !== 'envoi' || battle.round !== 1) return i.reply(secret('Les pronostics sont fermés.'));
  if (!battle.voters.has(i.user.id)) return i.reply(secret('Réservé aux inscrits de la battle.'));
  if (battle.bets.has(i.user.id)) return i.reply(secret('Tu as déjà fait ton pronostic 🔮'));
  if (isChoice) {
    const target = i.values[0];
    battle.bets.set(i.user.id, target);
    return i.update({ content: `Pronostic enregistré : <@${target}>. Réponse à la fin 🤫`, components: [] });
  }
  const menu = new StringSelectMenuBuilder().setCustomId(`pick:${battle.id}`).setPlaceholder('Qui va gagner ?')
    .addOptions([...battle.alive].map(id => ({ label: battle.names.get(id).slice(0, 100), value: id })));
  return i.reply({ ...secret('Un seul essai, choisis bien.'), components: [new ActionRowBuilder().addComponents(menu)] });
}

module.exports = function onButton(i) {
  const [action, id, round, index] = i.customId.split(':');
  const battle = manager.get(i.channelId);
  if (!battle || battle.id !== id) return i.reply(secret('Cette battle est terminée.'));
  if (action === 'bet' || action === 'pick') return bet(i, battle, action === 'pick');
  if (action === 'roast') return roast(i, battle);
  if (action === 'vote') return vote(i, battle, Number(round), Number(index));
  if (battle.phase !== 'lobby') return i.reply(secret('Les inscriptions sont fermées.'));

  if (action === 'play') return play(i, battle);
  if (action === 'watch' || action === 'leave') {
    if (battle.joined.delete(i.user.id)) manager.leave(i.user.id);
    if (action === 'leave') battle.voters.delete(i.user.id);
    else if (battle.voters.size < config.maxVoters) battle.voters.add(i.user.id);
    return i.update(battle.lobby());
  }
  if (i.user.id !== battle.hostId) return i.reply(secret('Seul l’organisateur peut démarrer.'));
  if (battle.joined.size < config.minPlayers || battle.voters.size < config.minVoters) {
    return i.reply(secret(`Il faut au moins ${config.minPlayers} joueurs et ${config.minVoters} inscrits au total.`));
  }
  battle.start();
  return i.update({ components: [] });
};
