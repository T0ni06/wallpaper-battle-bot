const { REST, Routes } = require('discord.js');
const commands = require('../src/commands');

new REST().setToken(process.env.DISCORD_TOKEN)
  .put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: [...commands.values()].map(c => c.data.toJSON()) })
  .then(() => console.log(`${commands.size} commandes enregistrées`))
  .catch(console.error);
