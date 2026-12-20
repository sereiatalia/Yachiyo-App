import test from 'node:test';
import assert from 'node:assert/strict';
import { Collection } from 'discord.js';
import {tempVoicePanel,tempVoicePrivacyControls,tempVoiceInfo,refreshTempVoiceWelcome} from '../src/ui/tempVoice.js';

test('room controls and paired privacy rows retain existing interaction IDs',()=>{
  const panel=tempVoicePanel('123');
  assert.match(panel.embeds[0].toJSON().description,/<#123>/);
  assert.deepEqual(panel.components[0].toJSON().components.map(b=>b.custom_id),['temp_vc_rename','temp_vc_status','temp_vc_privacy','temp_vc_guests','temp_vc_info']);
  assert.deepEqual(tempVoicePrivacyControls().map(row=>row.toJSON().components.map(b=>b.label)),[['SET UL','REMOVE UL'],['LOCK ROOM','UNLOCK ROOM'],['HIDE ROOM','SHOW ROOM']]);
  assert.match(tempVoiceInfo().toJSON().description,/10 seconds/);
});

test('old welcome refresh edits only the bot panel in place and leaves reactions alone',async()=>{
  let edited=0;
  const panel={author:{id:'bot'},embeds:[{title:'୨୧ Your temporary VC is ready'}],reactions:{count:5},edit:async payload=>{edited++;assert.equal(payload.components.length,1);assert.deepEqual(payload.allowedMentions,{parse:[]});}};
  const foreign={author:{id:'other'},embeds:panel.embeds,edit:()=>assert.fail('Edited another author')};
  const channel={id:'123',client:{user:{id:'bot'}},messages:{fetch:async()=>new Collection([['foreign',foreign],['original',panel]])}};
  await refreshTempVoiceWelcome(channel);
  assert.equal(edited,1);assert.equal(panel.reactions.count,5);
  channel.messages.fetch=async()=>new Collection([['foreign',foreign]]);
  await refreshTempVoiceWelcome(channel);assert.equal(edited,1);
  channel.messages.fetch=async()=>{throw new Error('Missing access');};
  await assert.rejects(refreshTempVoiceWelcome(channel),/Missing access/);
});
