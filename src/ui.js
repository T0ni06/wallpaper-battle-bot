const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { color } = require('./config');

const embed = (title, description) => {
  const e = new EmbedBuilder().setColor(color).setTitle(title);
  return description ? e.setDescription(description) : e;
};
const button = (id, label, style = ButtonStyle.Primary) =>
  new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style));
const secret = content => ({ content, flags: MessageFlags.Ephemeral });
const inMinutes = m => `<t:${Math.floor(Date.now() / 1000 + m * 60)}:R>`;

module.exports = { embed, button, secret, inMinutes };
