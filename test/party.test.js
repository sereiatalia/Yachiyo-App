import test from 'node:test';
import assert from 'node:assert/strict';
import { Collection } from 'discord.js';
import { readParty, refreshLauncher } from '../src/ui/party.js';
process.env.DATABASE_URL ||= 'postgres://localhost/yachiyo_test';
const { handleServerTools, changePartyMembers, partyView } = await import('../src/commands/serverTools.js');
const guild={roles:{cache:new Collection(['Medic','Ninja'].map((n,k)=>[String(k),{id:String(k),name:'PZA · '+n}]))}};
test('both party entry points open the same class picker', async()=>{
  const forms=[];
  for(const command of [true,false]) await handleServerTools({
    guild,isChatInputCommand:()=>command,commandName:command?'pza':undefined,
    customId:command?undefined:'pza_party:create',options:{getSubcommand:()=> 'party'},
    showModal:m=>forms.push(m.toJSON())
  });
  assert.equal(forms.length,2);
  assert.deepEqual(forms[0],forms[1]);
  assert.equal(forms[0].components[1].label,'Total players including you (2–4)');
  assert.equal(forms[0].components[4].component.max_values,2);
});
test('PH schedule, role eligibility, no restrictions and expiry',()=>{
  const data={activity:'Survival',slots:'4',play:'2099-05-01 20:00',end:'19:30'};
  const fields={getTextInputValue:k=>data[k],fields:new Set(['classes']),getStringSelectValues:()=>['0','1']};
  const input=readParty(fields,guild);
  assert.equal(input.slots,4);
  data.slots='5';
  assert.throws(()=>readParty(fields,guild),/2–4/);
  data.slots='4';
  assert.equal(input.until.toISOString(),'2099-05-01T11:30:00.000Z');
  const party={id:'1',host_id:'host',capacity:4,status:'open',expires_at:input.until,play_at:input.play,members:[],class_role_ids:input.ids,wanted_classes:input.classes};
  assert.throws(()=>changePartyMembers(party,'join','u','Medic',new Set(['2'])),/class roles/);
  assert.equal(changePartyMembers(party,'join','u','Ninja',new Set(['1'])).length,1);
  assert.equal(changePartyMembers({...party,class_role_ids:[]},'join','u').length,1);
  assert.ok(partyView({...party,expires_at:new Date(0)}).components[0].toJSON().components.every(b=>b.disabled));
  for(const end of ['21:00','2099-02-30 14:00','2020-01-01 09:00']) {
    data.end=end;
    assert.throws(()=>readParty(fields,guild));
  }
});
test('older parties also stop at four including the host',()=>{
  const party={id:'7',host_id:'host',capacity:20,status:'open',expires_at:new Date(Date.now()+60000),members:['host','a','b'].map(id=>({id}))};
  party.members=changePartyMembers(party,'join','c');
  assert.throws(()=>changePartyMembers(party,'join','d'),/full/);
  const view=partyView(party);
  assert.match(view.embeds[0].data.description,/4\/4/);
  assert.equal(view.components[0].toJSON().components[0].disabled,true);
});
test('launcher moves only after activity and leaves rosters intact',async()=>{
  let current=new Collection(),count=0;
  const bot={id:'bot'};
  const channel={client:{user:bot},messages:{fetch:async()=>current.clone()},send:async p=>{
    const id=String(++count);
    assert.equal(p.embeds[0].toJSON().image.url,'attachment://squad.png');
    await import('node:fs/promises').then(fs=>fs.access(p.files[0]));
    const m={id,author:bot,components:p.components.map(c=>({components:c.toJSON().components.map(b=>({customId:b.custom_id}))})),reactions:{cache:new Map()},delete:()=>current.delete(id)};
    m.embeds=p.embeds.map(e=>e.toJSON());
    current=new Collection([[id,m],...current]);return m;
  }};
  await refreshLauncher(channel);
  const original=current.first();
  original.embeds=[];
  original.edit=async p=>{original.embeds=p.embeds.map(e=>e.toJSON());return original;};
  await refreshLauncher(channel);
  assert.equal(original.embeds[0].image.url,'attachment://squad.png');
  await refreshLauncher(channel);
  assert.equal(count,1);
  current=new Collection([['roster',{author:bot,components:[{components:[{customId:'pza_party:join:5'}]}]}],...current]);
  await refreshLauncher(channel);
  assert.deepEqual([...current.keys()],['2','roster']);
});
