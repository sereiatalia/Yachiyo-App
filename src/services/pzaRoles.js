import {ActionRowBuilder,ButtonBuilder,ButtonStyle,EmbedBuilder,StringSelectMenuBuilder,ModalBuilder,TextInputBuilder,TextInputStyle,PermissionFlagsBits} from 'discord.js';
import {createReactionRolePanel,getReactionRolePanels,getReactionRolePanel,addReactionRoleOption,removeReactionRoleOption,setReactionRolePanelMessage} from './reactionRoleService.js';
import {fileURLToPath} from 'node:url';
import {fetchOwnedPanel} from './panelMessage.js';
export const PZA_TITLE='PIXEL ZOMBIE ARENA · CHOOSE YOUR CLASS';
export const PZA_DESCRIPTION='React below to receive a class role.\nRemove your reaction to remove the role. You can choose more than one class.';
export const PZA_CLASSES=['Survivor','Marksman','Technician','Medic','Demolitionist','Cryo','Plague Doctor','Brawler','Sentinel','Titan','Necromancer','Ninja','Tidecaller','Mechanist','Frostbreaker','Dragon Slayer','Spirit Hunter'];
// Each role uses a representative accent from its actual class icon.
export const PZA_COLORS={Survivor:0x89919e,Marksman:0xe05d70,Technician:0xf2ab4e,Medic:0x65ce5b,Demolitionist:0xff9745,Cryo:0x9eeafa,'Plague Doctor':0x63c7bf,Brawler:0xffda59,Sentinel:0xe6b849,Titan:0x719877,Necromancer:0xb65aff,Ninja:0xb83b62,Tidecaller:0x40c5ce,Mechanist:0xff384f,Frostbreaker:0x86c8fa,'Dragon Slayer':0xe8c9a4,'Spirit Hunter':0x9cdb4e};
const slug=name=>name.toLowerCase().replaceAll(' ','_');
export const pzaEmojiName=name=>'pza_v2_'+slug(name);
const row=(...items)=>new ActionRowBuilder().addComponents(...items);
const button=(id,label,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const locks=new Set();
let emojiJob;
export function ensurePzaEmojis(client){
 return emojiJob??=(async()=>{const emojis=await client.application.emojis.fetch();for(const name of PZA_CLASSES){const key=pzaEmojiName(name);if(!emojis.some(e=>e.name===key)){const e=await client.application.emojis.create({name:key,attachment:fileURLToPath(new URL('../../assets/pza/'+slug(name)+'.png',import.meta.url))});emojis.set(e.id,e);}}return emojis;})().catch(error=>{emojiJob=null;throw error;});
}
const label=(guild,option)=>(guild.roles.cache.get(option.role_id)?.name??'Deleted class').replace(/^PZA · /,'');
function displayEmoji(option,guild){
 const emojis=guild.client?.application?.emojis?.cache;
 const original=emojis?.get(option.emoji.match(/:(\d+)>$/)?.[1]);
 const name=PZA_CLASSES.find(name=>original?.name==='pza_'+slug(name)||original?.name===pzaEmojiName(name));
 // Artwork is separate from option.emoji, which remains the saved reaction identity.
 return (name&&emojis.find(e=>e.name===pzaEmojiName(name))?.toString())||option.emoji;
}
export function pzaPanel(panel,guild){
 const lines=panel.options.map(o=>`${displayEmoji(o,guild)} ${label(guild,o)}`);
 return {embeds:[new EmbedBuilder().setTitle(PZA_TITLE).setColor(0xb59cdb).setDescription(PZA_DESCRIPTION+'\n\n'+lines.join('\n'))],components:[],allowedMentions:{parse:[]}};
}
function manager(panel,guild){return {content:`**PZA role setup** · <#${panel.channel_id}>\nAdd or update a class using its role and emoji. Publish to update the same public panel.`,embeds:pzaPanel(panel,guild).embeds,components:[row(button('pza:edit:'+panel.id,'Add / update class'),button('pza:remove:'+panel.id,'Remove class'),button('pza:publish:'+panel.id,'Publish panel',ButtonStyle.Success))],allowedMentions:{parse:[]}};}
export function safeRole(role){return role&&role.editable&&!role.managed&&role.id!==role.guild.id&&role.permissions.bitfield===0n;}
export async function syncPzaReactions(panel,guild,message){
 if(panel.options.length>20)throw new Error('A reaction panel supports up to 20 classes.');
 if(guild.client)await ensurePzaEmojis(guild.client);
 const payload=pzaPanel(panel,guild);
 // Seed first so a failed reaction does not remove the existing selection button.
 for(const option of panel.options){const id=option.emoji.match(/:(\d+)>$/)?.[1];if(!message.reactions.cache.some(r=>r.emoji.id===id&&r.me))await message.react(option.emoji);}
 if(message.components.length||message.embeds[0]?.description!==payload.embeds[0].data.description)await message.edit(payload);
}
export async function ensurePzaRoles(guild,{createMissing=true}={}){
 const key='roles:'+guild.id;if(locks.has(key))throw new Error('Class roles are already being updated. Please wait.');locks.add(key);
 try{
  const me=await guild.members.fetchMe();if(!me.permissions.has(PermissionFlagsBits.ManageRoles))throw new Error('Yachiyo needs Manage Roles, with her role above the class roles.');
  await guild.roles.fetch();const roles=new Map();let created=0,updated=0;
  for(const name of PZA_CLASSES){const role=guild.roles.cache.find(r=>r.name==='PZA · '+name);if(role&&!safeRole(role))throw new Error(`Cannot update PZA · ${name}. It must have no permissions and sit below Yachiyo's role.`);if(role)roles.set(name,role);}
  for(const name of PZA_CLASSES){let role=roles.get(name);if(!role){if(!createMissing)continue;role=await guild.roles.create({name:'PZA · '+name,color:PZA_COLORS[name],permissions:[],reason:'PZA class roles'});roles.set(name,role);created++;}else if(role.color!==PZA_COLORS[name]){await role.setColor(PZA_COLORS[name],'Match Pixel Zombie Arena class icon');updated++;}}
  return {roles,created,updated};
 }finally{locks.delete(key);}
}
async function publish(panel,guild,client){
 const channel=await guild.channels.fetch(panel.channel_id);if(!channel?.isTextBased()||!channel.messages)throw new Error('Choose an available text channel.');
 const old=await fetchOwnedPanel(channel,panel.message_id);
 if(old){if(old.author.id!==client.user.id)throw new Error('This message does not belong to Yachiyo.');await syncPzaReactions(panel,guild,old);}
 else{const sent=await channel.send(pzaPanel(panel,guild));await setReactionRolePanelMessage(panel.id,sent.id);await syncPzaReactions(panel,guild,sent);}
}
export async function handlePza(interaction){
 const i=interaction,command=i.isChatInputCommand()&&['pzarolesetup','pzarolescreate','pzaupdateroles'].includes(i.commandName);if(!command&&!i.customId?.startsWith('pza:'))return false;
 const [_,action,id]=i.customId?.split(':')??[];
 try{
 if(!i.guild)throw new Error('Use this in a server.');
 const memberAction=['choose','save'].includes(action);
 if(!memberAction&&!i.memberPermissions?.has(PermissionFlagsBits.Administrator))throw new Error('Only server administrators can edit this panel.');
 if(command&&i.commandName==='pzaupdateroles'){
  await i.deferReply({ephemeral:true});const result=await ensurePzaRoles(i.guild,{createMissing:false});
  await i.editReply({content:`**PZA role colors updated**\nColors updated: **${result.updated}** · Already matching: **${result.roles.size-result.updated}** · Missing: **${PZA_CLASSES.length-result.roles.size}**\n\nEach class uses a color from its own game icon. Use \`/pzarolescreate\` to create missing class roles.`,allowedMentions:{parse:[]}});return true;
 }
 if(command&&i.commandName==='pzarolescreate'){
  await i.deferReply({ephemeral:true});const result=await ensurePzaRoles(i.guild);
  await i.editReply({content:`All **17 PZA class roles** are ready.\nCreated: **${result.created}** · Colors updated: **${result.updated}**\n\nEach class uses a color from its own game icon.\n\nUse \`/pzarolesetup\` to manage the class panel.`,allowedMentions:{parse:[]}});return true;
 }
 if(command){
 await i.deferReply({ephemeral:true});const channel=i.options.getChannel('channel');
 if(!channel){const panels=(await getReactionRolePanels(i.guildId)).filter(p=>p.title===PZA_TITLE);if(!panels.length)return await i.editReply('Run `/pzarolesetup channel:#your-channel` to create your class panel.'),true;
 return await i.editReply({content:'Choose a class panel to edit.',components:[row(new StringSelectMenuBuilder().setCustomId('pza:manage').setPlaceholder('Choose a panel').addOptions(panels.slice(0,25).map(p=>({label:'PZA · '+(i.guild.channels.cache.get(p.channel_id)?.name??p.channel_id),value:String(p.id)}))))]}),true;}
 const key='setup:'+i.guildId;if(locks.has(key))throw new Error('Class setup is already running. Please wait.');locks.add(key);
 try{if(!channel.isTextBased()||!channel.messages)throw new Error('Choose a text channel.');const me=await i.guild.members.fetchMe();if(!me.permissions.has(PermissionFlagsBits.ManageRoles))throw new Error('Yachiyo needs Manage Roles.');if(!channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.EmbedLinks,PermissionFlagsBits.ReadMessageHistory]))throw new Error('Yachiyo needs View Channel, Send Messages, Embed Links and Read Message History in that channel.');
 const {roles}=await ensurePzaRoles(i.guild);
 const existing=(await getReactionRolePanels(i.guildId)).find(p=>p.title===PZA_TITLE&&p.channel_id===channel.id);if(existing)return await i.editReply(manager(await getReactionRolePanel(existing.id,i.guildId),i.guild)),true;
 const emojis=await ensurePzaEmojis(i.client);const panel=await createReactionRolePanel(i.guildId,channel.id,PZA_TITLE,PZA_DESCRIPTION,0xb59cdb);
 for(const name of PZA_CLASSES){const role=roles.get(name),emoji=emojis.find(e=>e.name===pzaEmojiName(name));await addReactionRoleOption(panel.id,role.id,emoji.toString());}
 return await i.editReply(manager(await getReactionRolePanel(panel.id,i.guildId),i.guild)),true;
 }finally{locks.delete(key);}}
 const panel=await getReactionRolePanel(action==='manage'?i.values[0]:id,i.guildId);if(!panel||panel.title!==PZA_TITLE)throw new Error('This class panel no longer exists.');
 await i.guild.roles.fetch();
 if(action==='manage'){await i.update(manager(panel,i.guild));return true;}
 if(action==='edit'){
 const modal=new ModalBuilder().setCustomId('pza:edit_save:'+id).setTitle('Add or update class');
 for(const [key,title,max] of [['role','Class role mention or ID',30],['emoji','Custom emoji, e.g. <:pza_class:ID>',100]])modal.addComponents(row(new TextInputBuilder().setCustomId(key).setLabel(title).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(max)));
 await i.showModal(modal);return true;}
 await i.deferReply({ephemeral:true});
 if(action==='edit_save'){
 const roleId=i.fields.getTextInputValue('role').match(/\d{15,25}/)?.[0],role=i.guild.roles.cache.get(roleId),emoji=i.fields.getTextInputValue('emoji').trim();
 if(!safeRole(role))throw new Error('Choose a class role with no permissions, below Yachiyo’s role.');if(!/^<a?:\w{2,32}:\d{15,25}>$/.test(emoji))throw new Error('Enter a full custom emoji such as <:pza_medic:123456789012345678>.');
 if(panel.options.some(o=>o.role_id!==roleId&&o.emoji.match(/:(\d+)>$/)?.[1]===emoji.match(/:(\d+)>$/)?.[1]))throw new Error('Each class needs a different reaction emoji.');
 // shortcut: one message supports 20 reactions; split panels before adding a 21st class.
 if(panel.options.length>=20&&!panel.options.some(o=>o.role_id===roleId))throw new Error('This reaction panel supports up to 20 classes.');
 await addReactionRoleOption(panel.id,roleId,emoji);await i.editReply(manager(await getReactionRolePanel(id,i.guildId),i.guild));return true;}
 if(action==='remove'){if(!panel.options.length)throw new Error('There are no classes to remove.');await i.editReply({content:'Choose the class to remove from the panel. Existing member roles are retained.',components:[row(new StringSelectMenuBuilder().setCustomId('pza:remove_save:'+id).addOptions(panel.options.map(o=>({label:label(i.guild,o).slice(0,100),value:o.role_id}))))]});return true;}
 if(action==='remove_save'){if(!panel.options.some(o=>o.role_id===i.values[0]))throw new Error('That class is no longer in this panel.');await removeReactionRoleOption(id,i.values[0]);await i.editReply(manager(await getReactionRolePanel(id,i.guildId),i.guild));return true;}
 if(action==='publish'){if(!panel.options.length)throw new Error('Add at least one class.');await publish(panel,i.guild,i.client);await i.editReply({content:'Class panel updated in <#'+panel.channel_id+'>.',...manager(panel,i.guild)});return true;}
 if(action==='choose'){
 if(i.message.id!==panel.message_id)throw new Error('Please use the current class panel.');const member=await i.guild.members.fetch(i.user.id);const options=panel.options.filter(o=>i.guild.roles.cache.has(o.role_id));if(!options.length)throw new Error('No class roles are available. Ask an admin to update the panel.');
 await i.editReply({content:'Select your classes. Deselect a class to remove it, or clear all selections.',components:[row(new StringSelectMenuBuilder().setCustomId('pza:save:'+id).setPlaceholder('Choose your classes').setMinValues(0).setMaxValues(options.length).addOptions(options.map(o=>({label:label(i.guild,o).slice(0,100),value:o.role_id,emoji:o.emoji,default:member.roles.cache.has(o.role_id)}))))]});return true;}
 if(action==='save'){
 const key=i.guildId+':'+i.user.id;if(locks.has(key))throw new Error('Your previous role update is still running. Please wait.');locks.add(key);
 try{if(i.values.some(v=>!panel.options.some(o=>o.role_id===v)))throw new Error('This class list changed. Open the panel again.');const member=await i.guild.members.fetch(i.user.id);const changes=panel.options.filter(o=>member.roles.cache.has(o.role_id)!==i.values.includes(o.role_id));
 if(changes.some(o=>!safeRole(i.guild.roles.cache.get(o.role_id))))throw new Error('A class role cannot be managed safely. Ask an admin to check its permissions and position.');
 for(const o of changes)await member.roles[i.values.includes(o.role_id)?'add':'remove'](o.role_id,'PZA class selection');
 await i.editReply({content:i.values.length?'Your classes are updated: '+panel.options.filter(o=>i.values.includes(o.role_id)).map(o=>label(i.guild,o)).join(', ')+'.':'Your class selections have been cleared.',components:[]});return true;}finally{locks.delete(key);}}
 return true;
 }catch(error){console.error('[PZA_ROLES]',error);const payload={content:error.message||'Unable to update class roles. Please try again.',ephemeral:true};if(i.deferred||i.replied)await i.editReply({...payload,components:[],embeds:[]}).catch(()=>null);else await i.reply(payload).catch(()=>null);return true;}
}
