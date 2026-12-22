import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { memberWelcome } from '../src/ui/memberWelcome.js';

test('PZA arrival welcomes only the joining member with its safehouse banner', async () => {
  const member = { id: '123', guild: { id: '1584863284476256321' }, user: { displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' } };
  const message = memberWelcome(member);
  assert.match(message.content, /<@123>/);
  assert.deepEqual(message.allowedMentions, { users: ['123'], parse: [] });
  const embed = message.embeds[0].toJSON();
  assert.equal(embed.image.url, 'attachment://welcome.png');
  assert.equal(embed.thumbnail, undefined);
  assert.match(embed.description, /Your first steps/);
  const buttons = message.components[0].toJSON().components;
  assert.deepEqual(buttons.map(b => [b.label, b.url]), [
    ['Read rules', 'https://discord.com/channels/1584863284476256321/1584873641244491858'],
    ['Choose roles', 'https://discord.com/channels/1584863284476256321/1584873644335833179'],
    ['Find a squad', 'https://discord.com/channels/1584863284476256321/1584873648672743470']
  ]);
  await access(message.files[0].attachment);
  const other = memberWelcome({ ...member, guild: { id: 'other' } });
  assert.equal(other.embeds, undefined);
  assert.match(other.content, /<@123>/);
});
