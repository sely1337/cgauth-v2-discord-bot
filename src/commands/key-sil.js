import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { confirmRow } from '../discord/confirm.js';
import { COLORS, licenseModel } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';
import { sendView } from '../discord/ui.js';
import { keyOption } from './shared.js';

export default {
  data: new SlashCommandBuilder()
    .setName('key-sil')
    .setDescription('Lisans anahtarını (key) kalıcı olarak sil')
    .setContexts(InteractionContextType.Guild)
    .addStringOption(keyOption),

  // Silme geri alınamaz; komut önce key'in bilgilerini gösterir, işlem onay butonundan sonra yapılır.
  // Butonlar "cg-sil:<onay|iptal>:<lid>:<kullanıcıID>" customId'siyle gelir.
  componentPrefix: 'cg-sil',

  async execute(interaction, cg) {
    const license = await cg.findLicense(interaction.options.getString('anahtar', true));
    await sendView(interaction, interaction.user.id, {
      model: licenseModel(license, { color: COLORS.warn, title: `🗑 ${license.key} silinsin mi?` }),
      rows: [confirmRow('cg-sil', [license.lid], interaction.user.id, 'Evet, sil')],
    });
  },

  async onComponent(interaction, cg, [action, lid]) {
    await interaction.deferUpdate();
    if (action === 'iptal') {
      return sendView(interaction, interaction.user.id, {
        model: { color: COLORS.info, description: 'İptal edildi.' },
      });
    }
    const { license } = await cg.deleteLicense(lid);
    await sendView(interaction, interaction.user.id, {
      model: { color: COLORS.ok, description: `🗑 **${license.key}** silindi.` },
    });
    await logAction(interaction.client, {
      color: COLORS.err,
      title: 'Key silindi',
      user: interaction.user,
      fields: [
        { name: 'Key', value: license.key, inline: true },
        { name: 'Uygulama', value: license.app, inline: true },
      ],
    });
  },
};
