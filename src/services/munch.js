import {PermissionFlagsBits as P, escapeMarkdown, AuditLogEvent} from 'discord.js';
import {MUNCH_ID as g, memberId, find, groups, levels, staff, admitted, roleFor, alternatives, card, row, button, safe, concerns, knownInviter} from '../ui/munch.js';
import {query} from '../database/db.js';
import {dailyQuestion} from './communityPrompts.js';
import {chatLevelFromXp} from './activityLeaderboardService.js';
import {buildActivityLeaderboardEmbed} from '../ui/activityLeaderboard.js';
import {getTicketByChannel,deleteTicket} from './ticketService.js';
import {isFeatureEnabled} from './guildFeatureService.js';
import {randomInt} from 'node:crypto';

const cooldowns=new Map();
const attempts=new Map(),joins=[],tasks=new Map();
let raidUntil=0;
const recent=()=>Date.now()<raidUntil;
const link=(guild,k)=>find(guild,k)?.toString()||k;
const send=(channel,embed,components=[])=>channel.send({embeds:[embed],components,allowedMentions:safe});
function alert(guild,text){
 const channel=find(guild,'alerts');
 if(channel&&!channel.permissionsFor(guild.roles.everyone).has(P.ViewChannel))return send(channel,card('staff notice',text));
}
async function serial(id,fn){
 const previous=tasks.get(id)||Promise.resolve();
 const p=previous.catch(()=>{}).then(fn);tasks.set(id,p);
 try{return await p}finally{if(tasks.get(id)===p)tasks.delete(id)}
}
export async function tables(){
 await query('CREATE TABLE IF NOT EXISTS munch_state (key TEXT PRIMARY KEY, value JSONB NOT NULL)');
}
export async function save(key,value){
 await query('INSERT INTO munch_state VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value',[key,JSON.stringify(value)]);
}
export async function load(key){
 return (await query('SELECT value FROM munch_state WHERE key=$1',[key])).rows[0]?.value;
}
async function grant(m){
 const r=m.guild.roles.cache.get(memberId);
 if(!r?.editable||r.permissions.bitfield!==0n||m.pending||m.user.bot||m.communicationDisabledUntilTimestamp>Date.now())throw Error('Member or role unavailable');
 await m.roles.add(memberId,'Munch entrance approved');
}
const modal=(id,title,...fields)=>({custom_id:id,title,components:fields.map(([key,label,max_length,style=1])=>row({type:4,custom_id:key,label,style,required:true,max_length}))});
async function review(m,reason,source){
 const channel=find(m.guild,'alerts');
 if(!channel||channel.permissionsFor(m.guild.roles.everyone).has(P.ViewChannel))throw Error('Private review channel missing');
 const key='review:'+m.id,old=await load(key);
 if(old?.joined===m.joinedTimestamp)return;
 const ref=m.id+':'+m.joinedTimestamp;
 const message=await send(channel,card('entrance review','<@'+m.id+'>　·　account created <t:'+Math.floor(m.user.createdTimestamp/1000)+':R>\n'+reason+'\n\nInvitation · '+escapeMarkdown(source)+'\nCheck with the inviter before approving.'),
 [row(button('Approve','munch:approve:'+ref),button('Hold','munch:hold:'+ref))]);
 await save(key,{joined:m.joinedTimestamp,id:message.id});
}
async function verify(i,id,tell){
 const guild=i.guild,user=i.user.id;
 if(id==='munch:agree')return tell('Please use '+link(guild,'verify')+' to enter ♡');
 if(id==='munch:verify'){
   if(admitted(i.member))return tell('You already have access ♡');
   const prev=attempts.get(user);
   if(prev?.until>Date.now())return tell('Please try again in five minutes, or open a ticket.');
   const a=randomInt(2,10),b=randomInt(1,10);
   attempts.set(user,{answer:String(a+b),count:prev?.until?0:prev?.count||0,expires:Date.now()+300000});
   return i.showModal(modal('munch:submit','୨୧　enter Munch',['word','Word from the rules',16],['sum','Bunny check · '+a+' + '+b+' = ?',4],['source','Who invited you? Nickname or source only',70]));
 }
 await i.deferReply({ephemeral:true});
 const [,action,target,stamp]=id.split(':');
 if(target&&!staff(i.member))return tell('Staff only.');
 return serial(target||user,async()=>{
   const m=await guild.members.fetch({user:target||user,force:true});
   if(target){
     const key='review:'+target;
     if(!['approve','hold'].includes(action)||String(m.joinedTimestamp)!==stamp||(await load(key))?.id!==i.message.id)return tell('This request is no longer current.');
     if(action==='approve'){
       await grant(m);await save(key,null);
       await i.message.edit({components:[]});
     }
     await i.message.reply({content:action+' · reviewed by '+i.member.displayName,allowedMentions:safe});
     return tell(action==='approve'?'Access granted.':'Access stays closed until approved.');
   }
   if(admitted(m))return tell('You already have access.');
   const attempt=attempts.get(user),get=k=>i.fields.getTextInputValue(k).trim();
   if(!attempt?.answer||attempt.expires<Date.now())return tell('Please start a new check in the entrance.');
   const ok=attempt.answer===get('sum')&&get('word').toLowerCase()==='mochi';
   delete attempt.answer;
   if(!ok){
     if(++attempt.count>=3){
       attempt.until=Date.now()+300000;
       await alert(guild,'Three failed checks · <@'+user+'> · five minute cooldown');
     }
     return tell('Check the rules word and sum. '+(attempt.until?'Try again in five minutes.':'Tap enter to retry.'));
   }
   const reasons=concerns(m,recent()),source=get('source');
   if(source.length<2||/https?:|discord\.gg|free nitro|@everyone/i.test(source))reasons.push('invitation needs confirmation');
   if(!reasons.length){
     const members=await guild.members.list({limit:1000}).catch(()=>null);
     if(!members||!knownInviter(members,user,source))reasons.push('inviter not confirmed');
   }
   const existing=await load('review:'+user);
   if(existing?.joined===m.joinedTimestamp||reasons.length){
     await review(m,reasons.join(' · '),source);
     return tell('A moderator will check your invitation. Your access is pending. Need help? '+link(guild,'tickets'));
   }
   await grant(m);attempts.delete(user);
   return tell('♡ Welcome in! Choose '+link(guild,'roles')+' and '+link(guild,'colors')+', then introduce yourself in '+link(guild,'intros')+'.');
 });
}
export async function handleMunchInteraction(i){
 const id=i.customId||'',guild=i.guild;
 const tell=content=>i.deferred?i.editReply({content,allowedMentions:safe}):i.reply({content,ephemeral:true,allowedMentions:safe});
 if(/^munch:(verify|agree|submit|approve|hold)(:|$)/.test(id)){
   await verify(i,id,tell);return true;
 }
 if(id==='ticket_category_select'||id.startsWith('ticket_form:')||id==='ticket_close'||id.startsWith('munch:ticket')){
   if(id.startsWith('ticket_form:')){
     if((await query('SELECT 1 FROM tickets WHERE guild_id=$1 AND user_id=$2',[g,i.user.id])).rowCount){
       await tell('You already have an open ticket. Please continue there.');return true;
     }
   }
   if(id==='ticket_close'||id.startsWith('munch:ticket')){
     const t=await getTicketByChannel(i.channelId);
     if(!t||(!staff(i.member)&&t.user_id!==i.user.id)){await tell('This ticket is private.');return true}
     if(id==='ticket_close')await i.reply({content:'Close this ticket? Its channel will be deleted. Save what you need first.',ephemeral:true,components:[row(button('Confirm close','munch:ticketend',4))]});
     else if(id==='munch:ticketend'){
       await tell('Closing your ticket.');await i.channel.delete('Ticket closure confirmed');await deleteTicket(i.channelId);
     }else if(!staff(i.member))await tell('Staff only.');
     else if(id==='munch:ticketclaim')await i.update({content:'♡ Claimed by '+escapeMarkdown(i.member.displayName),components:[],allowedMentions:safe});
     return true;
   }
   return false;
 }
 if(!admitted(i.member)){await tell('Please enter through '+link(guild,'verify')+' first ♡');return true}
 if(id==='confession_submit'||id.startsWith('confession_reply_submit')||id==='munch:report'||id==='munch:post'){
   const key=i.user.id+':'+id.split(':')[0];
   if(cooldowns.get(key)>Date.now()){await tell('Give it a minute before posting again ♡');return true}
   cooldowns.set(key,Date.now()+60000);
 }
 if(!id.startsWith('munch:'))return false;
 if(id==='munch:intro')await i.showModal(modal('munch:post','୨୧　say hello',['nick','Your nickname',40],['about','Hobbies, music or a little about you',500,2]));
 else if(id==='munch:post'){
   const text=['nick','about'].map(k=>escapeMarkdown(i.fields.getTextInputValue(k))).join('\n\nᝰ　');
   await send(find(guild,'intros'),card('a little about <@'+i.user.id+'>',text));await tell('Your introduction is up ♡');
 }else if(id==='munch:template')await tell('୨୧　a little about me\n\n𐙚　name ·\nᝰ　pronouns ·\n♡　hobbies ·\n♪　music ·\nᙏ̤̫　games ·\n☾　likes ·\n\n꒰ᐢ. .ᐢ꒱');
 else if(id.startsWith('munch:rank:')){
   await i.deferReply({ephemeral:true});
   const type=id.split(':')[2];
   if(type.startsWith('week')){
     const field=type==='weekvoice'?'voice':'chat';
     const {rows}=await query('SELECT user_id,'+field+' AS points FROM munch_week WHERE week=current_date-extract(isodow from current_date)::int+1 AND '+field+'>0 ORDER BY points DESC LIMIT 10');
     await tell('♡　This week · '+(field==='chat'?'messages':'voice minutes')+'\n'+(rows.map((x,n)=>(n+1)+' · <@'+x.user_id+'>　'+x.points).join('\n')||'No activity yet.'));
   }else await i.editReply({embeds:[await buildActivityLeaderboardEmbed(g,type,i.user.id)]});
 }else if(id==='munch:reset'){
   await i.deferReply({ephemeral:true});
   for(const name of groups.colors){const r=roleFor(guild,name);if(i.member.roles.cache.has(r.id))await i.member.roles.remove(r.id)}
   await tell('Your name color is reset ♡');
 }else if(id==='munch:report'){
   await alert(guild,'Letter reported · '+i.message.url+' · by <@'+i.user.id+'>');await tell('Staff have been notified. For details open a private ticket.');
 }else if(id==='munch:count')await tell('ᙏ̤̫　'+guild.memberCount+' members · '+guild.channels.cache.filter(x=>x.isVoiceBased()).reduce((a,x)=>a+x.members.size,0)+' in voice');
 else await tell('Use the updated panels in '+link(guild,'roles')+' and '+link(guild,'colors')+'.');
 return true;
}
export async function reactMunch(reaction,user,add){
 const msg=reaction.message;
 if(msg.author?.id!==msg.client.user.id||![find(msg.guild,'roles')?.id,find(msg.guild,'colors')?.id].includes(msg.channelId))return false;
 const panel=await load('panel:'+msg.id);
 if(!panel)return false;
 const name=panel.options[reaction.emoji.id||reaction.emoji.name];
 if(!name||!groups[panel.group]?.includes(name))return true;
 await serial(user.id,async()=>{
   const m=await msg.guild.members.fetch({user:user.id,force:true});
   if(!admitted(m))return;
   const role=roleFor(m.guild,name);
   if(role.id!==panel.roles[name])return;
   if(!add){if(m.roles.cache.has(role.id))await m.roles.remove(role.id);return}
   for(const other of alternatives(panel.group,name)){
     if(name===other)continue;
     const id=panel.roles[other];
     if(m.roles.cache.has(id)){
       if(roleFor(m.guild,other).id!==id)throw Error('Unexpected role mapping');
       await m.roles.remove(id);
       const key=Object.keys(panel.options).find(k=>panel.options[k]===other);
       await msg.reactions.cache.get(key)?.users.remove(user.id).catch(()=>{});
     }
   }
   await m.roles.add(role.id);
 });
 return true;
}

async function weekly(ids,field){
 if(!ids.length)return;
 await query('INSERT INTO munch_week(week,user_id,'+field+') SELECT current_date-extract(isodow from current_date)::int+1,unnest($1::text[]),1 ON CONFLICT(week,user_id) DO UPDATE SET '+field+'=munch_week.'+field+'+1',[ids]);
}
export async function munchActivity(message,xp){
 const m=message.member;
 if(!m||!admitted(m)||!xp||message.channel.parentId===find(m.guild,'staff')?.id||message.channel.parentId===find(m.guild,'helpdesk')?.id)return;
 await weekly([m.id],'chat');
 const level=chatLevelFromXp(xp);
 if(levels[level]&&(xp===1||level!==chatLevelFromXp(xp-1)))await m.roles.add(roleFor(m.guild,levels[level]).id);
 if([names.media,names.littlemoments].includes(message.channel.name)&&message.attachments.size)await message.react('🩷');
 if(message.channel.name===names.suggestions){await message.react('♡️').catch(()=>message.react('🤍'));await message.react('👎')}
}
export async function startMunch(client,paused){
 const guild=client.guilds.cache.get(g);
 if(!guild)return;
 await tables();
 await query('CREATE TABLE IF NOT EXISTS munch_week(week DATE,user_id TEXT,chat INT DEFAULT 0,voice INT DEFAULT 0,PRIMARY KEY(week,user_id))');
 await query("DELETE FROM munch_week WHERE week < current_date-14");
 const on=(event,fn)=>client.on(event,(x,...args)=>{
   if(!paused(g)&&(x.guild?.id||args[0]?.id)===g)Promise.resolve(fn(x,...args)).catch(console.error);
 });
 on('guildMemberAdd',async m=>{
   if(m.user.bot)return;
   joins.push(Date.now());while(joins[0]<Date.now()-60000)joins.shift();
   if(joins.length>=5){raidUntil=Date.now()+900000;await alert(guild,'Join spike · new arrivals need staff review for 15 minutes.')}
   if([25,50,100,200,500].includes(guild.memberCount))await send(find(guild,'welcome'),card('little milestone',guild.memberCount+' members ♡'));
 });
 on('guildMemberRemove',m=>save('review:'+m.id,null));
 on('guildMemberUpdate',async (before,after)=>{
   if(!before.premiumSinceTimestamp&&after.premiumSinceTimestamp&&find(guild,'boost'))await send(find(guild,'boost'),card('ribbon club','Thank you for boosting, <@'+after.id+'> ♡'));
 });
 on('guildAuditLogEntryCreate',async entry=>{
   if(entry.executorId===client.user.id)return;
   if([AuditLogEvent.RoleDelete,AuditLogEvent.ChannelDelete,AuditLogEvent.WebhookCreate,AuditLogEvent.RoleUpdate,AuditLogEvent.ChannelOverwriteUpdate,AuditLogEvent.BotAdd].includes(entry.action))
     await alert(guild,'Check the audit log · '+AuditLogEvent[entry.action]+' · <@'+entry.executorId+'>');
 });
 async function tick(){
   if(paused(g))return;
   const now=new Date();
   for(const [key,until] of cooldowns)if(until<Date.now())cooldowns.delete(key);
   for(const [id,a] of attempts)if((a.until||a.expires)<Date.now())attempts.delete(id);
   if(isFeatureEnabled(g,'activity'))await weekly(guild.voiceStates.cache.filter(v=>v.channelId&&v.channelId!==guild.afkChannelId&&v.member&&!v.member.user.bot&&admitted(v.member)).map(v=>v.id),'voice');
   const channel=find(guild,'qotd');
   if(!channel||now.getUTCHours()!==10||!isFeatureEnabled(g,'games'))return;
   const day=now.toISOString().slice(0,10);
   if(await load('day')===day)return;
   await send(channel,card('question of the day',await dailyQuestion(g)));
   await save('day',day);
 }
 setInterval(()=>tick().catch(console.error),60000).unref();
}

