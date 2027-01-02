import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
export const botProfileCommand=new SlashCommandBuilder().setName('bot-profile').setDescription('Customize Yachiyo in this server.').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
 .addSubcommand(s=>s.setName('edit').setDescription('Change this server nickname or avatar.').addStringOption(o=>o.setName('name').setDescription('Server nickname').setMaxLength(32)).addAttachmentOption(o=>o.setName('picture').setDescription('PNG, JPEG, GIF or WebP image, up to 2 MB')))
 .addSubcommand(s=>s.setName('reset').setDescription('Reset this server profile to Yachiyo defaults.'));
export async function handleBotProfile(i){
 if(i.commandName!=='bot-profile')return false;
 if(!i.inGuild()||!i.memberPermissions?.has(PermissionFlagsBits.Administrator)){await i.reply({content:'Only server administrators can customize this profile.',ephemeral:true});return true;}
 await i.deferReply({ephemeral:true});
 try{
   let body;
   if(i.options.getSubcommand()==='reset')body={nick:null,avatar:null};
   else{
     body={};
     const name=i.options.getString('name'),picture=i.options.getAttachment('picture');
     if(name!==null){if(!name.trim())throw Error('Enter a nickname.');body.nick=name.trim();}
     if(picture){
       const url=new URL(picture.url);
       if(url.protocol!=='https:'||!['cdn.discordapp.com','media.discordapp.net'].includes(url.hostname))throw Error('Upload the picture directly to Discord.');
       if(picture.size>2*1024*1024||!/^image\/(png|jpeg|gif|webp)$/.test(picture.contentType||''))throw Error('Use a PNG, JPEG, GIF or WebP image under 2 MB.');
       const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
       if(!response.ok)throw Error('Could not download the uploaded picture.');
       const parts=[];let size=0;
       for await(const part of response.body){size+=part.length;if(size>2*1024*1024)throw Error('Picture exceeds 2 MB.');parts.push(part);}
       body.avatar='data:'+picture.contentType+';base64,'+Buffer.concat(parts).toString('base64');
     }
     if(!Object.keys(body).length)throw Error('Choose a name, picture, or both.');
   }
   await i.client.rest.patch('/guilds/'+i.guildId+'/members/@me',{body,reason:'Server profile customized by '+i.user.id});
   await i.editReply({content:'♡ Yachiyo’s profile was updated for this server.'});
 }catch(error){await i.editReply({content:'Could not update the server profile. '+(error.code?'Discord error '+error.code+'. Check permissions or try again later.':error.message)});}
 return true;
}
