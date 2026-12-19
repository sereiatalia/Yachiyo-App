import assert from 'node:assert/strict';
import {REST,Routes} from 'discord.js';
import {db} from '../src/database/db.js';
import {PZA_TITLE,PZA_CLASSES,pzaEmojiName,pzaPanel} from '../src/services/pzaRoles.js';

const rest=new REST({version:'10'}).setToken(process.env.DISCORD_TOKEN);
const {items}=await rest.get(Routes.applicationEmojis(process.env.DISCORD_CLIENT_ID));
const replacements=new Map();
for(const name of PZA_CLASSES){
 const old=items.find(e=>e.name==='pza_'+name.toLowerCase().replaceAll(' ','_'));
 const next=items.find(e=>e.name===pzaEmojiName(name));
 assert.ok(next,`Wait for the new ${name} emoji upload before running this script.`);
 if(old)replacements.set(old.id,{old,next});
}
const panels=(await db.query('SELECT * FROM reaction_role_panels WHERE title=$1',[PZA_TITLE])).rows;
for(const panel of panels){
 const options=(await db.query('SELECT * FROM reaction_role_options WHERE panel_id=$1 ORDER BY position,role_id',[panel.id])).rows;
 // Only replace the old default assets; preserve custom classes and custom emoji choices.
 for(const option of options){const match=replacements.get(option.emoji.match(/:(\d+)>$/)?.[1]);if(match){option.emoji=`<:${match.next.name}:${match.next.id}>`;await db.query('UPDATE reaction_role_options SET emoji=$3 WHERE panel_id=$1 AND role_id=$2',[panel.id,option.role_id,option.emoji]);}}
 if(!panel.message_id)continue;
 const message=await rest.get(Routes.channelMessage(panel.channel_id,panel.message_id)).catch(e=>{if(e.code===10008)return null;throw e;});
 if(!message){console.log('Skipped deleted panel',panel.id);continue;}
 assert.equal(message.author.id,process.env.DISCORD_CLIENT_ID,'Only edit Yachiyo messages');
 const roles=await rest.get(Routes.guildRoles(panel.guild_id));
 const payload=pzaPanel({...panel,options},{roles:{cache:new Map(roles.map(r=>[r.id,r]))}});
 await rest.patch(Routes.channelMessage(panel.channel_id,panel.message_id),{body:{embeds:payload.embeds.map(e=>e.toJSON()),components:[],allowed_mentions:{parse:[]}}});
 // Update mappings before retiring old reactions, so removal events cannot remove member roles.
 for(const reaction of message.reactions??[]){const match=replacements.get(reaction.emoji.id);if(match)await rest.delete(Routes.channelMessageReaction(panel.channel_id,panel.message_id,`${match.old.name}:${match.old.id}`));}
 for(const option of options){const [,name,id]=option.emoji.match(/^<a?:([^:]+):(\d+)>$/);await rest.put(Routes.channelMessageOwnReaction(panel.channel_id,panel.message_id,`${name}:${id}`));}
 const fresh=await rest.get(Routes.channelMessage(panel.channel_id,panel.message_id));
 for(const option of options)assert.ok(fresh.reactions?.some(r=>r.emoji.id===option.emoji.match(/:(\d+)>$/)[1]&&r.me),'Every panel icon must have its new reaction');
 console.log('Verified',options.length,'clean emoji reactions on panel',panel.message_id);
}
await db.end();process.exit(0);
