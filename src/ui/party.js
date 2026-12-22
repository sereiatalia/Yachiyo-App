import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, LabelBuilder, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';

import { fileURLToPath } from 'node:url';
export const MAX_PLAYERS = 4;
export const PH = '1584863284476256321';
export const INVITES = '1584873648672743470';
const createId = 'pza_party:create';

export function partyForm(guild) {
  const text = (id, label, hint, max) => new LabelBuilder().setLabel(label)
    .setTextInputComponent(new TextInputBuilder().setCustomId(id).setStyle(TextInputStyle.Short)
      .setPlaceholder(hint).setMaxLength(max).setRequired(true));
  const form = new ModalBuilder().setCustomId('pza_party:submit').setTitle('Create party').addLabelComponents(
    text('activity','Activity','e.g. Survival • wave 50',120),
    text('slots',`Total players including you (2–${MAX_PLAYERS})`,'4',1),
    text('play','Play date and time · PH (24-hour)','YYYY-MM-DD HH:mm',16),
    text('end','Recruitment ends · PH (24-hour)','HH:mm on play date or YYYY-MM-DD HH:mm',16)
  );
  const roles = guild.roles.cache.filter(r => r.name.startsWith('PZA · ') && !r.managed)
    .map(r => ({ label:r.name.slice(6), value:r.id })).slice(0,25);
  if (roles.length) form.addLabelComponents(new LabelBuilder().setLabel('Allowed classes')
    .setDescription('Players need one selected role. Leave blank for any class.')
    .setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId('classes')
      .setRequired(false).setMinValues(0).setMaxValues(roles.length).setOptions(roles)));
  return form;
}

function phTime(input) {
  const date = new Date(input.replace(' ','T') + ':00+08:00');
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(input) || !Number.isFinite(+date) ||
      new Date(+date + 8*3600000).toISOString().slice(0,16).replace('T',' ') !== input)
    throw new Error('Enter a valid Philippine date and time, YYYY-MM-DD HH:mm (24-hour clock).');
  return date;
}

export function readParty(fields, guild) {
  const get = key => fields.getTextInputValue(key).trim();
  const activity = get('activity');
  const slots = Number(get('slots'));
  if (!activity || !Number.isInteger(slots) || slots < 2 || slots > MAX_PLAYERS)
    throw new Error(`Enter an activity and 2–${MAX_PLAYERS} players including yourself.`);
  const play = phTime(get('play'));
  const end = get('end');
  const until = phTime(end.length === 5 ? get('play').slice(0,11) + end : end);
  if (+until <= Date.now() || until > play) throw new Error('Recruitment must end in the future, by the scheduled play time.');
  const ids = fields.fields.has('classes') ? fields.getStringSelectValues('classes') ?? [] : [];
  const names = ids.map(id => {
    const role = guild.roles.cache.get(id);
    if (!role?.name.startsWith('PZA · ') || role.managed) throw new Error('A class changed. Open the form again.');
    return role.name.slice(6);
  });
  return {activity,slots,play,until,ids,classes:names.join(', ')};
}

export async function refreshLauncher(channel) {
  const messages = await channel.messages.fetch({limit:100,cache:false});
  const panels = messages.filter(m => m.author.id === channel.client.user.id &&
    m.components[0]?.components[0]?.customId === createId);
  let current = panels.first();
  const atBottom = current && current.id === messages.first()?.id;
  if (!atBottom || !current.embeds[0]?.image) {
    const payload = {
      embeds:[new EmbedBuilder().setTitle('PZA PH · Find a squad').setColor(0xb77b55)
        .setDescription('Create a party below or use `/pza party`.').setImage('attachment://squad.png')],
      files:[fileURLToPath(new URL('../../assets/pza-ph/squad.png', import.meta.url))],
      components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(createId)
        .setLabel('Create party').setStyle(ButtonStyle.Primary))]
    };
    current = atBottom ? await current.edit(payload) : await channel.send({...payload,flags:4096});
  }
  for (const old of panels.values()) {
    if (old.id !== current.id && !old.pinned && !old.reactions.cache.size) await old.delete();
  }
  return current.id;
}

export function startLauncher(client, enabled) {
  let last, busy = false;
  async function tick() {
    const channel = client.guilds.cache.get(PH)?.channels.cache.get(INVITES);
    if (!channel || busy || !enabled(PH) || (last && channel.lastMessageId === last)) return;
    busy = true;
    try { last = await refreshLauncher(channel); }
    catch (error) { console.error('[PZA_INVITES]',error.message); }
    finally { busy = false; }
  }
  setInterval(tick,10000).unref();
  void tick();
}
