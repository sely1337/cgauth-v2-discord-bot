// Key ile çalışan komutların ortak parçaları.

// "anahtar" seçeneği: key kodu ya da panelin satır ID'si (lid) yazılabilir.
export const keyOption = (option) =>
  option.setName('anahtar').setDescription('Key (örn. XXXX-XXXX-XXXX-XXXX)').setRequired(true);
