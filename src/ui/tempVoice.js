import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

const button = (id, label, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId('temp_vc_' + id).setLabel(label).setStyle(style);
export function tempVoiceControls() {
  return new ActionRowBuilder().addComponents(
    button('rename', 'Edit name', ButtonStyle.Primary), button('status', 'Edit status'),
    button('privacy', 'Room privacy'), button('guests', 'Guest access'), button('info', 'INFO')
  );
}
export function tempVoicePrivacyControls() {
  return [
    new ActionRowBuilder().addComponents(button('limit', 'SET UL', ButtonStyle.Primary), button('unlimit', 'REMOVE UL', ButtonStyle.Primary)),
    new ActionRowBuilder().addComponents(button('lock', 'LOCK ROOM', ButtonStyle.Danger), button('unlock', 'UNLOCK ROOM', ButtonStyle.Danger)),
    new ActionRowBuilder().addComponents(button('hide', 'HIDE ROOM'), button('show', 'SHOW ROOM'))
  ];
}
export const privacyDescription = [
  '**SET UL** — Set User Limit: choose how many people can join (1–99).',
  '**REMOVE UL** — Remove User Limit: allow unlimited members.',
  '**LOCK ROOM** — Stop new joins except for allowed guests. People already inside stay connected.',
  '**UNLOCK ROOM** — Restore normal joining permissions.',
  '**HIDE ROOM** — Hide the room from other members. Allowed guests can still see it.',
  '**SHOW ROOM** — Restore normal room visibility.',
  '', 'Limits do not kick anyone. Administrators and members with Move Members may bypass the limit.'
].join('\n');
export function tempVoiceInfo() {
  return new EmbedBuilder().setColor(0xf3a6c7).setTitle('Your voice room · INFO').setDescription([
    '**Edit name** — Rename your room. Your chosen name is saved for next time.',
    '**Edit status** — Change the short status shown on your voice channel.',
    '**Room privacy** — Set a user limit, lock joining, or hide your room.',
    '**Guest access** — Give a member View Channel and Connect permission, even when your room is hidden or locked. Remove their guest access when you no longer want that exception. User limits still apply.',
    '', '**Only the room owner can change settings.**',
    'The room and its chat are deleted **10 seconds after everyone leaves**. A new room starts with a new chat.',
    'Use the buttons in your room chat, or `/my-voice` to reopen the controls.'
  ].join('\n\n'));
}
export function tempVoicePanel(channelId,channel,owner) {
  if(channel?.guild?.id==='1586355701154971710'){
    const member=channel.permissionOverwrites.cache.get('1588090630783901859');
    const locked=channel.permissionOverwrites.cache.get(channel.guild.id)?.deny.has('Connect')&&member?.deny.has('Connect');
    return {embeds:[new EmbedBuilder().setColor(0xffafcc).setTitle('୨୧　your little room').setDescription(
      '𐙚　owner　﹒　<@'+owner+'>\nᙏ̤̫　members　﹒　'+channel.members.size+' / '+(channel.userLimit||'∞')+'\nᝰ　privacy　﹒　'+(locked?'locked':'open')+'\n♡　visibility　﹒　'+(member?.deny.has('ViewChannel')?'hidden':'visible')+'\n\nOnly the owner can edit this room. It closes 10 seconds after everyone leaves. Tap INFO for help.'
    )],components:[tempVoiceControls()]};
  }
  return {
    embeds: [new EmbedBuilder().setColor(0xf3a6c7).setTitle('Your voice room').setDescription(
      `<#${channelId}>\n\nChoose a button below to manage your room.\nOnly the room owner can change settings.\n\nClick **INFO** for help. This room is deleted **10 seconds after everyone leaves**.`
    )],
    components: [tempVoiceControls()]
  };
}

// Keep legacy titles and stable button IDs recognizable across future design changes.
async function findVoiceWelcome(channel) {
  if (!channel.messages?.fetch) return;
  let before;
  for (;;) {
    const messages = await channel.messages.fetch({limit:100, ...(before ? {before} : {}), cache:false});
    const welcome = messages.find(message => message.author.id === channel.client.user.id &&
      (message.embeds.some(embed => ['୨୧ Your temporary VC is ready', 'Your voice room'].includes(embed.title)) ||
       message.components?.some(row => row.components?.some(button => button.customId === 'temp_vc_rename'))));
    if (welcome) return welcome;
    if (messages.size < 100) return;
    const oldest = messages.last().id;
    if (!oldest || oldest === before) throw new Error('Voice panel history did not advance');
    before = oldest;
  }
}

export async function refreshTempVoiceWelcome(channel) {
  const welcome = await findVoiceWelcome(channel);
  if (welcome) return welcome.edit({...tempVoicePanel(channel.id,channel,welcome.mentions?.users?.first()?.id || welcome.content?.match(/\d{17,20}/)?.[0]), allowedMentions:{parse:[]}});
}

const quietTimers = new Map();

export function scheduleVoicePanel(channel, lookupRoom) {
  clearTimeout(quietTimers.get(channel.id));
  const timer = setTimeout(async () => {
    try {
      const room = await lookupRoom(channel.id);
      if (!room || !channel.members.size) return;
      const old = await findVoiceWelcome(channel);
      if (!old || old.id === channel.lastMessageId || quietTimers.get(channel.id) !== timer || !channel.members.size) return;
      await channel.send({
        content: '<@' + room.owner_id + '>',
        allowedMentions: {parse: []},
        ...tempVoicePanel(channel.id, channel, room.owner_id)
      });
      // Reactions stay on their original message in Discord.
      if (!old.pinned && !old.reactions.cache.size) await old.delete();
    } catch (error) {
      console.error('[TEMP_VC_PANEL]', error.message);
    } finally {
      if (quietTimers.get(channel.id) === timer) quietTimers.delete(channel.id);
    }
  }, 6000);
  quietTimers.set(channel.id, timer);
}
