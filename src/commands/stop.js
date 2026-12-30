const { SlashCommandBuilder, InteractionContextType, PermissionFlagsBits } = require('discord.js');
const manager = require('../game/manager');
const { secret } = require('../ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Annuler la battle de ce salon')
    .setContexts(InteractionContextType.Guild),

  async execute(i) {
    const battle = manager.get(i.channelId);
    if (!battle) return i.reply(secret('Aucune battle en cours ici.'));
    const allowed = i.user.id === battle.hostId || i.memberPermissions.has(PermissionFlagsBits.ManageMessages);
    if (!allowed) return i.reply(secret('Seul l’organisateur ou un modérateur peut l’annuler.'));
    battle.cancel();
    manager.remove(i.channelId, battle);
    return i.reply('🛑 Battle annulée.');
  },
};
