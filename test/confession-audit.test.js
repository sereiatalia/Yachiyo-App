import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ||= 'postgres://localhost/yachiyo_test';
const { formatEvent } = await import('../src/services/auditService.js');

for (const eventType of ['confession.create', 'confession.reply']) {
  test(`${eventType} keeps a readable sender without a resolvable mention`, () => {
    const payload = { eventType, actorId: '123456789012345678', data: { senderName: 'Shuna 🌙' } };
    const sender = formatEvent(payload).toJSON().fields.find(f => f.name === 'Sender');
    assert.equal(sender.value, 'Shuna 🌙');
    const missing = formatEvent({ ...payload, data: {} }).toJSON().fields.find(f => f.name === 'Sender');
    assert.equal(missing.value, 'Unknown member');
  });
}
