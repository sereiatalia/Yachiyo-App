import {Routes as R} from 'discord.js';
import {MUNCH_ID as g,names,groups,allShades as shades,colorGroup,levels,card,button,row,safe,ticketMenu} from './ui/munch.js';
import {art} from './ui/munchArt.js';
import {setLogChannel,setAuditCategoryChannel} from './services/guildService.js';
import {load,save,bottomPanel,movingKeys} from './services/munch.js';
import {setTicketPanel} from './services/ticketService.js';
import {db} from './database/db.js';
import {layout,c,r,app} from './munchLayout.js';
const link=k=>'<#'+c[k].id+'>';
const oldTitles={rules:'house rules ♡',roles:'a little about you ୨୧',colors:'strawberry milk bar ♡',info:'your Munch guide ୨୧',tickets:'talk to staff ୨୧',confessions:'bunny mailbox ♡'};
async function upsert(k,key,embeds,components=[],files=[]){
 const route=R.channelMessages(c[k].id),id=await load(key.startsWith('moving:')?'bottom:'+k:'post:'+key);
 let prior=id?await r.get(R.channelMessage(c[k].id,id)).catch(e=>{if(e.code!==10008)throw e}):null;
 if(!prior&&oldTitles[key])prior=(await r.get(route,{query:new URLSearchParams({limit:100})})).find(m=>m.author.id===app&&m.embeds.some(e=>e.title===oldTitles[key]));
 if(prior&&prior.author.id!==app)throw Error('Unexpected author');
 const request={body:{embeds,components,allowed_mentions:safe,attachments:files.map((f,id)=>({id,filename:f.name}))},files};
 const msg=prior?await r.patch(R.channelMessage(c[k].id,prior.id),request):await r.post(route,request);
 await save('post:'+key,msg.id);return msg;
}
function illustrated(k,key,title,body,controls=[]){
 const h=card(title,body);
 h.image={url:'attachment://lace.png'};
 return upsert(k,key,[{color:0xffafcc,image:{url:'attachment://banner.png'}},h],controls,[{name:'banner.png',data:art(title)},{name:'lace.png',data:art('','lace')}]);
}
async function entrance(){
 await illustrated('verify','verify','entrance','꒰ᐢ. .ᐢ꒱　welcome to Munch ♡\n\n୨୧　Find the word in '+link('rules')+'.\nᝰ　Solve a tiny sum. Enter your inviter’s exact username or unique display name here in Munch. Missing or unmatched names cannot enter.\n𐙚　Yachiyo checks account age, Discord flags and unusual joins. Staff review uncertain requests.\n\nNever share passwords, codes or personal details.\nNeed help? '+link('tickets'),[row(button('୨୧　enter','munch:verify'),{type:2,style:5,label:'Need help?',url:'https://discord.com/channels/'+g+'/'+c.tickets.id})]);
}
async function panels(){
 const rules=['Be kind. If someone asks you to stop teasing, stop.','No harassment, threats, discrimination or bullying.','Keep explicit material and gore out of Munch.','No spam, mass pings, scams or unsolicited ads.','Ask before sharing screenshots, private chats, photos or recordings.','Take disagreements somewhere private or ask staff for help.','Respect room owners and quiet calls. Never record without consent.','Anonymous letters follow the same rules. Do not expose or target anyone.','No impersonation or evading moderation. The entrance word is **mochi**.','Follow Discord’s [terms](https://discord.com/terms) and [guidelines](https://discord.com/guidelines).'];
 await illustrated('rules','rules','rules',rules.map((s,i)=>'__'+String(i+1).padStart(3,'0')+'.__ ﹒ '+s).join('\n\n')+'\n\n**A little reminder**　Staff may warn, time out, kick or ban depending on severity. Need help? '+link('tickets')+'\n\nReady? Visit '+link('verify')+'.');
 await entrance();
 const ticket=await illustrated('tickets','tickets','tickets','꒰ᐢ. .ᐢ꒱　how can we help?\n\n୨୧　entrance assistance\nᝰ　member reports or DM spam\n♡　appeals, feedback or other concerns\n\nYour ticket is visible to you and authorized staff. Never send passwords or login codes.',[ticketMenu]);
 await setTicketPanel(g,ticket.id);
 await illustrated('info','info','guide','ᙏ̤̫　make yourself at home ♡\n\n𐙚　pick '+link('roles')+' and '+link('colors')+'\nᝰ　say hello in '+link('intros')+' or '+link('chat')+'\n୨୧　find friends in '+link('lookingtoplay')+'\n♪　join '+link('createroom')+' for a temporary room\n♡　visit '+link('help')+' for support',[row(button('Member count','munch:count'),button('My profile','server_info_profile'),button('Invite','munch:invite'))]);
 if(!await load('bottom:intros'))await illustrated('intros','intros','intro','♡　introduce yourself when you feel ready.\n\nUse a nickname and share only what you want everyone here to see.',bottomPanel('intros').components);
 if(!await load('bottom:confessions'))await illustrated('confessions','confessions','mailbox','ᝰ　leave a little letter here ♡\n\nYour name stays off the public post. Only the server owner can look up your name by letter number. Keep private details out. Report concerns through '+link('tickets')+'.',[row(button('Write a letter','confession_submit_again'))]);
 if(!await load('bottom:boost'))await illustrated('boost','boost','boost','♡　thank you for supporting our little home.\n\nBoosters get a thank you here. Choose your favorite shade in '+link('colors')+'.');
 await illustrated('help','help','help','୨୧　Want a private call? Join '+link('createroom')+', then use Privacy and Guests.\n\nᝰ　Change roles by adding or removing reactions.\n\n♡　If you need a moderator, use '+link('tickets')+'.');
 await illustrated('ranks','ranks','ranks','𐙚　choose a board below ♡\nWeekly results start Monday UTC. Voice time is sampled each minute.',[row(...['chat','voice','weekchat','weekvoice'].map((v,i)=>button(['Chat','Voice','Weekly chat','Weekly voice'][i],'munch:rank:'+v)))]);
 await illustrated('qotd','qotd','qotd','♡　a tiny question every evening at 6 PM Philippine time.\n\nWhat little thing made you smile today?');
 await illustrated('staffchat','staffchat','staff','Review requests in '+link('alerts')+'. Confirm unfamiliar invitations privately. A flag is a reason to check, never proof. Use Hold if unsure.\n\nKeep reports private. Warnings and timeouts should be proportionate. Never ask for passwords or login codes.');
 console.log('Entrance and guide live');
}
async function choices(roles){
 const roleIds={};
 const palette=[0xe373a0,0xa086e5,0x6d9fe5,0xf18c86,0xbf79c9,0xd69362,0x8091d4,0xd76e85];
 const accents=new Map();
 Object.entries(groups).forEach(([key,list],j)=>{
   if(!colorGroup(key))list.forEach((name,i)=>accents.set(name,palette[(i+j*3)%palette.length]));
 });
 for(const name of [...Object.values(groups).flat(),...Object.values(levels),'୨୧ ﹒ host']){
   const existing=roles.filter(x=>x.name===name);
   if(existing.length>1||existing[0]&&existing[0].permissions!=='0')throw Error('Check role '+name);
   const color=shades[name]?parseInt(shades[name],16):(accents.get(name)??0);
   const role=existing[0]||await r.post(R.guildRoles(g),{body:{name,permissions:'0',color}});
   if(color&&role.color!==color)await r.patch(R.guildRole(g,role.id),{body:{color}});
   roleIds[name]=role.id;
 }
 // Put colors above the base member shade, never above staff.
 const refreshed=await r.get(R.guildRoles(g));
 const base=refreshed.find(x=>x.id==='1588090630783901859');
 const ordered=refreshed.filter(x=>!Object.keys(shades).some(k=>roleIds[k]===x.id)).sort((a,b)=>a.position-b.position||Number(BigInt(b.id)-BigInt(a.id)));
 const start=ordered.indexOf(base)+1;
 if(refreshed.find(x=>x.tags?.bot_id===app).position>=start+Object.keys(shades).length){
   await r.patch(R.guildRoles(g),{body:Object.keys(shades).map((k,i)=>({id:roleIds[k],position:start+i}))});
 }else console.log('Color ordering needs higher bot position');
 console.log('Roles ready');
 const route=R.applicationEmojis(app),{items}=await r.get(route);
 const emojis={};
 async function emoji(name,data){
   const e=items.find(x=>x.name===name)||await r.post(route,{body:{name,image:'data:image/png;base64,'+data.toString('base64')}});
   emojis[name]=e;
 }
 for(let n=1;n<=8;n++)await emoji('munch_n'+n,art(String(n),'number',['#ffc8dd','#ffe4ed','#e6c8ee','#ffafcc'][n%4]));
 for(const [i,color] of Object.values(shades).entries())await emoji('munch_h'+i,art('','heart','#'+color));
 const bun=items.find(e=>e.name==='munch_bun');
 const bow=items.find(e=>e.name==='munch_bow');
 for(const [group,list] of Object.entries(groups)){
   const k=colorGroup(group)?'colors':'roles',key=group==='pings'?'roles':group;
   const es=list.map((v,i)=>emojis[colorGroup(group)?'munch_h'+Object.keys(shades).indexOf(v):'munch_n'+(i+1)]);
   const options=Object.fromEntries(es.map((e,i)=>[e.id,list[i]]));
   const text=list.map((v,i)=>'<:'+es[i].name+':'+es[i].id+'>　﹒　<@&'+roleIds[v]+'>').join('\n');
   const titles={watch:'watch party',social:'together pings',colors:'original shades',mix:'little neutrals'};
   const h=card(titles[group]||group,text+'\n\n'+(colorGroup(group)?'Pick one shade across all palettes.':'React to add or remove a role.')+'　♡');
   h.image={url:'attachment://lace.png'};
   const icon=['hours','pings','colors'].includes(group)?bun:bow;
   if(icon)h.thumbnail={url:'https://cdn.discordapp.com/emojis/'+icon.id+'.png'};
   const embeds=[h],files=[{name:'lace.png',data:art('','lace')}];
   if(key===k){
     embeds.unshift({color:0xffafcc,image:{url:'attachment://banner.png'}});
     files.push({name:'banner.png',data:art(k)});
   }
   const original=await load('post:'+key);
   const previous=original&&await r.get(R.channelMessage(c[k].id,original));
   const msg=await upsert(k,key,embeds,group==='colors'?[row(button('Reset color','munch:reset'))]:[],files);
   const fallback=['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟','🤍','🩷','💗','💞'];
   const prior=await load('panel:'+msg.id);
   if(prior?.group&&prior.group!==group)throw Error('Unexpected role panel');
   Object.assign(options,prior?.options||{});
   const panel={group,roles:roleIds,options};
   await save('panel:'+msg.id,panel);
   for(const [i,e] of es.entries()){
     if(msg.reactions?.some(a=>a.me&&a.emoji.id===e.id))continue;
     try{await r.put(R.channelMessageOwnReaction(c[k].id,msg.id,e.name+':'+e.id))}
     catch(err){
       if(![10014,50035,50013].includes(err.code))throw err;
       options[fallback[i]]=list[i];await save('panel:'+msg.id,panel);
       await r.put(R.channelMessageOwnReaction(c[k].id,msg.id,fallback[i]));
     }
   }
   const actual=await r.get(R.channelMessage(c[k].id,msg.id));
   if(previous&&(actual.id!==previous.id||previous.reactions?.some(a=>!actual.reactions?.some(b=>(a.emoji.id||a.emoji.name)===(b.emoji.id||b.emoji.name)&&b.count>=a.count))))throw Error('Check reaction counts for '+group);
   console.log(group,actual.reactions?.length,previous?'preserved':'added');
 }
}
async function updateMunch(){
 const channels=await r.get(R.guildChannels(g));
 for(const key of ['roles','colors','intros','boost','confessions','anonlogs','staff','tickets','verify','rules','reports',...await load('logs:ready')?[]:['alerts','joinlogs','modlogs','botlogs']]){
   const found=channels.filter(x=>x.name===names[key]&&x.type===(key==='staff'?4:0));
   if(found.length!==1)throw Error('Check '+key);
   c[key]=found[0];
 }
 const privateRoom=x=>x.permission_overwrites.some(o=>o.id===g&&(BigInt(o.deny)&1024n))&&!x.permission_overwrites.some(o=>o.id==='1588090630783901859'&&(BigInt(o.allow)&1024n));
 if(!await load('logs:ready')){
 for(const key of ['anonlogs','alerts','joinlogs','modlogs','botlogs','reports','staff'])if(!privateRoom(c[key]))throw Error('Unsafe '+key);
 for(const [k,name] of [['messages','chat・logs'],['server','server・logs']]){
   const found=channels.find(x=>x.name===name);
   if(found&&(!privateRoom(found)||found.parent_id!==c.staff.id))throw Error('Check '+k);
   c[k]=found||await r.post(R.guildChannels(g),{body:{name,type:0,parent_id:c.staff.id,permission_overwrites:c.modlogs.permission_overwrites}});
 }
 for(const [category,k] of Object.entries({'message-deleted':'messages','message-edited':'messages',messages:'messages',members:'joinlogs','member-leave':'joinlogs',moderation:'modlogs',kick:'modlogs',curse:'modlogs',server:'server'}))await setAuditCategoryChannel(g,category,c[k].id);
 await setLogChannel(g,c.botlogs.id);
 }
 if(!privateRoom(c.anonlogs)||!privateRoom(c.reports)||!privateRoom(c.staff))throw Error('Check private channels');
 const route=R.channelMessages(c.anonlogs.id);
 let before,redacted=0;
 do{
   const page=await r.get(route,{query:new URLSearchParams({limit:100,...before?{before}:{}})});
   for(const m of page){
     if(m.author.id!==app||!m.embeds.some(h=>['💌 Confession submitted','💬 Anonymous confession reply'].includes(h.title)))continue;
     const embeds=m.embeds.map(h=>({...h,fields:h.fields?.filter(f=>f.name!=='Sender')}));
     if(embeds.some((h,i)=>h.fields?.length!==m.embeds[i].fields?.length)){
       await r.patch(R.channelMessage(c.anonlogs.id,m.id),{body:{embeds,allowed_mentions:safe}});redacted++;
     }
   }
   before=page.length===100?page.at(-1).id:null;
 }while(before);
 console.log('Private log routes ready, sender fields hidden',redacted);
 await illustrated('anonlogs','anonlogs','letter desk','♡　Only the server owner can look up a sender. Enter the number on a letter to see a private result. Replies stay anonymous.',[row(button('Find by number','munch:lookup'))]);
 await entrance();
 for(const k of movingKeys){
   const header=await load('post:'+k);
   const m=await r.get(R.channelMessage(c[k].id,header));
   if(m.author.id!==app)throw Error('Unexpected header');
   if(m.embeds.length>1){
     const banner=m.attachments.find(x=>x.filename==='banner.png');
     if(!banner)throw Error('Missing banner '+k);
     await r.patch(R.channelMessage(c[k].id,header),{body:{embeds:[{color:0xffafcc,image:{url:'attachment://banner.png'}}],attachments:[{id:banner.id}],components:[],allowed_mentions:safe}});
   }
   const panel=bottomPanel(k);
   await upsert(k,'moving:'+k,panel.embeds,panel.components,[{name:'lace.png',data:art('','lace')}]);
   await save('bottom:'+k,await load('post:moving:'+k));
   console.log('Sticky panel',k);
 }
 await choices(await r.get(R.guildRoles(g)));
}
try{
 if(process.argv.includes('--update-munch'))await updateMunch();
 else if(process.argv.includes('--choices')){
   const channels=await r.get(R.guildChannels(g));
   for(const k of ['roles','colors']){
     c[k]=channels.find(x=>x.type===0&&x.name===names[k]);
     if(!c[k])throw Error('Missing '+k);
   }
   await choices(await r.get(R.guildRoles(g)));
 }else{
 const roles=await layout(process.argv.includes('--apply'));
 if(roles){await panels();await choices(roles);console.log('Munch complete')}
 }
}catch(e){console.error(e.code,e.message.slice(0,250),e.stack?.split('\n').filter(l=>l.includes('/src/')).slice(0,2));process.exitCode=1}
finally{await db.end()}
