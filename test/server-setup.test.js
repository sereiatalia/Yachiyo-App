import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = 'postgresql://localhost/yachiyo_test';
const { db } = await import('../src/database/db.js');
const { getServerSetup, getServerDiagnostics } = await import('../src/services/serverSetupService.js');

test('setup shows missing channels and diagnostics detects deleted channels', async () => {
  const original = db.query;
  db.query = async () => ({ rows: [{ channels: { welcome: 'deleted' }, log_channel_id: null,
    voice_channel_id: null, rules: false, server_info: false, tickets: false, introductions: false }] });
  const guild = { id: 'one', client: { ws: { status: 0 }, user: { id: 'bot' } },
    members: { me: { permissions: { has: () => true } } },
    channels: { fetch: async () => null } };
  try {
    const setup = await getServerSetup(guild);
    assert.equal(setup.checks.find(check => check.name === 'Welcome').ready, true);
    assert.equal(setup.checks.find(check => check.name === 'Audit logs').command, '/logs');
    const diagnostics = await getServerDiagnostics(guild);
    assert.equal(diagnostics.checks.find(check => check.name === 'Welcome channel').ok, false);
    assert.equal(diagnostics.checks.find(check => check.name === 'Database').ok, true);
  } finally { db.query = original; }
});
