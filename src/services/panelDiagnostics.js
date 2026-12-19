import { PermissionFlagsBits } from 'discord.js';
import { query } from '../database/db.js';
import { getReactionRolePanels, getReactionRolePanel } from './reactionRoleService.js';
import { autoReactHealth } from './autoReactService.js';

export async function panelDiagnostics(guild) {
  const checks=[];
  const me=guild.members.me??await guild.members.fetchMe();
  for(const table of ['rules_settings','ticket_settings','introduction_settings','truth_or_dare_settings','server_info_settings']) {
    const row=(await query(`SELECT channel_id,panel_message_id FROM ${table} WHERE guild_id=$1`,[guild.id])).rows[0];
    if(!row?.panel_message_id) continue;
    const channel=await guild.channels.fetch(row.channel_id).catch(()=>null);
    const message=await channel?.messages?.fetch(row.panel_message_id).catch(()=>null);
    checks.push({name:table.replace('_settings','')+' panel',ok:message?.author?.id===guild.client.user.id,detail:message?'Saved panel must belong to Yachiyo':'Panel is missing or unreadable; check View Channel and Read Message History'});
  }
  const panels=await getReactionRolePanels(guild.id);
  let appEmojis,serverEmojis;
  if(panels.length) [appEmojis,serverEmojis]=await Promise.all([guild.client.application.emojis.fetch().catch(()=>null),guild.emojis.fetch().catch(()=>null)]);
  for(const saved of panels) {
    const panel=await getReactionRolePanel(saved.id,guild.id);
    if(!panel) continue;
    const channel=await guild.channels.fetch(panel.channel_id).catch(()=>null);
    const message=panel.message_id?await channel?.messages?.fetch(panel.message_id).catch(()=>null):null;
    checks.push({name:`Role panel #${panel.id}`,ok:message?.author?.id===guild.client.user.id,detail:'Original panel is unpublished, deleted, or unreadable; existing mappings were kept'});
    checks.push({name:`Role panel #${panel.id} permissions`,ok:Boolean(channel?.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AddReactions])),detail:'Needs View Channel, Read Message History and Add Reactions'});
    for(const option of panel.options) {
      const role=await guild.roles.fetch(option.role_id).catch(()=>null);
      checks.push({name:`Role ${role?.name??option.role_id}`,ok:Boolean(role?.editable&&!role.managed&&me.permissions.has(PermissionFlagsBits.ManageRoles)),detail:role?'Check Manage Roles and put Yachiyo above this role':'Saved role was deleted'});
      const id=option.emoji.match(/:(\d+)>$/)?.[1];
      if(id) checks.push({name:`Emoji for ${role?.name??option.role_id}`,ok:Boolean(appEmojis?.has(id)||serverEmojis?.has(id)||message?.reactions.cache.has(id)),detail:'Emoji unavailable or cannot be verified; do not replace existing reaction IDs'});
    }
  }
  for(const f of autoReactHealth(guild.id)) checks.push({name:`Auto-react <#${f.channelId}> ${f.emoji}`,ok:false,detail:f.reason});
  return checks;
}
