import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = 'postgresql://localhost/yachiyo_test?sslmode=no-verify';
process.env.NODE_ENV = 'production';
const { db } = await import('../src/database/db.js');
const { exportGuildData, validateGuildBackupData } = await import('../src/services/guildBackupService.js');

const existing = new Set(['guild_settings', 'reaction_role_panels', 'reaction_role_options']);
const snapshot = {
  schemaVersion: 1, guildId: 'guild', tables: {
    guild_settings: [{ guild_id: 'guild' }],
    reaction_role_panels: [{ id: '7', guild_id: 'guild' }],
    reaction_role_options: [{ panel_id: '7', role_id: 'role', emoji: '⭐' }],
  },
};

test('production database connections verify certificates', () => {
  assert.equal(db.options.ssl.rejectUnauthorized, true);
  assert.ok(!db.options.connectionString.includes('sslmode='));
});

test('restore validation accepts related options and rejects foreign or malformed records', () => {
  assert.equal(validateGuildBackupData('guild', snapshot, existing).valid, true);
  assert.equal(validateGuildBackupData('guild', { ...snapshot, tables: { ...snapshot.tables,
    reaction_role_options: [{ panel_id: '8', role_id: 'role' }] } }, existing).valid, false);
  assert.equal(validateGuildBackupData('guild', { ...snapshot, tables: { ...snapshot.tables,
    guild_settings: [{ guild_id: 'other' }] } }, existing).valid, false);
  assert.equal(validateGuildBackupData('guild', { ...snapshot, tables: { guild_settings: {} } }, existing).valid, false);
  assert.equal(validateGuildBackupData('guild', { ...snapshot, tables: { unknown: [{ guild_id: 'guild' }] } }, existing).valid, false);
});

test('one consistent export includes reaction role options', async () => {
  const originalQuery = db.query, originalConnect = db.connect;
  const calls = [];
  db.query = async () => ({ rows: [] });
  db.connect = async () => ({
    query: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes('information_schema.columns')) return { rows: [{ table_name: 'guild_settings' }, { table_name: 'reaction_role_panels' }] };
      if (sql.includes('FROM "guild_settings"')) return { rows: snapshot.tables.guild_settings };
      if (sql.includes('FROM "reaction_role_panels"')) return { rows: snapshot.tables.reaction_role_panels };
      if (sql.includes('FROM reaction_role_options options')) return { rows: snapshot.tables.reaction_role_options };
      return { rows: [] };
    },
    release: () => {},
  });
  try {
    const exported = await exportGuildData('guild');
    assert.deepEqual(exported.tables, snapshot.tables);
    assert.equal(validateGuildBackupData('guild', exported, existing).valid, true);
    assert.match(calls[0].sql, /REPEATABLE READ READ ONLY/);
    assert.equal(calls.at(-1).sql, 'COMMIT');
  } finally { db.query = originalQuery; db.connect = originalConnect; }
});
