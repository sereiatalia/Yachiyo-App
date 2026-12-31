import {ChannelType, PermissionFlagsBits as P} from 'discord.js';
import {MUNCH_ID,find} from '../ui/munch.js';
import {query} from '../database/db.js';

const hubId='1588090660840284163';
const categories={
 server:['server'],join:['members'],leave:['member-leave'],
 chat:['messages','message-edited','message-deleted'],
 mod:['moderation','kick','curse'],alerts:['alerts']
};

export function logRoutes(ids){
 return Object.fromEntries(Object.entries(categories).flatMap(([key,events])=>events.map(event=>[event,ids[key]])));
}

export function privateHub(channel){
 return channel?.guildId===MUNCH_ID&&channel.id===hubId&&
   channel.permissionOverwrites.cache.get(MUNCH_ID)?.deny.has(P.ViewChannel)&&
   channel.permissionOverwrites.cache.every(o=>!o.allow.has(P.ViewChannel)||
     (o.type===0&&/^(owner|admin|moderator|yachiyo)$/.test(channel.guild.roles.cache.get(o.id)?.name.toLowerCase().replace(/[^a-z]/g,'')||'')));
}

export async function staffLog(guild,key){
 const route=(await query('SELECT audit_channels FROM guild_settings WHERE guild_id=$1',[MUNCH_ID])).rows[0]?.audit_channels?.[key];
 const dest=route?await guild.channels.fetch(route):find(guild,key==='members'?'joinlogs':'alerts');
 if(dest?.isThread())return privateHub(dest.parent)?dest:null;
 return dest&&!dest.permissionsFor(guild.roles.everyone).has(P.ViewChannel)?dest:null;
}

export async function setupLogs(guild,load,save){
 if(guild.id!==MUNCH_ID||await load('logs:ready'))return;
 const hub=await guild.channels.fetch(hubId);
 if(!privateHub(hub)||hub.parentId!==find(guild,'staff')?.id||!['mod・logs','logs・♡'].includes(hub.name))throw Error('Check Munch log access');
 const old=['bot・logs','join・logs','chat・logs','server・logs'].map(name=>guild.channels.cache.find(c=>c.name===name));
 if(old.some(c=>!c||c.permissionsFor(guild.roles.everyone).has(P.ViewChannel)))throw Error('Check previous logs');
 const ids=await load('logs:threads')||{};
 const active=(await hub.threads.fetchActive()).threads;
 for(const key of Object.keys(categories)){
   const name=key+'・logs';
   const thread=ids[key]?await guild.channels.fetch(ids[key]):active.find(t=>t.parentId===hubId&&t.name===name&&t.ownerId===guild.client.user.id)||
     await hub.threads.create({name,type:ChannelType.PublicThread,autoArchiveDuration:1440});
   if(thread.parentId!==hubId||thread.ownerId!==guild.client.user.id||thread.locked||!thread.permissionsFor(guild.members.me).has([P.ViewChannel,P.SendMessagesInThreads,P.EmbedLinks,P.AttachFiles]))throw Error('Check thread '+key);
   ids[key]=thread.id;
   await save('logs:threads',ids);
 }
 const routes=logRoutes(ids);
 const staff=find(guild,'staffchat'),guideId=await load('post:staffchat');
 if(staff&&guideId){
   const guide=await staff.messages.fetch(guideId).catch(()=>null);
   if(guide?.author.id===guild.client.user.id&&guide.embeds.some(e=>e.description?.includes('Review requests in <#'))){
     await guide.edit({embeds:guide.embeds.map(e=>({...e.toJSON(),description:e.description?.replace(/Review requests in <#\d+>/,'Review requests in <#'+ids.alerts+'>')})),allowedMentions:{parse:[]}});
   }
 }
 await hub.edit({name:'logs・♡',topic:'୨୧　Yachiyo staff logs　♡　'+Object.values(ids).map(id=>'<#'+id+'>').join('　')});
 if(!await load('logs:index')){
   const index=await hub.send({embeds:[{color:0xffafcc,title:'୨୧　staff logs　♡',description:[
     'Open a thread below to see Yachiyo’s updates.','',
     '<#'+ids.server+'>　Channel and role changes',
     '<#'+ids.join+'>　New arrivals and account age',
     '<#'+ids.leave+'>　Departures and time in Manila',
     '<#'+ids.chat+'>　Edited and deleted messages',
     '<#'+ids.mod+'>　Warnings and moderation actions',
     '<#'+ids.alerts+'>　Entrance reviews and security notices'
   ].join('\n')}],allowedMentions:{parse:[]}});
   await save('logs:index',index.id);
 }
 const result=await query("UPDATE guild_settings SET audit_channels=COALESCE(audit_channels,'{}'::jsonb)||$1::jsonb,updated_at=NOW() WHERE guild_id=$2",[JSON.stringify(routes),MUNCH_ID]);
 if(!result.rowCount)throw Error('Missing log settings');
 let archive=guild.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&c.name==='୨୧　archive');
 if(!archive)archive=await guild.channels.create({name:'୨୧　archive',type:ChannelType.GuildCategory,permissionOverwrites:hub.permissionOverwrites.cache});
 if(archive.permissionsFor(guild.roles.everyone).has(P.ViewChannel))throw Error('Archive must be private');
 for(const c of old)if(c.parentId===hub.parentId)await c.setParent(archive.id,{lockPermissions:false});
 await save('logs:ready',true);
 console.log('[Munch] Staff log threads ready');
}
