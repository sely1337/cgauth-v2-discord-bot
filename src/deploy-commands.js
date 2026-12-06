import { REST, Routes } from 'discord.js';
import { config } from './config.js';
import { loadCommands } from './commands/index.js';

if (!config.discordToken || !config.clientId) {
  console.error('.env dosyasında DISCORD_TOKEN ve CLIENT_ID dolu olmalı (`cp .env.example .env`).');
  process.exit(1);
}

const rest = new REST().setToken(config.discordToken);
const body = [...(await loadCommands()).values()].map((command) => command.data.toJSON());
const route = config.guildId
  ? Routes.applicationGuildCommands(config.clientId, config.guildId)
  : Routes.applicationCommands(config.clientId);

console.log(`${body.length} komut ${config.guildId ? `sunucuya (${config.guildId})` : 'global olarak'} kaydediliyor...`);
const registered = await rest.put(route, { body });
console.log(`${registered.length} komut kaydedildi: ${registered.map((c) => '/' + c.name).join(', ')}`);
