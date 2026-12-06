import { errorEmbed } from './embeds.js';
import { CgAuthError } from '../cgauth/errors.js';

// Komut çalışırken çıkan hatayı kullanıcıya gösterir. Panel hataları (CgAuthError) kendi
// Türkçe mesajını taşır; geri kalanlar beklenmedik hatadır ve konsola yazılır.
export async function replyError(interaction, error) {
  if (error instanceof CgAuthError) {
    return interaction.editReply({ embeds: [errorEmbed(error.message)], components: [] });
  }
  console.error(error);
  return interaction
    .editReply({ embeds: [errorEmbed('Beklenmedik bir hata oluştu. Konsoldaki ayrıntılara bak.')], components: [] })
    .catch(() => {});
}
