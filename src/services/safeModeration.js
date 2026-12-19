import { PermissionFlagsBits } from 'discord.js';
import { query, db } from '../database/db.js';
import { createCase, warn } from './moderationService.js';
import { sendAuditLog } from './auditService.js';

export function validateModerationTarget(guild, actor, target, bot, action) {
  if (!target) throw new Error('That member is not in this server.');
  if (target.id === actor.id) throw new Error('You cannot moderate yourself.');
  if (target.id === guild.ownerId) throw new Error('The server owner cannot be targeted.');
  if (target.id === bot.id) throw new Error('Yachiyo cannot target herself.');
  if (actor.id !== guild.ownerId && actor.roles.highest.comparePositionTo(target.roles.highest) <= 0)
    throw new Error('Your highest role must be above the member’s highest role.');
  if (bot.roles.highest.comparePositionTo(target.roles.highest) <= 0)
    throw new Error('Move Yachiyo’s role above the member’s highest role.');
  if (['timeout','untimeout'].includes(action) && target.permissions.has(PermissionFlagsBits.Administrator))
    throw new Error('Administrators cannot be timed out.');
}

export async function moderate(i) {
  const action=i.commandName;
  await i.deferReply({ephemeral:true});
  const user=i.options.getUser('user'), reason=i.options.getString('reason') || 'No reason provided';
  const [actor,target,bot]=await Promise.all([i.guild.members.fetch(i.user.id),i.guild.members.fetch(user.id).catch(()=>null),i.guild.members.fetchMe()]);
  validateModerationTarget(i.guild,actor,target,bot,action);
  const required={warn:'ModerateMembers',kick:'KickMembers',ban:'BanMembers',timeout:'ModerateMembers',untimeout:'ModerateMembers'}[action];
  if (!actor.permissions.has(PermissionFlagsBits[required]) || !bot.permissions.has(PermissionFlagsBits[required])) throw new Error(`Both you and Yachiyo need ${required}.`);
  let seconds=null;
  if (action==='timeout') {
    const minutes=i.options.getInteger('minutes');
    if (!Number.isInteger(minutes) || minutes<1 || minutes>40320) throw new Error('Minutes must be between 1 and 40,320.');
    seconds=minutes*60;
  }
  if (action==='kick') await target.kick(reason);
  if (action==='ban') await target.ban({reason});
  if (action==='timeout') await target.timeout(seconds*1000,reason);
  if (action==='untimeout') await target.timeout(null,reason);
  let recorded=true;
  try {
    if (action==='warn') await warn(i.guildId,user.id,i.user.id,reason);
    else await createCase({guildId:i.guildId,targetId:user.id,moderatorId:i.user.id,action,reason,durationSeconds:seconds});
  } catch (error) { if(action==='warn') throw error; recorded=false; console.error('[MODERATION_CASE]',error); }
  const delivered=await user.send({content:`A **${action}** action was completed in **${i.guild.name}**.\nReason: ${reason}`,allowedMentions:{parse:[]}}).then(()=>true,()=>false);
  const logged=await sendAuditLog(i.client,i.guild,{eventType:'moderation.action',actorId:i.user.id,targetId:user.id,data:{summary:`Completed ${action}`,reason}}).then(()=>true,()=>false);
  return i.editReply({content:`**${action.toUpperCase()} completed** for <@${user.id}>.\nReason: ${reason}\nCase: ${recorded?'saved':'not saved — contact an administrator; do not repeat the action'}\nNotification DM: ${delivered?'delivered':'could not be delivered'}\nAudit request: ${logged?'completed':'failed'}`,allowedMentions:{parse:[]}});
}

export function previousSendMessages(overwrite) {
  if(overwrite?.allow.has(PermissionFlagsBits.SendMessages)) return true;
  if(overwrite?.deny.has(PermissionFlagsBits.SendMessages)) return false;
  return null;
}

export async function lockChannel(i) {
  await i.deferReply({ephemeral:true});
  if (!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) throw new Error('You need Manage Channels.');
  const channel=await i.guild.channels.fetch(i.channelId);
  if(!channel?.permissionOverwrites) throw new Error('Use this in a server channel, not a thread.');
  await query(`CREATE TABLE IF NOT EXISTS channel_lock_snapshots (guild_id TEXT NOT NULL,channel_id TEXT NOT NULL,send_messages BOOLEAN,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(guild_id,channel_id))`);
  const connection=await db.connect();
  try {
    await connection.query('BEGIN');
    await connection.query('SELECT pg_advisory_xact_lock(hashtext($1))',[i.guildId+':lock:'+i.channelId]);
    const snapshot=(await connection.query('SELECT * FROM channel_lock_snapshots WHERE guild_id=$1 AND channel_id=$2',[i.guildId,i.channelId])).rows[0];
    if(i.commandName==='lock') {
      if(!snapshot) await connection.query('INSERT INTO channel_lock_snapshots(guild_id,channel_id,send_messages) VALUES($1,$2,$3)',[i.guildId,i.channelId,previousSendMessages(channel.permissionOverwrites.cache.get(i.guildId))]);
      await channel.permissionOverwrites.edit(i.guildId,{SendMessages:false}, {reason:'Yachiyo channel lock'});
    } else {
      if(!snapshot) throw new Error('No saved lock permissions exist for this channel. Ask an admin to review its permissions manually; nothing was changed.');
      await channel.permissionOverwrites.edit(i.guildId,{SendMessages:snapshot.send_messages}, {reason:'Restore permissions before Yachiyo lock'});
      await connection.query('DELETE FROM channel_lock_snapshots WHERE guild_id=$1 AND channel_id=$2',[i.guildId,i.channelId]);
    }
    await connection.query('COMMIT');
  } catch(error) { await connection.query('ROLLBACK'); throw error; }
  finally { connection.release(); }
  return i.editReply(i.commandName==='lock'?'Channel locked for @everyone. Explicit role/member permissions and administrators may still permit posting.':'The original @everyone Send Messages setting has been restored. Other permissions were preserved.');
}
