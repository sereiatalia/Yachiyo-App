import test from 'node:test';
import assert from 'node:assert/strict';
import { Collection } from 'discord.js';
import {tempVoicePanel,tempVoicePrivacyControls,tempVoiceInfo,refreshTempVoiceWelcome,scheduleVoicePanel} from '../src/ui/tempVoice.js';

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

test('automatic refresh finds a buried panel and preserves its message and reactions',async()=>{
  const recent=new Collection(Array.from({length:100},(_,i)=>[String(200-i),{id:String(200-i),author:{id:'member'},embeds:[]}]));
  const reactions={count:9}; let calls=0, edits=0;
  const panel={id:'original',author:{id:'bot'},embeds:[{title:'A future panel title'}],components:[{components:[{customId:'temp_vc_rename'}]}],reactions,
    edit:async payload=>{edits++;assert.deepEqual(Object.keys(payload).sort(),['allowedMentions','components','embeds']);return panel;}};
  const channel={id:'room',client:{user:{id:'bot'}},messages:{fetch:async options=>{
    assert.equal(options.cache,false);
    if (++calls===1) {assert.equal(options.before,undefined);return recent;}
    assert.equal(options.before,'101');return new Collection([['original',panel]]);
  }}};
  assert.equal(await refreshTempVoiceWelcome(channel),panel);
  assert.equal(panel.id,'original');assert.equal(panel.reactions,reactions);assert.equal(edits,1);assert.equal(calls,2);
});

test('history failure does not replace or delete a missing old panel',async()=>{
  const page=new Collection(Array.from({length:100},(_,i)=>[String(i),{id:String(i),author:{id:'member'},embeds:[]}]));
  const channel={id:'room',client:{user:{id:'bot'}},messages:{fetch:async()=>page}};
  await assert.rejects(refreshTempVoiceWelcome(channel),/did not advance/);
});

test('voice panel moves once six seconds after the last chat and preserves reacted panels',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const actions=[];
  const old={id:'old',author:{id:'bot'},embeds:[{title:'Your voice room'}],reactions:{cache:new Map()},delete:async()=>actions.push('delete')};
  const channel={id:'room',members:{size:1},client:{user:{id:'bot'}},messages:{fetch:async()=>new Collection([[old.id,old]])},
    send:async payload=>{assert.deepEqual(payload.allowedMentions,{parse:[]});actions.push(payload.content);}};
  const chat=()=>scheduleVoicePanel(channel,async()=>({owner_id:'owner'}));
  const tick=async ms=>{t.mock.timers.tick(ms);await new Promise(resolve=>setImmediate(resolve));};
  chat();await tick(5000);chat();await tick(5999);
  assert.deepEqual(actions,[]);
  await tick(1);await tick(6000);
  assert.deepEqual(actions,['<@owner>','delete']);
  old.reactions.cache.set('heart',3);
  chat();await tick(6000);
  assert.deepEqual(actions,['<@owner>','delete','<@owner>']);
  channel.members.size=0;
  chat();await tick(6000);
  assert.equal(actions.length,3);
});
