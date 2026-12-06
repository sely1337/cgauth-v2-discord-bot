import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { licenseModel } from '../discord/embeds.js';
import { sendView } from '../discord/ui.js';
import { keyOption } from './shared.js';

export default {
  data: new SlashCommandBuilder()
    .setName('key-bilgi')
    .setDescription('Bir key\'in durumunu, bitişini ve HWID\'ini göster')
    .setContexts(InteractionContextType.Guild)
    .addStringOption(keyOption),

  async execute(interaction, cg) {
    const license = await cg.findLicense(interaction.options.getString('anahtar', true));
    await sendView(interaction, interaction.user.id, { model: licenseModel(license) });
  },
};
