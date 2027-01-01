import test from 'node:test';
import assert from 'node:assert/strict';
import { sweepChatState, skipOverlap, profileCacheWithExpiry } from '../src/services/maintenance.js';
import { art } from '../src/ui/munchArt.js';

test('only expired spam windows, burst limits and time prompts are pruned', () => {
  const windows = new Map([['empty', []], ['old',[1000]], ['active',[999,1001]]]);
  const warnings = new Map([['old',1000],['active',1001]]);
  const prompts = new Map([['old',{expiresAt:2000}],['active',{expiresAt:2001}]]);
  sweepChatState(windows,warnings,prompts,2000);
  for (const state of [windows,warnings,prompts]) assert.deepEqual([...state.keys()],['active']);
});

test('profile expiry honors refreshes', t => {
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  const cache=profileCacheWithExpiry(100);
  cache.set('expired',{savedAt:100});
  cache.set('renewed',{savedAt:150});
  t.mock.timers.tick(100);
  assert.deepEqual([...cache.keys()],['renewed']);
  t.mock.timers.tick(100);
  assert.equal(cache.size,0);
});

test('a slow scheduled run cannot overlap and a rejection releases the guard', async () => {
  let calls=0, reject;
  const run=skipOverlap(async()=>{
    if(++calls===1) await new Promise((_,fail)=>{reject=fail});
  });
  const pending=run();
  await run();
  assert.equal(calls,1);
  reject(new Error('test failure'));
  await assert.rejects(pending,/test failure/);
  await run();
  assert.equal(calls,2);
});

test('reused lace remains a valid independent PNG', () => {
  const first=art('','lace');
  const next=art('','lace');
  assert.deepEqual(first,next);
  first[0]=0;
  assert.equal(next[0],137);
  assert.equal(art('','lace')[0],137);
});

test('activity sync only initializes missing voice sessions and never lowers XP', async t => {
  process.env.DATABASE_URL='postgresql://localhost/yachiyo_test';
  const {db}=await import('../src/database/db.js');
  const sql=[];
  t.mock.method(db,'query',async (text,params)=>{sql.push({text,params});return {rows:[]}});
  const {reconcileVoiceActivity}=await import('../src/services/activityLeaderboardService.js');
  await reconcileVoiceActivity('guild',['a','a','b']);
  assert.ok(sql.some(q=>q.text.includes('WHERE guild_member_activity.chat_xp < EXCLUDED.chat_xp')));
  assert.match(sql.at(-2).text,/WHERE guild_member_activity.voice_started_at IS NULL/);
  assert.deepEqual(sql.at(-2).params,['guild',['a','b']]);
  assert.match(sql.at(-1).text,/NOT \(user_id=ANY/);
});

test('giveaway polling ignores incomplete drafts but keeps pending results and cancellations', async t => {
  process.env.DATABASE_URL='postgresql://localhost/yachiyo_test';
  const {DatabaseSync}=await import('node:sqlite');
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.function('NOW',()=>10);
  sql.exec(`CREATE TABLE giveaways(id INTEGER,guild_id TEXT,status TEXT,ends_at INTEGER,emoji TEXT,message_id TEXT);
    INSERT INTO giveaways VALUES (1,'g','active',1,NULL,'a'),(2,'g','active',2,'','b'),
      (3,'g','active',3,'heart',NULL),(4,'g','active',10,'heart','c'),
      (5,'g','active',11,'heart','d'),(6,'g','ending',12,NULL,'e'),
      (7,'g','cancelling',13,NULL,'f'),(8,'g','ended',5,'heart','g');`);
  const {db}=await import('../src/database/db.js');
  const {getDueGiveaways}=await import('../src/services/giveawayService.js');
  t.mock.method(db,'query',async text=>({rows:sql.prepare(text).all()}));
  assert.deepEqual((await getDueGiveaways()).map(x=>x.id),[4,6,7]);
  sql.exec("UPDATE giveaways SET emoji='heart' WHERE id=1");
  assert.deepEqual((await getDueGiveaways()).map(x=>x.id),[1,4,6,7]);
});
