import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const MUNCH_ID = '1586355701154971710';
export const MUNCH_ART = 'https://i.pinimg.com/736x/60/16/90/60169089b8126a92d82aa354e96a3fb5.jpg';
export const munchRoleGroups = {
  interests: ['Gaming', 'Movie Nights', 'Study Sessions'],
  notifications: ['Server Updates', 'Hangout Pings'],
  pronouns: ['she / her', 'he / him', 'they / them', 'any pronouns'],
  colors: ['Strawberry Milk', 'Rosewater', 'Marshmallow', 'Cocoa Cream'],
};

export function munchWelcome(member) {
  const channels = { rules: '1588090641244622939', roles: '1588090643488710678', chat: '1586355702883155993' };
  return {
    content: `<@${member.id}>`, allowedMentions: { users: [member.id], parse: [] },
    embeds: [new EmbedBuilder().setColor(0xe8a6bf).setTitle('welcome home to Munch ♡')
      .setDescription('A little place for good company, late-night chats, and making memories.\n\nRead our rules, choose your roles, and come say hello. We are happy you are here!')
      .setThumbnail(member.user.displayAvatarURL()).setImage(MUNCH_ART)],
    components: [new ActionRowBuilder().addComponents(...Object.entries(channels).map(([key, id]) =>
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel({rules:'Read rules',roles:'Choose roles',chat:'Say hello'}[key])
        .setURL(`https://discord.com/channels/${MUNCH_ID}/${id}`)))],
  };
}

// Serialize a member's updates so quick repeated selections cannot overwrite each other.
const pending = new Map();
export async function handleMunchInteraction(interaction) {
  if (interaction.guildId !== MUNCH_ID || !interaction.customId?.startsWith('munch:')) return false;
  const key = interaction.guildId + ':' + interaction.user.id;
  await interaction.deferReply({ ephemeral: true });
  const previous = pending.get(key) ?? Promise.resolve();
  const action = previous.catch(() => {}).then(async () => {
    const roles = await interaction.guild.roles.fetch();
    const member = await interaction.guild.members.fetch(interaction.user.id);
    if (interaction.isButton() && interaction.customId === 'munch:agree') {
      const role = roles.find(r => r.id === '1588090630783901859' && r.name === 'little buns');
      if (!role?.editable || role.permissions.bitfield !== 0n) throw new Error('The member role needs to be below Yachiyo.');
      await member.roles.add(role, 'Accepted Munch rules');
      return interaction.editReply('♡ Welcome in! You can now choose your roles and join the conversation.');
    }
    const group = interaction.customId.split(':')[1];
    const names = munchRoleGroups[group];
    if (!interaction.isStringSelectMenu() || !names || interaction.values.some(v => !names.includes(v)) || (group === 'colors' && interaction.values.length > 1)) {
      return interaction.editReply('That selection is unavailable. Please use the current role panel.');
    }
    const managed = roles.filter(r => names.includes(r.name));
    if (!names.every(name => managed.some(r => r.name === name)) || managed.size !== names.length || managed.some(r => !r.editable || r.permissions.bitfield !== 0n)) throw new Error('A self-selection role needs staff attention.');
    const add = managed.filter(r => interaction.values.includes(r.name) && !member.roles.cache.has(r.id));
    const remove = managed.filter(r => !interaction.values.includes(r.name) && member.roles.cache.has(r.id));
    for (const id of remove.keys()) await member.roles.remove(id, 'Updated Munch preferences');
    for (const id of add.keys()) await member.roles.add(id, 'Updated Munch preferences');
    return interaction.editReply('♡ Your choices are saved. You can change them here anytime.');
  }).catch(async error => {
    console.error('[MUNCH_ROLES]', error.message);
    await interaction.editReply('Your selection could not be completed. Please try again or ask staff to check Yachiyo’s role permissions.');
  });
  pending.set(key, action);
  try { await action; } finally { if (pending.get(key) === action) pending.delete(key); }
  return true;
}
