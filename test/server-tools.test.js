import test from 'node:test';
import assert from 'node:assert/strict';
import { Collection, PermissionFlagsBits } from 'discord.js';
process.env.DATABASE_URL='postgresql://localhost/yachiyo_test';
const {db}=await import('../src/database/db.js');
const {editOrCreatePanel,withPanelLock}=await import('../src/services/panelMessage.js');
const {validateModerationTarget,previousSendMessages,lockChannel}=await import('../src/services/safeModeration.js');
const {handleServerTools,changePartyMembers,partyView}=await import('../src/commands/serverTools.js');
const {commands,buildHelpView,handleCommand,GUESS_CHARACTERS}=await import('../src/commands.js');
const {interactionFeature}=await import('../src/services/interactionFeatures.js');
const {dailyQuestion,QUESTIONS}=await import('../src/services/communityPrompts.js');
const {queueAutoReactions,autoReactHealth}=await import('../src/services/autoReactService.js');
const {manageGiveaway}=await import('../src/services/giveawayLifecycle.js');

test('panel refresh edits the original message and never clears reactions or sends a duplicate on errors',async()=>{
  let edits=0,sends=0;const reactions={retained:42};
  const message={id:'original',author:{id:'bot'},reactions,edit:async()=>{edits++;return message;}};
  const channel={client:{user:{id:'bot'}},messages:{fetch:async()=>message},send:async()=>{sends++;return {id:'new'};}};
  assert.equal((await editOrCreatePanel(channel,'original',{content:'new text'})).id,'original');
  assert.equal(message.reactions,reactions);assert.equal(edits,1);assert.equal(sends,0);
  channel.messages.fetch=async()=>{throw Object.assign(new Error('Forbidden'),{code:50013});};
  await assert.rejects(editOrCreatePanel(channel,'original',{}),/Forbidden/);assert.equal(sends,0);
  channel.messages.fetch=async()=>{throw Object.assign(new Error('Unknown message'),{code:10008});};
  await editOrCreatePanel(channel,'deleted',{});assert.equal(sends,1);
  channel.messages.fetch=async()=>({...message,author:{id:'another-bot'}});
  await assert.rejects(editOrCreatePanel(channel,'foreign',{}),/not owned/);assert.equal(sends,1);
});

test('simultaneous panel refresh tasks run in order and a failure does not block future edits',async()=>{
  const order=[];
  await Promise.all([withPanelLock('one',async()=>{order.push(1);await Promise.resolve();order.push(2);}),withPanelLock('one',async()=>order.push(3))]);
  assert.deepEqual(order,[1,2,3]);
  await assert.rejects(withPanelLock('one',async()=>{throw new Error('failed');}));
  assert.equal(await withPanelLock('one',async()=>4),4);
});

test('moderation refuses self/owner/equal or higher roles and allows a valid target',()=>{
  const member=(id,rank,admin=false)=>({id,rank,roles:{highest:{rank,comparePositionTo:r=>rank-r.rank}},permissions:{has:()=>admin}});
  const guild={ownerId:'owner'},actor=member('actor',5),bot=member('bot',10),target=member('target',2);
  assert.doesNotThrow(()=>validateModerationTarget(guild,actor,target,bot,'kick'));
  assert.throws(()=>validateModerationTarget(guild,actor,actor,bot,'ban'),/yourself/);
  assert.throws(()=>validateModerationTarget(guild,actor,member('owner',1),bot,'warn'),/owner/);
  assert.throws(()=>validateModerationTarget(guild,actor,member('peer',5),bot,'kick'),/Your highest/);
  assert.throws(()=>validateModerationTarget(guild,member('owner',1),member('high',12),bot,'ban'),/Yachiyo/);
  assert.throws(()=>validateModerationTarget(guild,actor,member('admin',2,true),bot,'timeout'),/Administrators/);
});

test('lock/unlock restores allow, deny, or inherit, including repeat lock and missing legacy snapshot',async()=>{
  const originalQuery=db.query,originalConnect=db.connect;
  try {
    for(const previous of [true,false,null]) {
      let snapshot=null;const edits=[];
      db.query=async()=>({rows:[]});
      db.connect=async()=>({release(){},query:async(sql,args)=>{
        if(sql.startsWith('SELECT *')) return {rows:snapshot?[snapshot]:[]};
        if(sql.startsWith('INSERT')) snapshot={send_messages:args[2]};
        if(sql.startsWith('DELETE')) snapshot=null;
        return {rows:[]};
      }});
      const overwrite={allow:{has:()=>previous===true},deny:{has:()=>previous===false}};
      assert.equal(previousSendMessages(overwrite),previous);
      const channel={permissionOverwrites:{cache:new Map([['guild',overwrite]]),edit:async(_,value)=>edits.push(value.SendMessages)}};
      const i={commandName:'lock',guildId:'guild',channelId:'channel',guild:{channels:{fetch:async()=>channel}},memberPermissions:{has:()=>true},deferReply:async()=>{},editReply:async()=>{}};
      await lockChannel(i);await lockChannel(i);i.commandName='unlock';await lockChannel(i);
      assert.deepEqual(edits,[false,false,previous]);
      await assert.rejects(lockChannel(i),/No saved lock/);assert.equal(edits.length,3);
    }
  } finally {db.query=originalQuery;db.connect=originalConnect;}
});

test('party slots include host, reject duplicate/overflow joins, and preserve other members on leave',()=>{
  const party={id:'7',host_id:'host',capacity:2,members:[{id:'host',classes:'Medic'}],activity:'Survival',status:'open',expires_at:new Date(Date.now()+60000)};
  assert.equal(changePartyMembers(party,'join','other','Ninja').length,2);
  assert.throws(()=>changePartyMembers(party,'join','host'),/already/);
  party.members=changePartyMembers(party,'join','other','Ninja');
  assert.throws(()=>changePartyMembers(party,'join','third'),/full/);
  assert.throws(()=>changePartyMembers(party,'leave','host'),/host/);
  assert.deepEqual(changePartyMembers(party,'leave','other'),[{id:'host',classes:'Medic'}]);
  const view=partyView(party);assert.equal(view.components[0].toJSON().components[0].disabled,true);
  assert.match(view.embeds[0].data.description,/2\/2/);
});

test('help includes every enabled command and retains all legacy PZA commands',()=>{
  assert.equal(new Set(commands.map(c=>c.name)).size,commands.length);
  const options=buildHelpView().components[0].toJSON().components[0].options;
  assert.ok(options.length<=25);
  const text=options.map(o=>buildHelpView(o.value).embeds[0].data.description).join('\n');
  for(const command of commands) assert.ok(text.includes('**/'+command.name+'**'),command.name);
  for(const name of ['pzarolesetup','pzarolescreate','pzaupdateroles','pza','profile','storage']) assert.ok(commands.some(c=>c.name===name));
  assert.deepEqual(commands.find(c=>c.name==='giveaway').options.map(o=>o.name),['start','list','end','cancel','repick']);
  for(const o of options) assert.ok(buildHelpView(o.value).embeds[0].data.description.length<4096);
  assert.equal(GUESS_CHARACTERS.length,20);
});

test('feature routing gates member interactions while admin configuration stays accessible',()=>{
  for(const name of ['quiz','games','daily-question','rate']) assert.equal(interactionFeature({commandName:name}),'games');
  assert.equal(interactionFeature({customId:'confession_reply:42'}),'confessions');
  assert.equal(interactionFeature({customId:'pza_party:join:42'}),'pza');
  assert.equal(interactionFeature({commandName:'pza',options:{getSubcommand:()=> 'refresh'}}),null);
  assert.equal(interactionFeature({commandName:'features'}),null);
});

test('cleanup preview does not remove roles or records; verified members cannot be selected',async()=>{
  const original=db.query;const sqls=[];let removed=0;
  db.query=async(sql)=>{sqls.push(sql);if(sql.includes('FROM introduction_settings'))return {rows:[{reward_role_id:'reward'}]};if(sql.includes('FROM introduction_counts'))return {rows:[{user_id:'verified',count:1}]};return {rows:[]};};
  const members=new Collection(['verified','unverified'].map(id=>[id,{id,user:{bot:false,username:id},roles:{cache:new Map([['reward',{}]]),remove:async()=>removed++}}]));
  const i={id:'preview',commandName:'introduction-reward-cleanup',guildId:'guild',user:{id:'admin'},guild:{members:{fetch:async()=>members}},memberPermissions:{has:()=>true},options:{getUser:()=>null},isChatInputCommand:()=>true,deferReply:async function(){this.deferred=true;},editReply:async function(p){this.result=p;}};
  try {
    assert.equal(await handleServerTools(i),true);assert.match(i.result.content,/1 role holders/);assert.equal(removed,0);
    i.options.getUser=()=>({id:'verified'});await handleServerTools(i);assert.match(i.result,/not an unverified/);
    assert.equal(removed,0);assert.ok(sqls.every(sql=>!/^DELETE|^UPDATE/.test(sql)));
  } finally {db.query=original;}
});

test('profile unlink requires its own user confirmation, preserves other data and detects changed records',async()=>{
  const original=db.query;const writes=[];
  db.query=async(sql,args)=>{
    if(sql.startsWith('SELECT to_regclass'))return {rows:[{name:'roblox_profiles'}]};
    if(sql.startsWith('SELECT updated_at'))return {rows:[{updated_at:'2026-12-19 12:00:00.123456+00'}]};
    if(sql.startsWith('DELETE')){writes.push({sql,args});return {rowCount:0,rows:[]};}
    return {rows:[]};
  };
  const i={id:'unlink',commandName:'profile',guildId:'guild',guild:{id:'guild'},user:{id:'user'},options:{getSubcommand:()=> 'unlink',getString:()=> 'roblox'},isChatInputCommand:()=>true,deferReply:async function(){this.deferred=true;},editReply:async function(p){this.result=p;}};
  try {
    await handleServerTools(i);assert.equal(writes.length,0);
    const customId=i.result.components[0].toJSON().components[0].custom_id;
    const click={...i,commandName:undefined,customId,deferred:false,isChatInputCommand:()=>false,user:{id:'intruder'},reply:async function(p){this.result=p;},deferUpdate:async function(){this.deferred=true;}};
    await handleServerTools(click);assert.equal(writes.length,0);assert.match(click.result.content,/Only the person/);
    click.user=i.user;await handleServerTools(click);assert.equal(writes.length,1);
    assert.deepEqual(writes[0].args,['guild','user','2026-12-19 12:00:00.123456+00']);
    assert.match(click.result.content,/Nothing was removed/);
    await handleServerTools(click);assert.equal(writes.length,1);
  } finally {db.query=original;}
});

test('daily questions persist the cursor, stay stable that day, and rotate without immediate repeats',async()=>{
  const original=db.query;let row;
  db.query=async(sql,args)=>{
    if(sql.startsWith('CREATE'))return {rows:[]};
    const [,day,next]=args;
    if(!row) row={day,position:0};else if(row.day!==day||next){row.position++;row.day=day;}
    return {rows:[row]};
  };
  try {
    const now=Date.UTC(2026,11,19);
    assert.equal(await dailyQuestion('g',{now}),QUESTIONS[0]);
    assert.equal(await dailyQuestion('g',{now}),QUESTIONS[0]);
    assert.equal(await dailyQuestion('g',{now,next:true}),QUESTIONS[1]);
    assert.equal(await dailyQuestion('g',{now:now+86400000}),QUESTIONS[2]);
  } finally {db.query=original;}
});

test('auto-react queue serializes reactions, reports failures and respects disabled feature',async()=>{
  const calls=[];let release;const started=new Promise(r=>release=r);
  const message={guild:{id:'q'},channelId:'c',react:async emoji=>{calls.push(emoji);if(emoji==='bad') throw new Error('Unknown Emoji');if(emoji==='last')release();}};
  queueAutoReactions(message,['first','bad']);queueAutoReactions(message,['last']);await started;
  assert.deepEqual(calls,['first','bad','last']);assert.equal(autoReactHealth('q')[0].emoji,'bad');
  queueAutoReactions({...message,channelId:'disabled'},['never'],()=>false);await Promise.resolve();assert.ok(!calls.includes('never'));
});

test('purge defers before work and validates requested command permissions',async()=>{
  const original=db.query;db.query=async()=>({rows:[{id:1}]});const order=[];
  const i={commandName:'purge',guildId:'g',channelId:'c',user:{id:'u'},guild:{},memberPermissions:{has:()=>true},isChatInputCommand:()=>true,options:{getInteger:()=>2},deferReply:async()=>order.push('defer'),channel:{bulkDelete:async()=>{order.push('delete');return {size:2};}},editReply:async()=>order.push('reply')};
  try {await handleCommand(i);assert.deepEqual(order,['defer','delete','reply']);}finally{db.query=original;}
});

test('giveaway outcome survives failed Discord edit and retries without redrawing or removing reactions',async()=>{
  const original=db.query;const statements=[];
  let saved={id:'g1',guild_id:'guild',channel_id:'channel',message_id:'panel',status:'active',prize:'Prize',winner_count:1,emoji:'🎉',ends_at:new Date(Date.now()-1000),winner_user_ids:[]};
  let draws=0,fail=true;
  const reactions={cache:new Collection([['emoji',{emoji:{toString:()=> '🎉'},users:{fetch:async()=>{draws++;return new Collection([['winner',{id:'winner',bot:false}]]);}}}]])};
  const message={author:{id:'bot'},reactions,edit:async()=>{if(fail)throw new Error('Temporary outage');}};
  const channel={isTextBased:()=>true,messages:{fetch:async()=>message},client:{user:{id:'bot'}}};
  const client={channels:{fetch:async()=>channel}};
  db.query=async(sql,args)=>{
    statements.push(sql);
    if(sql.startsWith('SELECT * FROM giveaways'))return {rows:[{...saved}]};
    if(sql.startsWith('SELECT winner_user_ids'))return {rows:[]};
    if(sql.includes('RETURNING *')){saved={...saved,status:args[1],winner_user_ids:args[2]};return {rows:[{...saved}]};}
    if(sql.startsWith('UPDATE giveaways SET status=$2 WHERE')){saved.status=args[1];return {rows:[]};}
    return {rows:[]};
  };
  try {
    await assert.rejects(manageGiveaway(client,'g1','end','guild'),/outcome was saved/);
    assert.equal(saved.status,'ending');assert.deepEqual(saved.winner_user_ids,['winner']);
    fail=false;await manageGiveaway(client,'g1');
    assert.equal(saved.status,'ended');assert.equal(draws,1);assert.equal(message.reactions,reactions);
    assert.ok(statements.every(sql=>!/^DELETE/.test(sql)));
    saved={...saved,status:'active',ends_at:new Date(Date.now()+86400000)};
    await manageGiveaway(client,'g1');assert.equal(saved.status,'active');
    await manageGiveaway(client,'g1','cancel','guild');assert.equal(saved.status,'cancelled');assert.equal(draws,1);
  } finally {db.query=original;}
});
