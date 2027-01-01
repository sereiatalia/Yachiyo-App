import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
process.env.DATABASE_URL ||= 'postgresql://localhost/test';
const {db}=await import('../src/database/db.js');
const {importGuildData,validateMunchArchive}=await import('../src/services/guildBackupService.js');
const {MUNCH_ID}=await import('../src/ui/munch.js');

test('complete recovery uses one transaction and preserves the other server in a temporary database',async t=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE guild_settings(guild_id TEXT PRIMARY KEY, value TEXT); CREATE TABLE munch_state(key TEXT PRIMARY KEY,value TEXT); CREATE TABLE munch_week(week TEXT,user_id TEXT,chat INTEGER,voice INTEGER,PRIMARY KEY(week,user_id));');
  sql.prepare('INSERT INTO guild_settings VALUES(?,?)').run('other','keep');
  sql.prepare('INSERT INTO guild_settings VALUES(?,?)').run(MUNCH_ID,'old');
  sql.prepare('INSERT INTO munch_state VALUES(?,?)').run('counter','1');
  t.mock.method(db,'query',async()=>({rows:[]}));
  t.mock.method(db,'connect',async()=>({release(){},async query(text,args=[]){
    if(text.includes('data_type FROM information_schema'))return {rows:[
      {table_name:'guild_settings',column_name:'guild_id',data_type:'text'},
      {table_name:'guild_settings',column_name:'value',data_type:'text'}]};
    if(text.includes('information_schema'))return {rows:[]};
    const statement=sql.prepare(text.replace(/[$][0-9]+/g,'?'));
    statement.run(...args);return {rows:[]};
  }}));
  const archive={munch_state:[{key:'counter',value:{n:5}}],munch_week:[{week:'2026-12-28',user_id:'1',chat:8,voice:4}]};
  await importGuildData(MUNCH_ID,{guild_settings:[{guild_id:MUNCH_ID,value:'restored'}]},archive);
  assert.equal(sql.prepare('SELECT value FROM guild_settings WHERE guild_id=?').get('other').value,'keep');
  assert.equal(sql.prepare('SELECT value FROM munch_state').get().value,'{"n":5}');
  assert.equal(sql.prepare('SELECT voice FROM munch_week').get().voice,4);
  const broken={guild_settings:[{guild_id:MUNCH_ID,value:'bad'},{guild_id:MUNCH_ID,value:'duplicate'}]};
  await assert.rejects(importGuildData(MUNCH_ID,broken,archive));
  assert.equal(sql.prepare('SELECT value FROM guild_settings WHERE guild_id=?').get(MUNCH_ID).value,'restored');
  assert.equal(sql.prepare('SELECT value FROM munch_state').get().value,'{"n":5}');
  assert.throws(()=>validateMunchArchive('other',archive),/scope/);
  sql.close();
});

test('confession audit redaction removes identity and content before recording',async()=>{
  const {anonymousAudit,formatEvent}=await import('../src/services/auditService.js');
  const clean=anonymousAudit({eventType:'confession.create',actorId:'secret-user',targetId:'channel',data:{senderName:'secret-name',confession:'secret-content',confessionId:3}});
  assert.equal(clean.actorId,null);
  const output=JSON.stringify(formatEvent(clean).toJSON());
  assert.ok(!output.includes('secret'));
  assert.match(output,/Anonymous/);
});
