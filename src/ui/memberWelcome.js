import { AttachmentBuilder, EmbedBuilder } from 'discord.js';
import { fileURLToPath } from 'node:url';

export function memberWelcome(member) {
  const allowedMentions = { users: [member.id], parse: [] };
  if (member.guild.id !== '1584863284476256321') {
    return { content: `🌷 Welcome <@${member.id}>! We’re happy to have you here. ♡`, allowedMentions };
  }
  return {
    content: `Welcome to the Safehouse, <@${member.id}>!`,
    allowedMentions,
    embeds: [new EmbedBuilder().setColor(0xb77b55).setTitle('WELCOME TO PZA PH')
      .setDescription(`Welcome <@${member.id}>! Your squad is waiting.\n\nRead the rules in <#1584873641244491858>, choose your classes in <#1584873644335833179>, and find teammates in <#1584873648672743470>.\n\nNew players and veterans are welcome here.`)
      .setThumbnail(member.user.displayAvatarURL()).setImage('attachment://welcome.png')],
    files: [new AttachmentBuilder(fileURLToPath(new URL('../../assets/pza-ph/welcome.png', import.meta.url)), { name: 'welcome.png' })]
  };
}
