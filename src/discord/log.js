import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';

// LOG_CHANNEL_ID ayarlıysa yapılan işlemi o kanala bırakır; log kanalı ulaşılamazorsa sessizce geçer.
export async function logAction(client, { color, title, user, fields = [] }) {
  if (!config.logChannelId) return;
  const channel = await client.channels.fetch(config.logChannelId).catch(() => null);
  if (!channel?.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(`İşlemi yapan: ${user} (${user.id})`)
    .setTimestamp();
  if (fields.length > 0) embed.addFields(fields);
  await channel.send({ embeds: [embed] }).catch(() => {});
}
