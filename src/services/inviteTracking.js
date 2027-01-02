import { sendAuditLog } from './auditService.js';
import { staffLog } from './munchLogs.js';
import { MUNCH_ID } from '../ui/munch.js';
import { isGuildPaused } from './botPauseService.js';
import { withPanelLock } from './panelMessage.js';

export function attributeInvites(before,after,joins){
 if(!before)return null;
 const changed=[...after.values()].filter(x=>before.has(x.code)&&x.uses>before.get(x.code).uses);
 if(changed.length!==1)return null;
 const invite=changed[0];
 return invite.uses-before.get(invite.code).uses===joins?invite:null;
}
const snapshots=new Map(), pending=new Map();
const snapshot=async guild=>new Map([...(await guild.invites.fetch()).values()].map(i=>[i.code,{code:i.code,uses:i.uses??0,creator:i.inviterId,created:i.createdTimestamp,channel:i.channelId}]));
async function audit(guild,eventType,description,data={},route='members'){
 const channel=guild.id===MUNCH_ID?await staffLog(guild,route):null;
 if(guild.id===MUNCH_ID&&!channel)return;
 await sendAuditLog(guild.client,guild,{eventType,channelId:channel?.id,data:{summary:description,...data}});
}
async function joined(guild,members){
 let after;
 try{after=await snapshot(guild);}catch(error){snapshots.delete(guild.id);console.error('[INVITES]',guild.id,error.code);}
 const invite=after&&attributeInvites(snapshots.get(guild.id),after,members.length);
 if(after)snapshots.set(guild.id,after);
 for(const m of members){
   const detail=invite?'Invite code · '+invite.code+'\nLink creator · '+(invite.creator?'<@'+invite.creator+'>':'Unknown')+'\nLink created · '+(invite.created?'<t:'+Math.floor(invite.created/1000)+':F>':'Unknown'):
     'Invite attribution · Unknown. Discord did not provide a unique usage change; this may be a vanity link, an expired link, simultaneous joins, or a restart.';
   await audit(guild,'member.join','♡ <@'+m.id+'> joined\nAccount created · <t:'+Math.floor(m.user.createdTimestamp/1000)+':R>\n\n'+detail,{joinedUser:m.id,inviteCode:invite?.code,inviteCreator:invite?.creator});
   if(invite)await audit(guild,'invite.used','♡ <@'+m.id+'> used invite '+invite.code+'\nLink creator · '+(invite.creator?'<@'+invite.creator+'>':'Unknown'),{},'alerts');
 }
}
export async function startInviteTracking(client){
 client.on('inviteCreate',invite=>{
   if(!invite.guild||isGuildPaused(invite.guild.id))return;
   withPanelLock('invite:'+invite.guild.id,async()=>{
     snapshots.get(invite.guild.id)?.set(invite.code,{code:invite.code,uses:invite.uses??0,creator:invite.inviterId,created:invite.createdTimestamp,channel:invite.channelId});
     await audit(invite.guild,'invite.create','୨୧ New invite created\nCode · '+invite.code+'\nCreated by · '+(invite.inviterId?'<@'+invite.inviterId+'>':'Unknown')+'\nUses · '+(invite.uses??0)+'\nFuture detected users will appear in alerts and join logs.',{},'alerts');
   }).catch(console.error);
 });
 client.on('guildMemberAdd',member=>{
   if(isGuildPaused(member.guild.id))return;
   let batch=pending.get(member.guild.id);
   if(!batch){
     batch=[];pending.set(member.guild.id,batch);
     setTimeout(()=>{
       pending.delete(member.guild.id);
       withPanelLock('invite:'+member.guild.id,()=>joined(member.guild,batch)).catch(console.error);
     },1500).unref();
   }
   batch.push(member);
 });
 client.on('guildDelete',guild=>snapshots.delete(guild.id));
 for(const guild of client.guilds.cache.values()){
   try{snapshots.set(guild.id,await snapshot(guild));console.log('[INVITES] ready',guild.id);}
   catch(error){console.error('[INVITES] baseline unavailable',guild.id,error.code);}
 }
}
