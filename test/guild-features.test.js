import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = 'postgresql://localhost/yachiyo_test';
const { db } = await import('../src/database/db.js');
const { loadGuildFeatures, isFeatureEnabled, setGuildFeature, guildFeatures } = await import('../src/services/guildFeatureService.js');

test('feature switches load per server and keep other features enabled', async () => {
  const original = db.query;
  const writes = [];
  db.query = async (sql, values) => {
    if (sql.startsWith('SELECT guild_id')) return { rows: [{ guild_id: 'one', feature: 'activity' }] };
    if (sql.startsWith('INSERT INTO guild_feature_settings')) writes.push(values);
    return { rows: [] };
  };
  try {
    await loadGuildFeatures();
    assert.equal(isFeatureEnabled('one', 'activity'), false);
    assert.equal(isFeatureEnabled('two', 'activity'), true);
    assert.equal(guildFeatures('one').backups, true);
    await setGuildFeature('one', 'activity', true);
    await setGuildFeature('two', 'welcome', false);
    assert.equal(isFeatureEnabled('one', 'activity'), true);
    assert.equal(isFeatureEnabled('two', 'welcome'), false);
    assert.deepEqual(writes, [['one', 'activity', true], ['two', 'welcome', false]]);
    await assert.rejects(setGuildFeature('one', 'unknown', false));
  } finally { db.query = original; }
});
