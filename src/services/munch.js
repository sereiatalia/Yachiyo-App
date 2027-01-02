import {Collection, PermissionFlagsBits as P, escapeMarkdown, AuditLogEvent} from 'discord.js';
import {MUNCH_ID as g, memberId, names, find, groups, levels, staff, admitted, roleFor, alternatives, card, row, button, safe, concerns, knownInviter, allShades, colorGroup} from '../ui/munch.js';
import {setupLogs,staffLog} from './munchLogs.js';
import {handleBook} from './munchBook.js';
import {query} from '../database/db.js';
import {saveAutoReacts,getAutoReacts} from './autoReactService.js';
import {setConfessionChannel} from './confessionService.js';
import {art} from '../ui/munchArt.js';
import {dailyQuestion} from './communityPrompts.js';
import {chatLevelFromXp} from './activityLeaderboardService.js';
import {buildActivityLeaderboardEmbed} from '../ui/activityLeaderboard.js';
import {getTicketByChannel,deleteTicket} from './ticketService.js';
import {isFeatureEnabled} from './guildFeatureService.js';
import {randomInt} from 'node:crypto';
import {readFile} from 'node:fs/promises';

async function addBunnyEmojis(guild){
 if(guild.id!==g||await load('plush:white'))return;
 const app=guild.client.application.emojis;
 const local=await guild.emojis.fetch(),remote=await app.fetch();
 const moods=['blush','angry','shy','shock','love','cry','sleep','yay','kiss'];
 for(const mood of moods){
   const name='snow_'+mood;
   const attachment=await readFile(new URL('../ui/bunnies/bun_'+mood+'.png',import.meta.url));
   if(!local.some(e=>e.name===name))await guild.emojis.create({attachment,name});
   if(!remote.some(e=>e.name===name))await app.create({attachment,name});
 }
 const expected=moods.map(k=>'snow_'+k);
 for(const manager of [guild.emojis,app]){
   const emojis=await manager.fetch();
   if(!expected.every(name=>emojis.some(e=>e.name===name&&e.available!==false)))throw Error('Incomplete bunny emoji set');
 }
 await save('plush:white',true);
 console.log('[Munch] Verified 9 snow white emojis in server and app');
}

const cooldowns=new Map();
const attempts=new Map(),joins=[],tasks=new Map();
let raidUntil=0;
const recent=()=>Date.now()<raidUntil;
const link=(guild,k)=>find(guild,k)?.toString()||k;
const send=(channel,embed,components=[])=>channel.send({embeds:[embed],components,allowedMentions:safe});
async function alert(guild,text){
 const channel=await staffLog(guild,'alerts');
 if(channel)return send(channel,card('staff notice',text));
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
 const channel=await staffLog(m.guild,'alerts');
 if(!channel)throw Error('Private review channel missing');
 const key='review:'+m.id,old=await load(key);
 if(old?.joined===m.joinedTimestamp&&old.source===source)return;
 const ref=m.id+':'+m.joinedTimestamp;
 const message=await send(channel,card('entrance review','<@'+m.id+'>　·　account created <t:'+Math.floor(m.user.createdTimestamp/1000)+':R>\n'+reason+'\n\nInvitation · '+escapeMarkdown(source)+'\nCheck with the inviter before approving.'),
 [row(button('Approve','munch:approve:'+ref),button('Hold','munch:hold:'+ref))]);
 await save(key,{joined:m.joinedTimestamp,id:message.id,source});
}
async function validSource(guild,user,source){
 if(!source.trim())return false;
 let after;
 const matches=new Collection();
 do{
   const page=await guild.members.list({limit:1000,after});
   for(const m of page.values())matches.set(m.id,m);
   if(page.size<1000)break;
   if(after===page.lastKey())throw Error('Member list did not advance');
   after=page.lastKey();
 }while(after);
 return knownInviter(matches,user,source);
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
   return i.showModal(modal('munch:submit','୨୧　enter Munch',['word','Word from the rules',16],['sum','Bunny check · '+a+' + '+b+' = ?',4],['source','Inviter’s username or display name',70]));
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
       const request=await load(key);
       if(!request?.source||!await validSource(guild,target,request.source))return tell('Inviter missing or no longer eligible. Ask them to verify again.');
       await grant(m);await save(key,null);
       await i.message.edit({components:[]});
     }
     await i.message.reply({content:action+' · reviewed by '+i.member.displayName,allowedMentions:safe});
     return tell(action==='approve'?'Access granted.':'Access stays closed until approved.');
   }
   if(admitted(m))return tell('You already have access.');
   const attempt=attempts.get(user),get=k=>i.fields.getTextInputValue(k).trim();
   if(!attempt?.answer||attempt.expires<Date.now())return tell('Please start a new check in the entrance.');
   const source=get('source');
   const ok=attempt.answer===get('sum')&&get('word').toLowerCase()==='mochi'&&await validSource(guild,user,source);
   delete attempt.answer;
   if(!ok){
     if(++attempt.count>=3){
       attempt.until=Date.now()+300000;
       await alert(guild,'Three failed checks · <@'+user+'> · five minute cooldown');
     }
     return tell('Entry declined. Check the word, sum and exact inviter username or unique display name. '+(attempt.until?'Try again in five minutes.':'Tap enter to retry.'));
   }
   const reasons=concerns(m,recent());
   const existing=await load('review:'+user);
   if(existing?.joined===m.joinedTimestamp||reasons.length){
     await review(m,reasons.join(' · '),source);
     return tell('A moderator will check your invitation. Your access is pending. Need help? '+link(guild,'tickets'));
   }
   await grant(m);attempts.delete(user);
   return tell('♡ Welcome in! Choose '+link(guild,'roles')+' and '+link(guild,'colors')+', then introduce yourself in '+link(guild,'intros')+'.');
 });
}
export async function sharedInvite(guild,botId){
   const entry=find(guild,'verify');
   return serial('shared-invite',async()=>{
     const invites=await entry.fetchInvites(false);
     const existing=invites.filter(x=>x.inviterId===botId&&x.maxAge===0&&x.maxUses===0&&!x.temporary&&!x.expiresTimestamp&&!x.targetType)
       .sort((a,b)=>a.createdTimestamp-b.createdTimestamp||a.code.localeCompare(b.code)).first();
     if(existing)return existing;
     const created=await entry.createInvite({maxAge:0,maxUses:0,temporary:false,unique:false,reason:'Shared Munch invitation'});
     if(created.maxAge!==0||created.maxUses!==0||created.temporary||created.expiresTimestamp)throw Error('Permanent invite unavailable');
     return created;
   });
}
export function qotdPost(roleId,question){
 return {content:'୨୧　<@&'+roleId+'>',embeds:[card('question of the day',question)],allowedMentions:{parse:[],roles:[roleId]}};
}
export function reserveLetter(i){
 const key=i.user.id+':anon';
 if(cooldowns.get(key)>Date.now())return false;
 cooldowns.set(key,Infinity);
 return true;
}

export function releaseLetter(i){
 const key=i.user.id+':anon';
 if(cooldowns.get(key)===Infinity)cooldowns.delete(key);
}

// Only called on the sender's ephemeral deferred reply.
export async function letterSent(i,content){
 const until=Date.now()+10000;
 cooldowns.set(i.user.id+':anon',until);
 async function tick(){
   const left=Math.ceil((until-Date.now())/1000);
   await i.editReply({content:content+'\n♡　'+(left>0?'Send again in '+left+'s':'You can send again!')});
   if(left>0)setTimeout(()=>tick().catch(()=>{}),Math.max(0,until-Date.now()-(left-1)*1000)).unref();
 }
 return tick();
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
 if(id==='munch:lookup'||id==='munch:sender'){
   if(!guild.ownerId||guild.ownerId!==i.user.id||i.channelId!==find(guild,'anonlogs')?.id){await tell('Only the server owner can look up a letter here.');return true}
   if(id==='munch:lookup')await i.showModal(modal('munch:sender','୨୧　private lookup',['number','Confession number',10]));
   else {
     const number=i.fields.getTextInputValue('number').trim().replace(/^#/,'');
     if(!/^[1-9][0-9]{0,9}$/.test(number)||Number(number)>2147483647){await tell('Enter a valid letter number.');return true}
     await i.deferReply({ephemeral:true});
     const sender=(await query('SELECT author_user_id FROM confessions WHERE guild_id=$1 AND confession_number=$2 AND message_id IS NOT NULL',[g,number])).rows[0]?.author_user_id;
     const member=sender&&await guild.members.fetch(sender).catch(()=>null);
     const user=sender&&!member&&await i.client.users.fetch(sender).catch(()=>null);
     await tell(sender?'Letter #'+number+' ♡ '+escapeMarkdown(member?.displayName||user?.username||'Former member')+' · <@'+sender+'>':'No posted letter with that number.');
   }
   return true;
 }
 if(!admitted(i.member)){await tell('Please enter through '+link(guild,'verify')+' first ♡');return true}
 if(id==='munch:invite'){
   await i.deferReply({ephemeral:true});
   const invite=await sharedInvite(guild,i.client.user.id);
   await tell('Copy this little note ♡\n\n꒰ᐢ. .ᐢ꒱  come hang out with me in Munch ♡\nWe can chat, watch movies or share a cozy call.\nAt the entrance, put @'+i.user.username+' as your inviter.\n'+invite.url);
   return true;
 }
 if(i.commandName==='confession'||id.startsWith('confession_submit')){
   const until=cooldowns.get(i.user.id+':anon');
   if(until>Date.now()){
     await tell(until===Infinity?'Your letter is sending ♡':'Please wait '+Math.ceil((until-Date.now())/1000)+'s ♡ Check your private timer.');
     return true;
   }
 }
 if(!id.startsWith('munch:'))return false;
 if(id==='munch:intro'||id.startsWith('munch:book:')){
   await handleBook(i,{load,save,serial,nextPage:async()=>
     (await query("INSERT INTO munch_state VALUES ('book:number','1') ON CONFLICT(key) DO UPDATE SET value=to_jsonb((munch_state.value::int)+1) RETURNING value")).rows[0].value});
   return true;
 }
 if(id.startsWith('munch:rank:')){
   await i.deferReply({ephemeral:true});
   const type=id.split(':')[2];
   if(type.startsWith('week')){
     const field=type==='weekvoice'?'voice':'chat';
     const {rows}=await query('SELECT user_id,'+field+' AS points FROM munch_week WHERE week=current_date-extract(isodow from current_date)::int+1 AND '+field+'>0 ORDER BY points DESC LIMIT 10');
     await tell('♡　This week · '+(field==='chat'?'messages':'voice minutes')+'\n'+(rows.map((x,n)=>(n+1)+' · <@'+x.user_id+'>　'+x.points).join('\n')||'No activity yet.'));
   }else await i.editReply({embeds:[await buildActivityLeaderboardEmbed(g,type,i.user.id)]});
 }else if(id==='munch:reset'){
   await i.deferReply({ephemeral:true});
   for(const role of i.member.roles.cache.values())if(Object.hasOwn(allShades,role.name))await i.member.roles.remove(roleFor(guild,role.name).id);
   await tell('Your name color is reset ♡');
 }else if(id==='munch:report'){
   const reports=find(guild,'reports');
   if(!reports||reports.permissionsFor(guild.roles.everyone).has(P.ViewChannel))throw Error('Missing private reports');
   await send(reports,card('letter report',i.message.url+' · by <@'+i.user.id+'>'));await tell('Staff have been notified. For details open a private ticket.');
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
   if(colorGroup(panel.group)){
     await m.roles.add(role.id);
     for(const other of m.roles.cache.values()){
       if(other.id===role.id||!Object.hasOwn(allShades,other.name)||other.id!==panel.roles[other.name])continue;
       await m.roles.remove(roleFor(m.guild,other.name).id);
       const group=Object.keys(groups).find(k=>colorGroup(k)&&groups[k].includes(other.name));
       const mid=await load('post:'+group),saved=await load('panel:'+mid);
       const old=mid===msg.id?msg:await msg.channel.messages.fetch(mid).catch(()=>null);
       for(const a of old?.reactions.cache.values()||[])if(saved?.options[a.emoji.id||a.emoji.name]===other.name)await a.users.remove(user.id).catch(()=>{});
     }
     return;
   }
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
 const category=message.channel.isThread?.()?message.channel.parent?.parentId:message.channel.parentId;
 if(!m||!admitted(m)||!xp||category===find(m.guild,'staff')?.id||category===find(m.guild,'helpdesk')?.id)return;
 await weekly([m.id],'chat');
 const level=chatLevelFromXp(xp);
 if(levels[level]&&(xp===1||level!==chatLevelFromXp(xp-1)))await m.roles.add(roleFor(m.guild,levels[level]).id);
 if([names.media,names.littlemoments].includes(message.channel.name)&&message.attachments.size)await message.react('🩷');
 if(message.channel.name===names.suggestions){await message.react('♡️').catch(()=>message.react('🤍'));await message.react('👎')}
}
export const movingKeys=['intros','boost','confessions'];
export function bottomPanel(k){
 const [title,description,controls]={
  intros:['intro','૮꒰ ˶• ༝ •˶꒱ა　let us get to know you!\n\nOnly your nickname is required. Preview your page before sharing it with members. Tap again to edit. Drafts last 15 minutes.',[button('Introduce myself','munch:intro')]],
  boost:['ribbon club','♡　Thank you for supporting Munch! Find your favorite shade in the colors channel.',[]],
  confessions:['mailbox','ᝰ　Your letter appears anonymously. Only the server owner can look up its sender by number. Please leave out private details.',[button('Write a letter','confession_submit_again')]]
 }[k];
 const h=card(title,description);h.image={url:'attachment://lace.png'};
 return {embeds:[h],components:controls.length?[row(...controls)]:[],allowedMentions:safe};
}
export async function bump(channel,k,expected){
 const current=await load('bottom:'+k);
 const last=(await channel.messages.fetch({limit:1})).first();
 if(!last||last.id===current||last.id!==expected||Date.now()-last.createdTimestamp<10000)return;
 const old=current&&await channel.messages.fetch({message:current,force:true}).catch(e=>{if(e.code!==10008)throw e});
 if(old&&(old.author.id!==channel.client.user.id||old.pinned||old.reactions.cache.some(r=>r.count>(r.me?1:0))))return;
 const payload=bottomPanel(k);
 if(old&&old.embeds[0]?.description!==payload.embeds[0].description)return;
 if(channel.lastMessageId&&channel.lastMessageId!==expected)return;
 const fresh=await channel.send({...payload,files:[{name:'lace.png',attachment:art('','lace')}]});
 await save('bottom:'+k,fresh.id);
 if(old)await old.delete();
}
export async function setupBunnies(guild){
 if(guild.id!==g)throw Error('Wrong server');
 const anon=find(guild,'confessions');
 if(!anon)throw Error('Missing mailbox');
 await setConfessionChannel(g,anon.id);
 await refreshIntro(guild);
 await setupIcons(guild);
}
async function refreshIntro(guild){
 const intro=find(guild,'intros');
 const id=await load('bottom:intros');
 if(id&&intro){
   const panel=await intro.messages.fetch(id);
   if(panel.author.id!==guild.client.user.id)throw Error('Unexpected intro author');
   const payload=bottomPanel('intros');
   if(!panel.attachments.some(a=>a.name==='lace.png'))payload.files=[{name:'lace.png',attachment:art('','lace')}];
   await panel.edit(payload);
   await save('book:v2',true);
 }
}
async function setupIcons(guild){
 const pairs={rules:['letter','paw'],intros:['hello','hug'],boost:['ribbon','sparkle']};
 const app=guild.client.application.emojis;
 const existing=await app.fetch(),local=await guild.emojis.fetch();
 for(const [key,icons] of Object.entries(pairs)){
   const channel=find(guild,key);
   if(!channel)throw Error('Missing '+key);
   const selected=[];
   for(const icon of icons){
     const name='munch_'+icon,attachment=art(icon,'badge');
     const emoji=existing.find(e=>e.name===name)||await app.create({attachment,name});
     const shared=local.find(e=>e.name===name)||await guild.emojis.create({attachment,name}).catch(e=>{console.error('[Munch emoji]',name,e.code);return null});
     selected.push((shared||emoji).toString());
   }
   const settings=await getAutoReacts(g,channel.id);
   await saveAutoReacts(g,channel.id,[...new Set([...settings,...selected])]);
   for(const state of key==='rules'?['post:rules']:['post:'+key,'bottom:'+key]){
     const mid=await load(state);
     if(!mid)continue;
     const m=await channel.messages.fetch(mid);
     if(m.author.id!==guild.client.user.id)continue;
     for(const icon of selected)await m.react(icon);
   }
 }
 await sharedInvite(guild,guild.client.user.id);
 await save('bunnies:v1',true);
}
export async function startMunch(client,paused){
 const guild=client.guilds.cache.get(g);
 if(!guild)return;
 await tables();
 await query('CREATE TABLE IF NOT EXISTS munch_week(week DATE,user_id TEXT,chat INT DEFAULT 0,voice INT DEFAULT 0,PRIMARY KEY(week,user_id))');
 try {
 const infoChannel=find(guild,'info'), infoId=await load('post:info');
 if(infoChannel&&infoId){
   const infoMessage=await infoChannel.messages.fetch(infoId).catch(()=>null);
   if(infoMessage?.author.id===client.user.id){
     const description='ᙏ̤̫　welcome to Munch ♡\n\n𐙚　a cozy corner for friends, little stories and shared moments.\n\n୨୧　created · <t:'+Math.floor(guild.createdTimestamp/1000)+':D>\n♡　members · '+guild.memberCount+'\n\n𐙚　pick '+link(guild,'roles')+' and '+link(guild,'colors')+'\nᝰ　say hello in '+link(guild,'intros')+' or '+link(guild,'chat')+'\n♪　make a room in '+link(guild,'createroom')+'\n\n“Come as you are. There is a little place for you here.”';
     await infoMessage.edit({embeds:infoMessage.embeds.map((e,index)=>({...e.toJSON(),...(index===0?{description}:{})})),allowedMentions:{parse:[]}});
     console.log('[Munch] Info panel refreshed in place');
   }
 }
 } catch(error) {console.error('[Munch info]',error.message);}
 // Preserve past weeks on restart. The leaderboard already filters to the current week.
 const on=(event,fn)=>client.on(event,(x,...args)=>{
   if(!paused(g)&&(x.guild?.id||args[0]?.id)===g)Promise.resolve(fn(x,...args)).catch(console.error);
 });
 const timers=new Map();
 function schedule(k,channel,id){
   clearTimeout(timers.get(k));
   timers.set(k,setTimeout(()=>{
     if(!paused(g))serial('bottom:'+k,()=>bump(channel,k,id)).catch(console.error);
   },10100));
 }
 on('messageCreate',msg=>{
   const k=movingKeys.find(key=>find(guild,key)?.id===msg.channelId);
   if(!k||msg.author.id===client.user.id&&msg.embeds[0]?.description===bottomPanel(k).embeds[0].description)return;
   schedule(k,msg.channel,msg.id);
 });
 for(const k of movingKeys){
   const channel=find(guild,k);
   if(channel?.lastMessageId&&await load('bottom:'+k))schedule(k,channel,channel.lastMessageId);
 }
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
   const panel=await load('panel:'+await load('post:roles'));
   const role=guild.roles.cache.get(panel?.roles?.QOTD);
   if(!role||role.name!=='QOTD')throw Error('Check Munch QOTD reaction role');
   await channel.send(qotdPost(role.id,await dailyQuestion(g)));
   await save('day',day);
 }
 setInterval(()=>tick().catch(console.error),60000).unref();
 if(!paused(g)&&!await load('bunnies:v1'))await setupBunnies(guild);
 else if(!paused(g)&&!await load('book:v2'))await refreshIntro(guild);
 if(!paused(g))await setupLogs(guild,load,save);
 if(!paused(g))await addBunnyEmojis(guild);
}

