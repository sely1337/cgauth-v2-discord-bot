import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { config } from './config.js';
import { CgAuthClient } from './cgauth/index.js';
import { loadCommands } from './commands/index.js';
import { replyError } from './discord/errors.js';
import { isAuthorized } from './discord/guard.js';
import { trackPresence } from './discord/presence.js';

if (!config.discordToken || !config.clientId) {
  console.error('.env dosyasına DISCORD_TOKEN ve CLIENT_ID yaz (`cp .env.example .env`).');
  process.exit(1);
}

const commands = await loadCommands();
const cg = new CgAuthClient();

// Buton customId biçimi: "<prefix>:<aksiyon>:...:<kullanıcıID>"
const commandByPrefix = new Map(
  [...commands.values()].filter((c) => c.componentPrefix).map((c) => [c.componentPrefix, c]),
);

function registerHandlers(client, withPresenceIntent) {
  client.once(Events.ClientReady, (ready) => {
    console.log(`Bot aktif: ${ready.tag}`);
    console.log(`Komutlar: ${commands.keys().toArray().join(', ')}`);
    console.log(
      withPresenceIntent
        ? 'Cihaz tespiti: aktif (Presence Intent) — mobilde klasik embed, PC\'de Components V2'
        : 'Cihaz tespiti: kapalı — tüm yanıtlar Components V2',
    );
    // Bağlanınca cache'lenmiş presence'ları da topla ( PresenceUpdate'ten önce gelenler).
    for (const guild of client.guilds.cache.values()) {
      for (const presence of guild.presences?.cache?.values() ?? []) {
        trackPresence(presence.userId, presence.clientStatus);
      }
    }
  });

  // Cihaz tespiti: interaction platform bilgisi taşımaz; tek sinyal presence client_status.
  client.on(Events.PresenceUpdate, (oldPresence, newPresence) => {
    trackPresence(newPresence.userId, newPresence.clientStatus);
  });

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
          await replyError(interaction, error).catch(console.error);
        } else {
          console.error(error);
          await interaction
            .reply({ content: 'Beklenmedik bir hata oluştu.', flags: MessageFlags.Ephemeral })
            .catch(() => {});
        }
      }
    })();
  });
}

async function start(withPresenceIntent) {
  const client = new Client({
    intents: withPresenceIntent
      ? [GatewayIntentBits.Guilds, GatewayIntentBits.GuildPresences]
      : [GatewayIntentBits.Guilds],
  });
  registerHandlers(client, withPresenceIntent);
  await client.login(config.discordToken);
}

// Presence Intent Developer Portal'da kapalıysa Discord "disallowed intents" hatası verir;
// bot o zaman intent'siz başlar ve cihaz tespiti olmadan herkese Components V2 gösterir.
try {
  await start(true);
} catch (error) {
  if (!/disallowed intents/i.test(error.message ?? '')) {
    console.error('Discord girişi başarısız:', error.message);
    process.exit(1);
  }
  console.warn('Presence Intent kapalı (Developer Portal → Bot → Privileged Gateway Intents).');
  console.warn('Cihaz tespiti devre dışı: tüm yanıtlar Components V2 görünümünde gönderilecek.');
  await start(false);
}
