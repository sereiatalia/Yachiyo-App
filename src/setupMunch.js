import assert from 'node:assert/strict';
import {REST, Routes, PermissionFlagsBits as P} from 'discord.js';
import {createCanvas} from '@napi-rs/canvas';
import {MUNCH_ID as g, MUNCH_ART, munchRoleGroups as groups} from './ui/munch.js';
import {setAuditCategoryChannel} from './services/guildService.js';
import {saveTempVoiceSettings,getTempVoiceSettings} from './services/tempVoiceService.js';
import {setSpamEnabled} from './services/spamService.js';
import {setConfessionChannel} from './services/confessionService.js';
import {setGuildFeature} from './services/guildFeatureService.js';
import * as tickets from './services/ticketService.js';
import {db} from './database/db.js';

const app='1521501985193463888';
const rest=new REST().setToken(process.env.DISCORD_TOKEN);
const pink=0xf2a8c4;
function icon(kind){
  const canvas=createCanvas(128,128), x=canvas.getContext('2d');
  function oval(a,b,w,h,color,angle=0){
    x.beginPath();x.ellipse(a,b,w,h,angle,0,2*Math.PI);
    x.fillStyle=color;x.fill();
  }
  const ink='#945870', blush='#ffaacb';
  if(kind==='bun'){
    for(const d of [-1,1]){
      oval(64+d*23,40,18,39,ink,d*.19);
      oval(64+d*23,40,14,35,'white',d*.19);
      oval(64+d*23,40,8,27,blush,d*.19);
    }
    oval(64,83,61,44,ink);oval(64,83,57,40,'white');
    for(const d of [-1,1]){
      oval(64+d*35,94,12,7,blush);oval(64+d*22,80,5,7,ink);
    }
    oval(64,91,5,4,ink);
  }else{
    for(const d of [-1,1]){
      oval(64+d*31,63,29,39,ink,d*.35);
      oval(64+d*31,63,25,35,blush,d*.35);
      oval(64+d*31,62,19,5,'#fff0f6',d*.3);
    }
    oval(64,64,19,22,ink);oval(64,64,15,18,'#fff0f6');
  }
  return canvas.toDataURL();
}

async function setup(){
  assert.equal((await rest.get(Routes.user())).id,app);
  const channels=await rest.get(Routes.guildChannels(g)), roles=await rest.get(Routes.guildRoles(g));
  function match(items,name){
    const found=items.filter(i=>i.name.toLowerCase().replace(/[^a-z]/g,'')===name);
    assert.equal(found.length,1,name);return found[0];
  }
  const c=Object.fromEntries('rules roles colors info chat welcome tickets announcements confessions createroom reports modlogs botlogs intros'.split(' ').map(k=>[k,match(channels,k)]));
  assert.equal(c.rules.id,'1588090641244622939');
  assert.equal(c.roles.id,'1588090643488710678');
  assert.equal(c.chat.id,'1586355702883155993');
  assert.equal(c.createroom.type,2);
  for(const k of ['reports','modlogs','botlogs'])assert(c[k].permission_overwrites.some(o=>o.id===g && (BigInt(o.deny)&P.ViewChannel)),k);
  const staff=['admin','moderator'].map(k=>match(roles,k).id);
  const member=match(roles,'littlebuns');
  assert.equal(member.id,'1588090630783901859');
  assert.equal(member.permissions,'0');
  const colors=[0xf291b6,0xd77f99,0xe4d5de,0xb88880];
  const menus=Object.entries(groups).map(([key,names])=>({type:1,components:[{type:3,custom_id:'munch:'+key,placeholder:'Choose '+key,min_values:0,max_values:key==='colors'?1:names.length,options:names.map(label=>({label,value:label}))}]}));
  if(!process.argv.includes('--apply'))return console.log('Ready',channels.length,roles.length);
  for(const name of Object.values(groups).flat()){
    const existing=roles.filter(r=>r.name===name);
    if(existing.length){assert.equal(existing.length,1);assert.equal(existing[0].permissions,'0');continue;}
    await rest.post(Routes.guildRoles(g),{body:{name,permissions:'0',color:colors[groups.colors.indexOf(name)]??0}});
  }
  const route=Routes.applicationEmojis(app);
  const {items}=await rest.get(route);
  async function emoji(kind){
    const name='munch_'+kind;
    const e=items.find(i=>i.name===name)??await rest.post(route,{body:{name,image:icon(kind)}});
    return '<:'+name+':'+e.id+'>';
  }
  const bun=await emoji('bun'), bow=await emoji('bow');
  for(const [key,target] of Object.entries({welcome:'welcome',moderation:'modlogs',kick:'modlogs',members:'botlogs',server:'botlogs',confessions:'reports'}))
    await setAuditCategoryChannel(g,key,c[target].id);
  await setGuildFeature(g,'pza',false);
  await setSpamEnabled(g,true);
  await setConfessionChannel(g,c.confessions.id);
  await saveTempVoiceSettings(g,c.createroom.id,c.createroom.parent_id);
  await tickets.saveTicketSettings(g,c.tickets.id,c.tickets.parent_id);
  for(const id of staff)await tickets.addTicketAccessRole(g,id);
  const link=k=>'<#'+c[k].id+'>';
  const button=(custom_id,label)=>[{type:1,components:[{type:2,style:2,custom_id,label}]}];
  async function panel(k,title,description,components=[],art=false){
    const channel=c[k], route=Routes.channelMessages(channel.id);
    const old=(await rest.get(route)).find(m=>m.author.id===app && m.embeds[0]?.title===title);
    const body={embeds:[{title,description,color:pink,...(art?{image:{url:MUNCH_ART}}:{})}],components,allowed_mentions:{parse:[]}};
    const message=old?await rest.patch(Routes.channelMessage(channel.id,old.id),{body}):await rest.post(route,{body});
    assert.equal(message.components.length,components.length);
    await readOnly(channel);
    return message.id;
  }
  async function readOnly(channel){
    const everyone=channel.permission_overwrites.find(o=>o.id===g);
    const mask=P.SendMessages|P.CreatePublicThreads|P.CreatePrivateThreads|P.SendMessagesInThreads;
    await rest.put(Routes.channelPermission(channel.id,g),{body:{type:0,allow:String(BigInt(everyone?.allow??0)&~mask),deny:String(BigInt(everyone?.deny??0)|mask)}});
  }
  await readOnly(c.welcome);
  await readOnly(c.announcements);
  await panel('rules','house rules ♡',bun+' **Keep Munch cozy**\n\n01 · Be kind. Stop teasing when someone asks.\n02 · Ask before sharing screenshots, photos or private chats.\n03 · Keep explicit content, spam and scams out.\n04 · Ask before recording a call. Respect quiet rooms.\n05 · Need help? Open a private ticket in '+link('tickets')+'.\n\nAccept to get the little buns role.',button('munch:agree','I agree ♡'));
  await panel('roles','a little about you ୨୧',bow+' Pick your interests, pings and pronouns. Each menu saves separately. Select everything you want to keep in that group.',menus.slice(0,3));
  await panel('colors','strawberry milk bar ♡',bun+' Pick one name color. Clear the selection to go back to your usual color. A higher role can take priority.',menus.slice(3));
  await panel('info','your Munch guide ୨୧',bow+' Start at '+link('rules')+', pick '+link('roles')+' and choose a shade in '+link('colors')+'.\n\nSay hello in '+link('intros')+' or jump into '+link('chat')+'. Join '+link('createroom')+' for your own temporary voice room. Use the buttons in its chat to manage guests and privacy.',[],true);
  await panel('confessions','bunny mailbox ♡',bun+' Your name stays off the public post. Staff can see your name and message in the private log. Please leave out identifying details.',button('confession_submit_again','Write a confession'));
  const ticket=await panel('tickets','talk to staff ୨୧',bow+' Choose a topic and fill out the form. Your ticket opens in a private channel with staff.',[{type:1,components:[{type:3,custom_id:'ticket_category_select',placeholder:'Choose a topic',options:['Reports','Suggestions','Feedback'].map(label=>({label,value:label.toLowerCase()}))}]}]);
  await tickets.setTicketPanel(g,ticket);
  assert.equal((await tickets.getTicketSettings(g)).panel_message_id,ticket);
  assert.equal((await getTempVoiceSettings(g)).panel_channel_id,c.createroom.id);
  console.log('Munch ready: 6 panels, 2 emojis, ticket and voice settings verified');
}
try{await setup()}catch(e){console.error(e.code,e.message.slice(0,180));process.exitCode=1}finally{await db.end()}
