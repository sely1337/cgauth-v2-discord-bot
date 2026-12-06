import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { readSession } from '../cgauth/session.js';
import { COLORS } from '../discord/embeds.js';
import { sendView } from '../discord/ui.js';

export default {
  data: new SlashCommandBuilder()
    .setName('cg-oturum')
    .setDescription('CG Auth oturumunun ve uygulamalarının durumunu göster')
    .setContexts(InteractionContextType.Guild),

  // Oturum geçersizse status() hata verir ve kullanıcı yeniden giriş yapması gerektiğini görür.
  async execute(interaction, cg) {
    const { account, apps, licenseCount } = await cg.status();

    const savedAt = readSession()?.savedAt;
    const fields = [
      { name: 'Hesap', value: account || '—', inline: true },
      { name: 'Toplam key', value: String(licenseCount), inline: true },
      {
        name: 'Giriş',
        value: savedAt ? `<t:${Math.floor(new Date(savedAt).getTime() / 1000)}:R>` : 'Elle girildi (CGAUTH_COOKIE)',
        inline: true,
      },
    ];
    if (apps.length > 0) {
      fields.push({ name: 'Uygulamalar', value: apps.map((a) => `${a.name} — \`${a.id}\``).join('\n') });
    }
    await sendView(interaction, interaction.user.id, {
      model: { color: COLORS.ok, title: '🟢 CG Auth oturumu aktif', fields },
    });
  },
};
