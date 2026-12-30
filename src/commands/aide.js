const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { embed } = require('../ui');

module.exports = {
  data: new SlashCommandBuilder().setName('aide').setDescription('Comment jouer'),
  async execute(i) {
    return i.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed('Comment jouer',
        '`/battle` : ouvrir les inscriptions\n`/stop` : l’annuler\n`/classement` : le top 10\n\nInscris-toi, attends le lancement, envoie ton image en privé à chaque manche. La moins votée est éliminée (personne en cas d’égalité). 2 manches sans image = éliminé.\nLe gagnant est celui qui reste le dernier en jeu.\nQuand t\'es éliminé, tu ne peux plus envoyer d\'image mais tu peux toujours voter. Alors n\'abandonne pas les autres après ton élimination'),],
    });
  },
};
