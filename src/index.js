import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { config } from './config.js';
import { CgAuthClient } from './cgauth/index.js';
import { loadCommands } from './commands/index.js';
import { replyError } from './discord/errors.js';
import { isAuthorized } from './discord/guard.js';

if (!config.discordToken || !config.clientId) {
  console.error('.env dosyasına DISCORD_TOKEN ve CLIENT_ID yaz (`cp .env.example .env`).');
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const commands = await loadCommands();
const cg = new CgAuthClient();

client.once(Events.ClientReady, (ready) => {
  console.log(`Bot aktif: ${ready.tag}`);
  console.log(`Komutlar: ${commands.keys().toArray().join(', ')}`);
});

// Buton customId biçimi: "<prefix>:<aksiyon>:...:<kullanıcıID>"
const commandByPrefix = new Map(
  [...commands.values()].filter((c) => c.componentPrefix).map((c) => [c.componentPrefix, c]),
);

client.on(Events.InteractionCreate, (interaction) => {
  void (async () => {
    try {
      // Uygulama adı otomatik tamamlama (yetki kontrolü gerektirmez, veri göstermez).
      if (interaction.isAutocomplete()) {
        const command = commands.get(interaction.commandName);
        if (command?.autocomplete) await command.autocomplete(interaction, cg);
        return;
      }

      if (interaction.isChatInputCommand()) {
        const command = commands.get(interaction.commandName);
        if (!command) return;
        if (!isAuthorized(interaction)) {
          return interaction.reply({ content: 'Bu komutu kullanma yetkin yok.', flags: MessageFlags.Ephemeral });
        }
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await command.execute(interaction, cg);
        return;
      }

      if (interaction.isButton()) {
        const [prefix, ...parts] = interaction.customId.split(':');
        const command = commandByPrefix.get(prefix);
        if (!command?.onComponent) return;
        // Butonları sadece komutu yazan kullanabilir.
        if (interaction.user.id !== parts.at(-1)) {
          return interaction.reply({ content: 'Bu buton komutu yazan kişiye ait.', flags: MessageFlags.Ephemeral });
        }
        await command.onComponent(interaction, cg, parts.slice(0, -1));
        return;
      }
    } catch (error) {
      if (interaction.isAutocomplete()) return;
      if (interaction.deferred || interaction.replied) {
        await replyError(interaction, error);
      } else {
        console.error(error);
        await interaction
          .reply({ content: 'Beklenmedik bir hata oluştu.', flags: MessageFlags.Ephemeral })
          .catch(() => {});
      }
    }
  })();
});

client.login(config.discordToken).catch((error) => {
  console.error('Discord girişi başarısız:', error.message);
  process.exit(1);
});
