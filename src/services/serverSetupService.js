import { PermissionFlagsBits } from 'discord.js';
import { query } from '../database/db.js';
import { guildFeatures } from './guildFeatureService.js';
import { isGuildPaused } from './botPauseService.js';

export async function getServerSetup(guild) {
  const { rows } = await query(`SELECT
    (SELECT audit_channels FROM guild_settings WHERE guild_id=$1) AS channels,
    (SELECT log_channel_id FROM guild_settings WHERE guild_id=$1) AS log_channel_id,
    (SELECT panel_channel_id FROM temp_voice_settings WHERE guild_id=$1) AS voice_channel_id,
    (SELECT channel_id FROM rules_settings WHERE guild_id=$1) AS rules_channel_id,
    (SELECT channel_id FROM server_info_settings WHERE guild_id=$1) AS server_info_channel_id,
    (SELECT channel_id FROM ticket_settings WHERE guild_id=$1) AS ticket_channel_id,
    (SELECT channel_id FROM introduction_settings WHERE guild_id=$1) AS introduction_channel_id,
    (SELECT reward_role_id FROM introduction_settings WHERE guild_id=$1) AS introduction_role_id,
    EXISTS(SELECT 1 FROM rules_settings WHERE guild_id=$1) AS rules,
    EXISTS(SELECT 1 FROM server_info_settings WHERE guild_id=$1) AS server_info,
    EXISTS(SELECT 1 FROM ticket_settings WHERE guild_id=$1) AS tickets,
    EXISTS(SELECT 1 FROM introduction_settings WHERE guild_id=$1) AS introductions`, [guild.id]);
  const settings = rows[0];
  const checks = [
    { name: 'Welcome', ready: Boolean(settings.channels?.welcome), command: '/welcome-setup' },
    { name: 'Audit logs', ready: Boolean(settings.log_channel_id), command: '/logs' },
    { name: 'Join to Create VC', ready: Boolean(settings.voice_channel_id), command: '/temp-vc-setup' },
    { name: 'Rules', ready: settings.rules, command: '/rules-setup' },
    { name: 'Server info', ready: settings.server_info, command: '/server-info-setup' },
    { name: 'Tickets', ready: settings.tickets, command: '/ticket-setup' },
    { name: 'Introductions', ready: settings.introductions, command: '/introduction-setup' },
  ];
  return { checks, settings, features: guildFeatures(guild.id), paused: isGuildPaused(guild.id) };
}

export async function getServerDiagnostics(guild) {
  const setup = await getServerSetup(guild);
  const me = guild.members.me ?? await guild.members.fetch(guild.client.user.id);
  const checks = [
    { name: 'Discord gateway', ok: guild.client.ws.status === 0, detail: 'Connection is not ready' },
    { name: 'Database', ok: true, detail: 'Connected' },
  ];
  for (const [name, id, permissions] of [
    ['Welcome channel', setup.settings.channels?.welcome, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]],
    ['Audit log channel', setup.settings.log_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]],
    ['Join to Create VC', setup.settings.voice_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers]],
    ['Rules channel', setup.settings.rules_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]],
    ['Server info channel', setup.settings.server_info_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]],
    ['Ticket channel', setup.settings.ticket_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels]],
    ['Introduction channel', setup.settings.introduction_channel_id, [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]],
  ]) {
    if (!id) continue;
    const channel = await guild.channels.fetch(id).catch(() => null);
    checks.push({ name, ok: Boolean(channel?.permissionsFor(me)?.has(permissions)), detail: channel ? `Check permissions in <#${id}>` : 'Configured channel was deleted' });
  }
  if (setup.settings.introduction_role_id) {
    const role = await guild.roles.fetch(setup.settings.introduction_role_id).catch(() => null);
    checks.push({ name: 'Introduction reward role', ok: Boolean(role?.editable), detail: role ? 'Move Yachiyo’s role above the reward role' : 'Configured reward role was deleted' });
  }
  return { ...setup, checks };
}
