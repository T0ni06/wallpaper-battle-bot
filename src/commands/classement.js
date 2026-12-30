const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const db = require('../db');
const { embed, secret } = require('../ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('classement')
    .setDescription('Voir le top 10 du serveur')
    .setContexts(InteractionContextType.Guild),

  async execute(i) {
    const rows = db.leaderboard(i.guildId);
    if (!rows.length) return i.reply(secret('Pas encore de résultats. Lance une /battle !'));
    const lines = rows.map((r, n) =>
      `**${n + 1}.** <@${r.user}> : ${r.wins} victoire(s), ${r.votes} vote(s), ${r.played} battle(s)`);
    return i.reply({ embeds: [embed('🏅 Classement', lines.join('\n'))] });
  },
};
