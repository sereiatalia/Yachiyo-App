import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';

export function commandHelp(commands,selected='start') {
  const categories={};
  for(const c of commands) {
    const staff=Boolean(c.default_member_permissions && c.default_member_permissions!=='0');
    const group=/^pza/.test(c.name)?'PZA':/^(roblox|mlbb|hsr|genshin|profile)/.test(c.name)?'Profiles':/^(vc-|temp-vc|my-voice)/.test(c.name)?'Voice':/^(warn|kick|ban|timeout|purge|lock|unlock|unban|untimeout|curse|spam)/.test(c.name)?'Moderation':staff?'Server setup':'Community';
    const label=`${staff?'Staff':'Members'} · ${group}`;
    (categories[label]??=[]).push(c);
  }
  const pages=[{key:'start',label:'Start here',body:'Choose a category to browse every enabled command.\n\nStaff commands require the permissions shown in Discord. PZA roles, reactions, and saved settings are preserved when panels refresh.\n\nUseful starts: `/setup`, `/diagnose`, `/pza classes`, `/help`.'}];
  for(const [label,list] of Object.entries(categories)) for(let offset=0;offset<list.length;offset+=10) {
    pages.push({key:String(pages.length),label:label+(list.length>10?` · ${offset/10+1}`:''),body:list.slice(offset,offset+10).map(c=>`**/${c.name}** — ${c.description}\n${(c.options??[]).filter(o=>[1,2].includes(o.type)).map(o=>'`'+o.name+'`').join(' · ')}`).join('\n\n')});
  }
  const current=pages.find(p=>p.key===selected)??pages[0];
  return {embeds:[new EmbedBuilder().setColor(0xb59cdb).setTitle('YACHIYO COMMAND CENTER').setDescription(current.body)],components:[new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('yachiyo_help_category').setPlaceholder('Choose a category').addOptions(pages.map(p=>({label:p.label,value:p.key,default:p===current}))))]};
}
