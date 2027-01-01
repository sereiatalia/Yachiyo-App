import { listGuildBackups } from './firebaseBackupService.js';
import { getReactionRolePanels, getReactionRolePanel } from './reactionRoleService.js';
import { listTempVoiceChannels, listTempVoiceGuests } from './tempVoiceService.js';
import { MUNCH_ID, memberId, find } from '../ui/munch.js';
import { skipOverlap } from './maintenance.js';

export const monitored = guild => guild.id === MUNCH_ID || /ajinomoto/i.test(guild.name);
const notified=new Map();
export async function ownerAlert(guild,key,text) {
  const id=guild.id+':'+key;
  if(Date.now()-(notified.get(id)||0)<6*60*60*1000)return;
  try {
    await (await guild.fetchOwner()).send({content:'Yachiyo · '+guild.name+'\n'+text,allowedMentions:{parse:[]}});
    notified.set(id,Date.now());
  }catch(error){console.error('[OWNER_ALERT]',guild.id,key,error.code||error.name);}
}

export async function checkServer(guild) {
  const findings=[];
  await guild.roles.fetch();
  await guild.channels.fetch();
  const latest=(await listGuildBackups(guild.id,1))[0];
  if(!latest || Date.now()-Date.parse(latest.exportedAt)>35*60*1000)findings.push('The last successful Firebase backup is overdue or missing.');
  if(guild.id===MUNCH_ID) {
    const entrance=find(guild,'verify');
    if(!entrance)findings.push('Entrance channel is missing.');
    else if(!entrance.permissionOverwrites.cache.get(memberId)?.deny.has('ViewChannel'))findings.push('The Member role does not explicitly hide the entrance.');
    const protectedChannels=[...guild.channels.cache.values()].filter(c=>!c.isThread()&&c.parentId && c.id!==entrance?.id);
    for(const c of protectedChannels) {
      if(!c.permissionsFor(guild.roles.everyone)?.has('ViewChannel')) {
        const bypass=[...c.permissionOverwrites.cache.values()].filter(o=>o.type===0 && o.id!==memberId && o.allow.has('ViewChannel'))
          .map(o=>guild.roles.cache.get(o.id)).filter(r=>r && !r.managed && r.permissions.bitfield===0n);
        if(bypass.length)findings.push('Review optional-role visibility in '+c.name+'.');
      }
    }
  }
  for(const p of await getReactionRolePanels(guild.id)) {
    const panel=await getReactionRolePanel(p.id,guild.id);
    const c=guild.channels.cache.get(p.channel_id);
    const message=await c?.messages?.fetch(p.message_id).catch(()=>null);
    if(!message){findings.push('Reaction panel message unavailable for panel '+p.id+'.');continue;}
    for(const o of panel?.options ?? []) {
      if(!guild.roles.cache.has(o.role_id))findings.push('Missing role '+o.role_id+' in panel '+p.id+'.');
      const emojiId=o.emoji.match(/:(\d+)>$/)?.[1] ?? (/^\d+$/.test(o.emoji)?o.emoji:null);
      if(emojiId&&!message.reactions.cache.has(emojiId))findings.push('Check custom emoji '+emojiId+' in panel '+p.id+'.');
    }
  }
  const rooms=(await listTempVoiceChannels()).filter(r=>r.guild_id===guild.id);
  for(const room of rooms) {
    const c=guild.channels.cache.get(room.channel_id);
    if(!c) {findings.push('Saved voice room '+room.channel_id+' is unavailable.');continue;}
    for(const id of await listTempVoiceGuests(guild.id,c.id)) {
      const o=c.permissionOverwrites.cache.get(id);
      if(!o?.allow.has('Connect')||!o.allow.has('ViewChannel'))findings.push('Guest access needs review in '+c.name+'.');
    }
    if(c.permissionOverwrites.cache.get(guild.id)?.deny.has('Connect')) {
      for(const o of c.permissionOverwrites.cache.values())if(o.type===0&&o.allow.has('Connect'))findings.push('Role '+o.id+' may bypass the lock in '+c.name+'.');
    }
  }
  console.log('[SERVER_HEALTH]',guild.id,guild.name,JSON.stringify({findings,panels:(await getReactionRolePanels(guild.id)).length,rooms:rooms.length}));
  if(findings.length)await ownerAlert(guild,'server-check',findings.slice(0,12).join('\n'));
  return findings;
}

export function startServerHealth(client) {
  const run=skipOverlap(async()=>{
    for(const guild of client.guilds.cache.values())if(monitored(guild)){
      try {await checkServer(guild)}catch(error){console.error('[SERVER_HEALTH]',guild.id,error.message);}
    }
  });
  const timer=setTimeout(run,30*1000);timer.unref();
  setInterval(run,60*60*1000).unref();
  let highSamples=0;
  setInterval(()=>{
    const rss=Math.round(process.memoryUsage().rss/1024/1024);
    console.log('[MEMORY]',rss,'MiB RSS');
    highSamples=rss>220?highSamples+1:0;
    if(highSamples>=3)for(const guild of client.guilds.cache.values())if(monitored(guild))ownerAlert(guild,'memory','Yachiyo has used over 220 MiB of process memory for three consecutive minutes. Please review the host memory graph.');
  },60*1000).unref();
}
