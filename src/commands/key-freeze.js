import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS, licenseModel } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';
import { sendView } from '../discord/ui.js';
import { keyOption } from './shared.js';

export default {
  data: new SlashCommandBuilder()
    .setName('key-freeze')
    .setDescription('Key\'i dondur (erişim geçici olarak kesilir)')
    .setContexts(InteractionContextType.Guild)
    .addStringOption(keyOption),

  // Not: Panelde dondurmayı geri alan bir işlem yok; açmak için süreyi düzenlemek gerekir.
  async execute(interaction, cg) {
    const { license, message } = await cg.freezeLicense(interaction.options.getString('anahtar', true));
    await sendView(interaction, interaction.user.id, {
      model: licenseModel(license, {
        color: COLORS.info,
        title: '❄ Key donduruldu',
        description: `**${license.key}** artık doğrulamayı geçemez.${message ? `\nPanel mesajı: ${message}` : ''}`,
      }),
    });
    await logAction(interaction.client, {
      color: COLORS.warn,
      title: 'Key donduruldu',
      user: interaction.user,
      fields: [
        { name: 'Key', value: license.key, inline: true },
        { name: 'Uygulama', value: license.app, inline: true },
      ],
    });
  },
};
