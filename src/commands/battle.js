const { SlashCommandBuilder, InteractionContextType, PermissionFlagsBits: P } = require('discord.js');
const config = require('../config');
const manager = require('../game/manager');
const Battle = require('../game/Battle');
const { secret } = require('../ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('battle')
    .setDescription('Ouvrir les inscriptions d’une battle')
    .setContexts(InteractionContextType.Guild)
    .addStringOption(o => o.setName('theme').setDescription('Thème').setMaxLength(100))
    .addIntegerOption(o => o.setName('envoi').setDescription('Minutes pour envoyer').setMinValue(1).setMaxValue(60))
    .addIntegerOption(o => o.setName('vote').setDescription('Minutes pour voter').setMinValue(1).setMaxValue(60)),

  async execute(i) {
    if (manager.get(i.channelId)) return i.reply(secret('Une battle est déjà en cours ici.'));
    if (!i.appPermissions.has([P.ViewChannel, P.SendMessages, P.AttachFiles, P.EmbedLinks])) {
      return i.reply(secret('Il me manque des permissions ici : voir le salon, envoyer des messages, joindre des fichiers, intégrer des liens.'));
    }
    const battle = new Battle({
      id: i.id, guildId: i.guildId, hostId: i.user.id, channel: null,
      theme: i.options.getString('theme') ?? 'libre',
      sendMinutes: i.options.getInteger('envoi') ?? config.sendMinutes,
      voteMinutes: i.options.getInteger('vote') ?? config.voteMinutes,
    });
    manager.add(i.channelId, battle);
    try {
      battle.channel = i.channel ?? await i.client.channels.fetch(i.channelId);
      await i.reply(battle.lobby());
      const lobbyMessage = await i.fetchReply();
      await battle.run(lobbyMessage);
    } finally {
      manager.remove(i.channelId, battle);
    }
  },
};
