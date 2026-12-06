import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS, licenseModel } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';
import { sendView } from '../discord/ui.js';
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
      return sendView(interaction, interaction.user.id, {
        model: licenseModel(license, {
          title: `↺ ${license.key}`,
          description: 'Bu key\'e zaten bir HWID bağlı değil, sıfırlanacak bir şey yok.',
        }),
      });
    }

    await sendView(interaction, interaction.user.id, {
      model: licenseModel(license, {
        color: COLORS.ok,
        title: '↺ HWID sıfırlandı',
        description: `**${license.key}** artık yeni bir cihazdan kullanılabilir.\nEski HWID: ${before.hwid}`,
      }),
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
