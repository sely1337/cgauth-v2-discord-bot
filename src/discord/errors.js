import { CgAuthError } from '../cgauth/errors.js';
import { errorModel } from './embeds.js';
import { sendView } from './ui.js';

// Komut çalışırken çıkan hatayı kullanıcıya gösterir. Panel hataları (CgAuthError) kendi
// Türkçe mesajını taşır; geri kalanlar beklenmedik hatadır ve konsola yazılır.
export async function replyError(interaction, error) {
  if (error instanceof CgAuthError) {
    return sendView(interaction, interaction.user.id, { model: errorModel(error.message) }).catch(() => {});
  }
  console.error(error);
  return sendView(interaction, interaction.user.id, {
    model: errorModel('Beklenmedik bir hata oluştu. Konsoldaki ayrıntılara bak.'),
  }).catch(() => {});
}
