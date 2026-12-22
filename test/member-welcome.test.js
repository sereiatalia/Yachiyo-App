import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { memberWelcome } from '../src/ui/memberWelcome.js';

test('PZA arrival welcomes only the joining member with its safehouse banner', async () => {
  const member = { id: '123', guild: { id: '1584863284476256321' }, user: { displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' } };
  const message = memberWelcome(member);
  assert.match(message.content, /<@123>/);
  assert.deepEqual(message.allowedMentions, { users: ['123'], parse: [] });
  assert.equal(message.embeds[0].toJSON().image.url, 'attachment://welcome.png');
  await access(message.files[0].attachment);
  const other = memberWelcome({ ...member, guild: { id: 'other' } });
  assert.equal(other.embeds, undefined);
  assert.match(other.content, /<@123>/);
});
