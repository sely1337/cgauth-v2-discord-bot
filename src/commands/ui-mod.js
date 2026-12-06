import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../discord/embeds.js';
import { sendView, setUiMode } from '../discord/ui.js';

export default {
  data: new SlashCommandBuilder()
    .setName('ui-mod')
    .setDescription('Komut yanıtlarının görünümünü seç (cihaz tespiti / V2 / klasik embed)')
    .setContexts(InteractionContextType.Guild)
    .addStringOption((option) =>
      option
        .setName('secenek')
        .setDescription('Hangi görünüm?')
        .setRequired(true)
        .addChoices(
          { name: 'Otomatik (telefonda embed, PC\'de V2)', value: 'auto' },
          { name: 'Her zaman Components V2 (kutu görünümü)', value: 'v2' },
          { name: 'Her zaman klasik embed', value: 'embed' },
        ),
    ),

  // Onay mesajı seçilen modda render edilir: aynı zamanda canlı bir önizleme olur.
  async execute(interaction) {
    const mode = interaction.options.getString('secenek', true);
    setUiMode(interaction.user.id, mode);
    await sendView(interaction, interaction.user.id, {
      model: {
        color: COLORS.ok,
        title: '🎨 Görünüm ayarlandı',
        description:
          mode === 'v2'
            ? 'Bundan sonra komut yanıtları **Components V2** kutularıyla gelecek.'
            : mode === 'embed'
              ? 'Bundan sonra komut yanıtları **klasik embed** olarak gelecek.'
              : 'Görünüm artık **cihaza göre otomatik**: telefondaysan klasik embed, PC\'de Components V2.',
        fields: [{ name: 'Önizleme', value: 'Bu mesaj seçtiğin görünümle render edildi.' }],
        footer: 'Değiştirmek için /ui-mod',
      },
    });
  },
};
