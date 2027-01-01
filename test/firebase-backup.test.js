import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

process.env.DATABASE_URL = 'postgresql://localhost/yachiyo_test';
const { saveSnapshot, readSnapshot } = await import('../src/services/firebaseBackupService.js');

function fixture() {
  const docs = new Map();
  function ref(path) {
    return {
      async create(value) {
        assert.ok((value.data?.length ?? 0) < 1048576);
        assert.ok(!docs.has(path));
        docs.set(path,value);
      },
      async get() { return {exists: docs.has(path),data:()=>docs.get(path)}; },
      collection(name) { return {doc:id=>ref(path+'/'+name+'/'+id)}; }
    };
  }
  return {docs, root:ref('snapshot')};
}

const snapshot = value => ({
  guildId:'123', schemaVersion:1, exportedAt:new Date().toISOString(),
  tables:{guild_settings:[{guild_id:'123',value}],reaction_role_panels:[{id:'7',guild_id:'123'}],
    reaction_role_options:[{panel_id:'7',role_id:'999',emoji:'🎀'}]}
});

test('oversized repetitive exports compress into one document and preserve the JSON export',async()=>{
  const {docs,root}=fixture();
  const original=snapshot('🎀'.repeat(350000));
  await saveSnapshot(root,original);
  assert.equal(docs.size,1);
  assert.deepEqual(await readSnapshot(root,'123'),original);
  await assert.rejects(readSnapshot(root,'456'),/metadata/);
});

test('oversized compressed exports round trip in order and missing parts fail closed',async()=>{
  const {docs,root}=fixture();
  const original=snapshot(randomBytes(1200000).toString('base64'));
  await saveSnapshot(root,original);
  assert.equal(docs.get('snapshot').parts,2);
  assert.deepEqual(await readSnapshot(root,'123'),original);
  docs.delete('snapshot/parts/1');
  await assert.rejects(readSnapshot(root,'123'),/Missing backup part/);
});

test('failed part write leaves no visible snapshot and legacy snapshots still load',async()=>{
  const {root,docs}=fixture();
  docs.set('snapshot/parts/1',{});
  await assert.rejects(saveSnapshot(root,snapshot(randomBytes(1200000).toString('base64'))));
  assert.equal(await readSnapshot(root,'123'),null);
  const old=snapshot('legacy');
  await root.create(old);
  assert.deepEqual(await readSnapshot(root,'123'),old);
});
