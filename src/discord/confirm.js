import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

// Onay/iptal butonları. customId: "<prefix>:<...args>:<kullanıcıID>" — son parça, butonun
// sadece komutu yazan kullanıcı tarafından kullanılabilmesini sağlar.
export function confirmRow(prefix, args, userId, confirmLabel) {
  const id = (action) => [prefix, action, ...args, userId].join(':');
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(id('onay')).setLabel(confirmLabel).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(id('iptal')).setLabel('İptal').setStyle(ButtonStyle.Secondary),
  );
}
