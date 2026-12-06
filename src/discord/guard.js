import { PermissionFlagsBits } from 'discord.js';
import { config } from '../config.js';

// Administrator izni olan üyeler ve .env'deki AUTHORIZED_USER_IDS / AUTHORIZED_ROLE_IDS kullanabilir.
export function isAuthorized(interaction) {
  if (config.authorizedUserIds.includes(interaction.user.id)) return true;
  if (!interaction.inGuild()) return false;
  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return true;
  return config.authorizedRoleIds.some((id) => interaction.member.roles.cache.has(id));
}
