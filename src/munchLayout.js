import assert from 'node:assert/strict';
import {REST,Routes as R,PermissionFlagsBits as P} from 'discord.js';
import {MUNCH_ID as g,memberId,names} from './ui/munch.js';
import {load,save,tables} from './services/munch.js';
import {setAuditCategoryChannel} from './services/guildService.js';
import {getTempVoiceSettings,listTempVoiceChannels} from './services/tempVoiceService.js';
export const app='1521501985193463888',r=new REST().setToken(process.env.DISCORD_TOKEN);
const kids={
 home:['welcome','rules','verify','announcements','info'],
 you:['roles','colors','intros','boost'],
 together:['chat','media','littlemoments','diary','mood','confessions'],
 play:['hangouts','lookingtoplay','polls','bots','qotd','ranks'],
 rooms:['lounge','sleepy','games','study','createroom','afk'],
 helpdesk:['help','suggestions','tickets'],
 staff:['staffchat','reports','modlogs','botlogs','anonlogs','joinlogs','alerts','staffvc']
};
const personal=['welcome','rules','verify','tickets'];
const readonly=[...personal,'announcements','info','roles','colors','boost','confessions','ranks','help'];
const captions={welcome:'Hello and goodbye, all in one little place.',verify:'Read the rules, then let Yachiyo check your invitation.',boost:'Thank you for supporting Munch.',diary:'Little stories and moments from your day.',mood:'Ask before giving advice. This room is visible to members.',qotd:'A new question every evening at 6 PM Philippine time.',ranks:'Weekly and all time chat and voice rankings.',help:'Find answers or open a private ticket.',alerts:'Private entrance reviews and moderation alerts.',anonlogs:'Private confession moderation records.',joinlogs:'Membership changes.',lookingtoplay:'Find friends for games, movies and calls.'};
const keyOf=s=>s.toLowerCase().replace(/[^a-z]/g,'');
export const c={};
const memberList=()=>r.get(R.guildMembers(g),{query:new URLSearchParams({limit:1000})});
const bit=(o,k)=>BigInt(o?.[k]||0);
const view=P.ViewChannel;
const stop=P.SendMessages|P.SendMessagesInThreads|P.CreatePrivateThreads|P.CreatePublicThreads|P.AddReactions;
export async function setBits(x,id,allow,deny){
 const o=x.permission_overwrites.find(o=>o.id===id);
 const a=(bit(o,'allow')|allow)&~deny,d=(bit(o,'deny')|deny)&~allow;
 if(a!==bit(o,'allow')||d!==bit(o,'deny'))
   await r.put(R.channelPermission(x.id,id),{body:{type:0,allow:String(a),deny:String(d)}});
}
export async function layout(apply){
 assert.equal((await r.get(R.user())).id,app);
 const server=await r.get(R.guild(g)),channels=await r.get(R.guildChannels(g)),members=await memberList();
 assert(members.length<1000&&members.length>0);
 const roles=server.roles,member=roles.find(x=>x.id===memberId),everyone=roles.find(x=>x.id===g);
 assert.equal(member.permissions,'0');
 const extra=await listTempVoiceChannels();
 const used=new Set();
 await tables();
 const threaded=await load('logs:ready');
 if(threaded)kids.staff=['staffchat','reports','anonlogs','staffvc'];
 for(const [cat,keys] of Object.entries(kids)){
   for(const key of [cat,...keys]){
     const type=key===cat?4:(cat==='rooms'||key==='staffvc')?2:0;
     const candidates=channels.filter(x=>x.type===type&&(x.name===names[key]||keyOf(x.name)===(key==='helpdesk'?'help':key)||(key==='sleepy'&&keyOf(x.name).startsWith('sleepy'))));
     assert(candidates.length<=1,key);
     const x=candidates[0];
     if(x){
       assert(!used.has(x.id),key);used.add(x.id);c[key]=x;
       if(cat==='staff')assert(bit(x.permission_overwrites.find(o=>o.id===g),'deny')&view,key);
     }
   }
 }
 assert.equal(c.chat.id,'1586355702883155993');assert.equal(c.rules.id,'1588090641244622939');
 assert.equal(c.createroom.id,(await getTempVoiceSettings(g)).panel_channel_id);
 assert(Object.keys(kids).every(k=>c[k]));
 const unknown=channels.filter(x=>!used.has(x.id)&&x.type!==20&&!extra.some(t=>t.channel_id===x.id)&&!(bit(x.permission_overwrites.find(o=>o.id===g),'deny')&view));
 assert(!unknown.length,'Unexpected public channels: '+unknown.map(x=>x.name));
 console.log('Checked',used.size,'existing channels and categories,',members.length,'accounts');
 if(!apply)return;
 await tables();
 if(!await load('before'))await save('before',{channels:channels.map(({id,name,position,parent_id,permission_overwrites})=>({id,name,position,parent_id,permission_overwrites})),roles,verification_level:server.verification_level,default_message_notifications:server.default_message_notifications,explicit_content_filter:server.explicit_content_filter,cutoff:Date.now()});
 const {cutoff}=await load('before');
 if(!await load('grandfathered')){
   for(const m of members){
     if(!m.user.bot&&!m.roles.includes(memberId)&&Date.parse(m.joined_at)<=cutoff)
       await r.put(R.guildMemberRole(g,m.user.id,memberId),{reason:'Preserve access of existing Munch member'});
   }
   assert((await memberList()).every(m=>m.user.bot||Date.parse(m.joined_at)>cutoff||m.roles.includes(memberId)));
   await save('grandfathered',true);
 }
 console.log('Existing access confirmed');
 const mods=roles.filter(x=>['admin','moderator'].includes(keyOf(x.name)));
 assert.equal(mods.length,2);
 for(const [cat,keys] of Object.entries(kids)){
   for(const key of [cat,...keys]){
     const voice=cat==='rooms'||key==='staffvc',pub=personal.includes(key),privateStaff=cat==='staff';
     let x=c[key];
     if(!x){
       const overrides=privateStaff?[{id:g,type:0,deny:String(view)},...mods.map(m=>({id:m.id,type:0,allow:String(view)}))]:
         [{id:g,type:0,deny:String((pub?0n:view)|(readonly.includes(key)?stop:0n))},...pub?[]:[{id:memberId,type:0,allow:String(view)}]];
       x=c[key]=await r.post(R.guildChannels(g),{body:{name:names[key],parent_id:c[cat].id,type:voice?2:0,permission_overwrites:overrides,...voice?{}:{topic:captions[key]}}});
     }
     if(x.name!==names[key]){
       const updated=await r.patch(R.channel(x.id),{body:{name:names[key],...(captions[key]&&x.type===0?{topic:captions[key]}:{})}});
       assert(!updated.name.includes('-'),updated.name);x.name=updated.name;
     }
     if(privateStaff)continue;
     if(!pub)await setBits(x,memberId,view,0n);
     if(key==='verify')await setBits(x,memberId,0n,view);
     await setBits(x,g,pub?view:0n,(pub?0n:view)|(readonly.includes(key)?stop:0n));
     if(key==='announcements')for(const mod of mods)await setBits(x,mod.id,P.SendMessages,0n);
   }
   console.log('Styled',cat);
 }
 await r.patch(R.guild(g),{body:{default_message_notifications:1,verification_level:Math.max(2,server.verification_level),explicit_content_filter:2,afk_channel_id:c.afk.id,afk_timeout:900,system_channel_flags:server.system_channel_flags|1}});
 const restricted=P.MentionEveryone|P.CreateInstantInvite|P.ManageWebhooks|P.ManageRoles|P.ManageChannels|P.ManageGuild;
 if(BigInt(everyone.permissions)&restricted)await r.patch(R.guildRole(g,g),{body:{permissions:String(BigInt(everyone.permissions)&~restricted)}});
 for(const [key,target] of Object.entries({confessions:'anonlogs',...threaded?{}:{members:'joinlogs','member-leave':'joinlogs'},welcome:'welcome'}))await setAuditCategoryChannel(g,key,c[target].id);
 if(threaded){c.alerts={id:(await load('logs:threads')).alerts};return roles;}
 const rulesRoute=R.guildAutoModerationRules(g);
 try{
   const current=await r.get(rulesRoute);
   for(const [type,meta] of [[5,{mention_total_limit:5,mention_raid_protection_enabled:true}],[3,{}],[1,{keyword_filter:['*free nitro*','*discord-gift.*','*steamcommunity-gift.*','*claim your nitro*']}]]) {
     if(current.some(x=>x.name==='Munch '+type||(type!==1&&x.trigger_type===type)))continue;
     await r.post(rulesRoute,{body:{name:'Munch '+type,event_type:1,trigger_type:type,trigger_metadata:meta,enabled:true,actions:[{type:1},{type:2,metadata:{channel_id:c.alerts.id}}]}});
   }
 }catch(e){console.log('AutoMod',e.code,e.message.slice(0,80))}
 return roles;
}
