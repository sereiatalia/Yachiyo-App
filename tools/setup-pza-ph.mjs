import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {REST,Routes,PermissionFlagsBits as P} from 'discord.js';
import {PZA_CLASSES,PZA_COLORS,pzaEmojiName,PZA_TITLE,PZA_DESCRIPTION} from '../src/services/pzaRoles.js';
import {getReactionRolePanels,getReactionRolePanel,createReactionRolePanel,addReactionRoleOption,setReactionRolePanelMessage} from '../src/services/reactionRoleService.js';
import {saveTempVoiceSettings} from '../src/services/tempVoiceService.js';
import {saveTicketSettings,setTicketPanel,addTicketAccessRole} from '../src/services/ticketService.js';
import {db} from '../src/database/db.js';
import {setLogChannel} from '../src/services/guildService.js';

const G='1584863284476256321', reason='PZA PH Safehouse setup requested by server owner';
const r=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
const guild=await r.get(Routes.guild(G)); assert.equal(guild.name,'PZA PH');
const me=await r.get(Routes.user());
let roles=await r.get(Routes.guildRoles(G)), channels=await r.get(Routes.guildChannels(G));
const initial={guild,roles,channels};
const spec=[['Admin',0xe05263,P.Administrator],['Moderator',0x58a6ff,P.ManageMessages|P.ModerateMembers|P.ViewAuditLog],['Event Host',0xf2bd50,P.ManageEvents],...PZA_CLASSES.map(n=>['PZA · '+n,PZA_COLORS[n],0n]),['Member',0xaebfd2,0n],['Squad Ping',0x35c9b0,0n],['Event Ping',0xc980e8,0n],['Update Ping',0xed9853,0n]];
assert.equal(new Set(spec.map(s=>s[0])).size,24);
if(!process.argv.includes('--apply')){console.log(JSON.stringify({guild:guild.name,id:G,existingChannels:channels.map(c=>c.name),roles:spec.map(([name,color])=>({name,color:color.toString(16)})),description:'The Philippine community for Pixel Zombie Arena. Find your squad, share class builds, and survive together. New players and veterans welcome.'},null,2));await db.end();process.exit(0);}
await mkdir('/tmp/pza-ph-setup',{recursive:true});
await writeFile('/tmp/pza-ph-setup/before-'+Date.now()+'.json',JSON.stringify(initial));
const roleMap={};
for(const [name,color,permissions] of spec){let role=roles.find(x=>x.name===name&&!x.managed);if(role){assert.equal(BigInt(role.permissions),permissions,'Existing role permissions differ: '+name);role=await r.patch(Routes.guildRole(G,role.id),{body:{color},reason});}else{role=await r.post(Routes.guildRoles(G),{body:{name,color,permissions:String(permissions),hoist:['Admin','Moderator','Event Host'].includes(name),mentionable:false},reason});roles.push(role);}roleMap[name]=role.id;console.log('ROLE',name);}
await r.patch(Routes.guildRoles(G),{body:spec.map(([name],i)=>({id:roleMap[name],position:spec.length-i})),reason});
const bits=(...ps)=>String(ps.reduce((a,b)=>a|b,0n));
const allowStaff=[{id:me.id,type:1,allow:bits(P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.Connect,P.Speak,P.ManageChannels),deny:'0'},...['Admin','Moderator'].map(n=>({id:roleMap[n],type:0,allow:bits(P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.Connect,P.Speak),deny:'0'}))];
const privatePerms=[{id:G,type:0,deny:bits(P.ViewChannel),allow:'0'},...allowStaff];
const readPerms=[{id:G,type:0,deny:bits(P.SendMessages,P.CreatePublicThreads,P.CreatePrivateThreads,P.SendMessagesInThreads),allow:bits(P.ViewChannel,P.ReadMessageHistory,P.AddReactions)},...allowStaff];
const catMap={},chMap={};
async function ensure(name,type,parent,aliases=[],topic,overwrites){let c=channels.find(x=>x.type===type&&[name,...aliases].includes(x.name));const body={name,...(parent?{parent_id:parent}:{}),...(topic?{topic}:{}),...(overwrites?{permission_overwrites:overwrites}:{})};if(c)c=await r.patch(Routes.channel(c.id),{body,reason});else{c=await r.post(Routes.guildChannels(G),{body:{...body,type},reason});channels.push(c);}return c;}
const groups=[['start','🧭 ━ START HERE',['START']],['community','☕ ━ COMMUNITY',['COMMUNITY']],['pza','⚔️ ━ PIXEL ZOMBIE ARENA',[]],['voice','🎧 ━ VOICE LOUNGE',['VOICE CH']],['help','📬 ━ HELP DESK',[]],['staff','🛡️ ━ STAFF ONLY',[]]];
for(const [key,name,aliases] of groups)catMap[key]=(await ensure(name,4,null,aliases,undefined,key==='staff'?privatePerms:undefined)).id;
const layout=[
['entrance','👋・entrance','start',['entrance'],'Welcome to PZA PH. Start with the rules, choose your classes, and find your squad.',true],
['rules','📜・rules','start',[],'Keep the Safehouse welcoming. Read the community rules before participating.',true],
['announcements','📣・announcements','start',[],'Official PZA PH community news. Event times use Philippine time (UTC+8).',true],
['roles','🎭・choose-your-roles','start',[],'React to select your classes and optional notification roles.',true],
['tambayan','💬・tambayan','community',[],'Your everyday hangout. Welcome new players, talk PZA, and keep it friendly.'],
['media','📷・media','community',['clips-and-highlights'],'Share clips, screenshots, artwork, and memorable runs. Credit creators.'],
['invites','🎮・invites','pza',[],'Find a squad: when you play · mode · open slots · classes needed · voice optional/required.'],
['builds','📚・class-builds','pza',[],'Share class builds and team combinations. Use a thread for each build or question.'],
['contact','🎫・contact-staff','help',[],'Open a private ticket for reports, questions, or feedback. Do not post personal information publicly.',true],
['suggestions','💡・suggestions','help',[],'Suggest an improvement. Explain the idea and how it helps the community.'],
['staff','💬・staff-chat','staff',[],'Private staff coordination.'],['reports','📋・reports','staff',[],'Private staff report follow-up. Member reports should arrive through tickets.'],['logs','⚙️・bot-logs','staff',[],'Private Yachiyo moderation and server logs.']];
for(const [key,name,group,aliases,topic,readonly] of layout){const perms=group==='staff'?privatePerms:readonly?readPerms:undefined;chMap[key]=(await ensure(name,0,catMap[group],aliases,topic,perms)).id;console.log('CHANNEL',name);}
chMap.create=(await ensure('➕・Create Your VC',2,catMap.voice,['Lobby'])).id;
chMap.afk=(await ensure('💤・AFK',2,catMap.voice,['Gaming'])).id;
await r.patch(Routes.guildChannels(G),{body:groups.map(([key],i)=>({id:catMap[key],position:i})),reason});
await r.patch(Routes.guildChannels(G),{body:[...layout.map(([key,,,],i)=>({id:chMap[key],position:i})),{id:chMap.create,position:0},{id:chMap.afk,position:1}],reason});
const assets={};for(const name of ['icon','welcome','rules','classes','support'])assets[name]=await readFile(new URL('../assets/pza-ph/'+name+'.png',import.meta.url));
await r.patch(Routes.guild(G),{body:{icon:'data:image/png;base64,'+assets.icon.toString('base64')},reason});
const description='The Philippine community for Pixel Zombie Arena. Find your squad, share class builds, and survive together. New players and veterans welcome.';
try{await r.patch(Routes.guild(G),{body:{description},reason});}catch(e){console.log('DESCRIPTION_FIELD_UNAVAILABLE',e.code);}
async function panel(channel,title,description,asset,components=[]){const messages=await r.get(Routes.channelMessages(channel),{query:new URLSearchParams({limit:'100'})});const old=messages.find(m=>m.author.id===me.id&&m.embeds.some(e=>e.title===title));const body={embeds:[{title,description,color:0xb77b55,...(asset?{image:{url:'attachment://'+asset+'.png'}}:{})}],components,allowed_mentions:{parse:[]}};const opts={body,...(asset?{files:[{data:assets[asset],name:asset+'.png'}]}:{})};return old?r.patch(Routes.channelMessage(channel,old.id),opts):r.post(Routes.channelMessages(channel),opts);}
const link=(label,id)=>({type:2,style:5,label,url:'https://discord.com/channels/'+G+'/'+id});
await panel(chMap.entrance,'WELCOME TO PZA PH',description+'\n\n**Your first steps**\n1. Read the community rules.\n2. Choose the classes you play and your notification preferences.\n3. Introduce yourself in the hangout or find teammates in invites.\n\nNew players and veterans are welcome here.', 'welcome',[{type:1,components:[link('Read rules',chMap.rules),link('Choose roles',chMap.roles),link('Find a squad',chMap.invites)]}]);
await panel(chMap.rules,'SAFEHOUSE RULES','**1 · Respect everyone**\nNo harassment, discrimination, threats, or personal attacks.\n\n**2 · Keep it safe**\nNo explicit content, scams, suspicious links, or sharing private information.\n\n**3 · Play fairly**\nDo not promote exploits, cheats, or account theft.\n\n**4 · Use the right channels**\nKeep spam, repeated pings, and unsolicited advertising out of the server. Credit shared media.\n\n**5 · Respect the squad**\nAsk before joining private rooms. No voice disruption or pressure to share personal details.\n\n**6 · Get help privately**\nUse <#'+chMap.contact+'> for concerns. Follow staff guidance and discuss disagreements respectfully.', 'rules');
const app=await r.get('/oauth2/applications/@me');const emojiResult=await r.get(Routes.applicationEmojis(app.id));const emojis=emojiResult.items??emojiResult;
async function reactionPanel(title,description,options,asset){let rec=(await getReactionRolePanels(G)).find(p=>p.channel_id===chMap.roles&&p.title===title);if(!rec)rec=await createReactionRolePanel(G,chMap.roles,title,description,0xb77b55);for(const [role,emoji] of options)await addReactionRoleOption(rec.id,role,emoji);const full=await getReactionRolePanel(rec.id,G);let msg;if(rec.message_id){msg=await r.get(Routes.channelMessage(chMap.roles,rec.message_id));}else{msg=await panel(chMap.roles,title,description,asset);await setReactionRolePanelMessage(rec.id,msg.id);}for(const o of full.options){const custom=o.emoji.match(/^<a?:([^:]+):(\d+)>$/);const emoji=custom?custom[1]+':'+custom[2]:o.emoji;await r.put(Routes.channelMessageOwnReaction(chMap.roles,msg.id,emoji));}return msg;}
const classOpts=PZA_CLASSES.map(n=>{const e=emojis.find(e=>e.name===pzaEmojiName(n));assert.ok(e,'Missing class emoji: '+n);return [roleMap['PZA · '+n],'<:'+e.name+':'+e.id+'>'];});
await reactionPanel(PZA_TITLE,PZA_DESCRIPTION+'\n\n'+PZA_CLASSES.map((n,i)=>classOpts[i][1]+' '+n).join('\n'),classOpts,'classes');
await reactionPanel('COMMUNITY & NOTIFICATIONS','React to join the community or choose optional notifications. Remove your reaction to remove that role.\n\n✅ Member\n🎮 Squad Ping\n🎉 Event Ping\n📣 Update Ping',[['Member','✅'],['Squad Ping','🎮'],['Event Ping','🎉'],['Update Ping','📣']].map(([n,e])=>[roleMap[n],e]));
await saveTempVoiceSettings(G,chMap.create,catMap.voice);
await setLogChannel(G,chMap.logs);
await panel(chMap.create,'CREATE YOUR VOICE ROOM','Join this channel to create your own temporary voice room. Yachiyo will move you into it and post the room controls in its chat. Your chosen room name is remembered. Empty rooms are removed after 10 seconds.');
await saveTicketSettings(G,chMap.contact,catMap.staff);for(const n of ['Admin','Moderator'])await addTicketAccessRole(G,roleMap[n]);
const ticket=await panel(chMap.contact,'CONTACT STAFF','Need help or want to report a concern? Choose a category below to open a private ticket. Only you and the staff team can read it.\n\nNever share passwords or account recovery codes.','support',[{type:1,components:[{type:3,custom_id:'ticket_category_select',placeholder:'Choose a ticket category',options:[{label:'Reports',value:'reports',description:'Report a concern privately'},{label:'Suggestions',value:'suggestions',description:'Discuss a server idea with staff'},{label:'Feedback',value:'feedback',description:'Ask for help or share feedback'}]}]}]);await setTicketPanel(G,ticket.id);
await writeFile('/tmp/pza-ph-setup/result.json',JSON.stringify({guild:G,roles:roleMap,categories:catMap,channels:chMap},null,2));
const finalRoles=await r.get(Routes.guildRoles(G));for(const [name,color] of spec){const actual=finalRoles.find(x=>x.id===roleMap[name]);assert.equal(actual.color,color);}
const finalChannels=await r.get(Routes.guildChannels(G));for(const id of [...Object.values(catMap),...Object.values(chMap)])assert.ok(finalChannels.find(c=>c.id===id));
console.log('COMPLETE',JSON.stringify({guild:G,categories:Object.keys(catMap).length,channels:Object.keys(chMap).length,roles:Object.keys(roleMap).length,memberColor:'AEBFD2'}));
await db.end();process.exit(0);
