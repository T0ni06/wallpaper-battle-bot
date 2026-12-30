const { Client, Events, GatewayIntentBits, Partials } = require('discord.js');
const commands = require('./commands');
const onButton = require('./handlers/buttons');
const onDM = require('./handlers/dm');
const manager = require('./game/manager');
const { secret } = require('./ui');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages],
  partials: [Partials.Channel],
});

client.once(Events.ClientReady, c => console.log(`Connecté : ${c.user.tag}`));
client.on(Events.InteractionCreate, async i => {
  try {
    if (i.isChatInputCommand()) await commands.get(i.commandName)?.execute(i);
    else if (i.isButton() || i.isStringSelectMenu()) await onButton(i);
  } catch (err) {
    console.error(err);
    if (i.isRepliable() && !i.replied && !i.deferred) await i.reply(secret('Oups, une erreur est survenue.')).catch(() => {});
  }
});
client.on(Events.MessageCreate, m => {
  if (m.guildId) manager.get(m.channelId)?.panel?.touch(m);
  else onDM(m).catch(console.error);
});
client.on(Events.Error, console.error);
client.login(process.env.DISCORD_TOKEN);
