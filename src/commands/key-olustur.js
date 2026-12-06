import { EmbedBuilder, InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { respondWithApps } from '../discord/autocomplete.js';
import { COLORS } from '../discord/embeds.js';
import { logAction } from '../discord/log.js';

// "3 gün 4 saat" gibi özet süre metni; ikisi de boşsa süresiz.
function durationText(days, hours) {
  return [days && `${days} gün`, hours && `${hours} saat`].filter(Boolean).join(' ') || 'Süresiz';
}

export default {
  data: new SlashCommandBuilder()
    .setName('key-olustur')
    .setDescription('Yeni lisans anahtarı (key) oluştur')
    .setContexts(InteractionContextType.Guild)
    .addStringOption((option) =>
      option.setName('uygulama').setDescription('Key\'lerin ekleneceği uygulama').setAutocomplete(true).setRequired(true),
    )
    .addIntegerOption((option) =>
      option.setName('adet').setDescription('Kaç adet key oluşturulsun?').setMinValue(1).setMaxValue(100),
    )
    .addIntegerOption((option) =>
      option.setName('gun').setDescription('Süre (gün)').setMinValue(0),
    )
    .addIntegerOption((option) =>
      option.setName('saat').setDescription('Ek süre (saat, 0-23)').setMinValue(0).setMaxValue(23),
    )
    .addStringOption((option) =>
      option.setName('not').setDescription('Not (müşteri adı vb.)').setMaxLength(255),
    ),

  async autocomplete(interaction, cg) {
    await respondWithApps(interaction, cg);
  },

  async execute(interaction, cg) {
    const days = interaction.options.getInteger('gun') ?? 0;
    const hours = interaction.options.getInteger('saat') ?? 0;
    const note = interaction.options.getString('not') ?? '';
    const { created } = await cg.createKeys({
      appId: interaction.options.getString('uygulama', true),
      count: interaction.options.getInteger('adet') ?? 1,
      days,
      hours,
      note,
    });

    // Key'ler kod bloğunda tek tek listelenir ki kolayca kopyalanabilsin.
    const keys = created.map((license) => license.key).join('\n');
    const embed = new EmbedBuilder()
      .setColor(COLORS.ok)
      .setTitle(`✅ ${created.length} key oluşturuldu`)
      .setDescription(`\`\`\`\n${keys}\n\`\`\``)
      .addFields(
        { name: 'Uygulama', value: created[0].app, inline: true },
        { name: 'Süre', value: durationText(days, hours), inline: true },
        { name: 'Bitiş', value: created[0].expires, inline: true },
      );
    if (note) embed.addFields({ name: 'Not', value: note });
    await interaction.editReply({ embeds: [embed] });

    await logAction(interaction.client, {
      color: COLORS.ok,
      title: `Key oluşturuldu (${created.length})`,
      user: interaction.user,
      fields: [
        { name: 'Uygulama', value: created[0].app, inline: true },
        { name: 'Süre', value: durationText(days, hours), inline: true },
        { name: 'Key\'ler', value: keys.length > 1000 ? `${keys.slice(0, 997)}...` : keys },
      ],
    });
  },
};
