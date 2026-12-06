import { EmbedBuilder, InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS, licenseEmbed } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';
import { keyOption } from './shared.js';

export default {
  data: new SlashCommandBuilder()
    .setName('hwid-reset')
    .setDescription('Key\'in bağlı olduğu HWID\'i sıfırla (yeni cihazda kullanılabilir olur)')
    .setContexts(InteractionContextType.Guild)
    .addStringOption(keyOption),

  async execute(interaction, cg) {
    const { before, license, changed } = await cg.resetHwid(interaction.options.getString('anahtar', true));
    if (!changed) {
      return interaction.editReply({
        embeds: [
          licenseEmbed(license, { title: `↺ ${license.key}` }).setDescription(
            'Bu key\'e zaten bir HWID bağlı değil, sıfırlanacak bir şey yok.',
          ),
        ],
      });
    }

    await interaction.editReply({
      embeds: [
        licenseEmbed(license, { color: COLORS.ok, title: '↺ HWID sıfırlandı' }).setDescription(
          `**${license.key}** artık yeni bir cihazdan kullanılabilir.\nEski HWID: ${before.hwid}`,
        ),
      ],
    });
    await logAction(interaction.client, {
      color: COLORS.warn,
      title: 'HWID sıfırlandı',
      user: interaction.user,
      fields: [
        { name: 'Key', value: license.key, inline: true },
        { name: 'Eski HWID', value: before.hwid, inline: true },
      ],
    });
  },
};
