import { EmbedBuilder, InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { confirmRow } from '../discord/confirm.js';
import { COLORS, licenseEmbed } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';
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
    await interaction.editReply({
      embeds: [licenseEmbed(license, { color: COLORS.warn, title: `🗑 ${license.key} silinsin mi?` })],
      components: [confirmRow('cg-sil', [license.lid], interaction.user.id, 'Evet, sil')],
    });
  },

  async onComponent(interaction, cg, [action, lid]) {
    await interaction.deferUpdate();
    if (action === 'iptal') {
      return interaction.editReply({ content: 'İptal edildi.', embeds: [], components: [] });
    }
    const { license } = await cg.deleteLicense(lid);
    await interaction.editReply({
      embeds: [new EmbedBuilder().setColor(COLORS.ok).setDescription(`🗑 **${license.key}** silindi.`)],
      components: [],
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
