import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { MUNCH_ID, munchWelcome } from './munch.js';
import { fileURLToPath } from 'node:url';

export function memberWelcome(member) {
  if (member.guild.id === MUNCH_ID) return munchWelcome(member);
  const allowedMentions = { users: [member.id], parse: [] };
  if (member.guild.id !== '1584863284476256321') {
    return { content: `🌷 Welcome <@${member.id}>! We’re happy to have you here. ♡`, allowedMentions };
  }
  const link = (label, id) => new ButtonBuilder().setStyle(ButtonStyle.Link)
    .setLabel(label).setURL(`https://discord.com/channels/${member.guild.id}/${id}`);
  return {
    content: `<@${member.id}>`,
    allowedMentions,
    embeds: [new EmbedBuilder().setColor(0xb77b55).setTitle('WELCOME TO PZA PH')
      .setDescription(`The Philippine community for Pixel Zombie Arena. Find your squad, share class builds, and survive together. New players and veterans welcome.

**Your first steps**
1. Read the community rules.
2. Choose the classes you play and your notification preferences.
3. Introduce yourself in the hangout or find teammates in invites.

New players and veterans are welcome here.`)
      .setImage('attachment://welcome.png')],
    components: [new ActionRowBuilder().addComponents(
      link('Read rules', '1584873641244491858'),
      link('Choose roles', '1584873644335833179'),
      link('Find a squad', '1584873648672743470')
    )],
    files: [new AttachmentBuilder(fileURLToPath(new URL('../../assets/pza-ph/welcome.png', import.meta.url)), { name: 'welcome.png' })]
  };
}
