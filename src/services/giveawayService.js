import { query } from '../database/db.js';

export async function createGiveaway(data) {
  const { rows } = await query(`INSERT INTO giveaways
    (guild_id, channel_id, host_user_id, prize, ends_at, winner_count, required_role_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [data.guildId, data.channelId, data.hostUserId, data.prize, data.endsAt, data.winnerCount, data.requiredRoleId]);
  return rows[0];
}
export async function setGiveawayMessage(id, messageId) { await query('UPDATE giveaways SET message_id=$2 WHERE id=$1', [id, messageId]); }
export async function setGiveawayEmoji(id, emoji) { const { rows } = await query('UPDATE giveaways SET emoji=$2 WHERE id=$1 RETURNING *', [id, emoji]); return rows[0]; }
export async function getGiveaway(id) { const { rows } = await query('SELECT * FROM giveaways WHERE id=$1', [id]); return rows[0] ?? null; }
export async function getGiveawayByMessageId(messageId) { const { rows } = await query('SELECT * FROM giveaways WHERE message_id=$1',[messageId]); return rows[0] ?? null; }
export async function getMostRecentEndedGiveaway(guildId) { const { rows } = await query("SELECT * FROM giveaways WHERE guild_id=$1 AND status='ended' ORDER BY COALESCE(ended_at,created_at) DESC,id DESC LIMIT 1",[guildId]); return rows[0] ?? null; }
export async function getGiveawayByMessage(messageId) { const { rows } = await query("SELECT * FROM giveaways WHERE message_id=$1 AND status='active'", [messageId]); return rows[0] ?? null; }
export async function getActiveGiveaways(guildId) { return (await query("SELECT * FROM giveaways WHERE guild_id=$1 AND status='active' ORDER BY ends_at ASC",[guildId])).rows; }
export async function getDueGiveaways() {
  // A draft cannot draw yet. Always retry publication of already saved outcomes.
  return (await query(`SELECT id,guild_id FROM giveaways
    WHERE (status='active' AND ends_at<=NOW() AND NULLIF(emoji,'') IS NOT NULL AND message_id IS NOT NULL)
       OR status IN ('ending','cancelling')
    ORDER BY ends_at ASC`)).rows;
}
export async function addGiveawayEntry(id, userId) {
  const result = await query('INSERT INTO giveaway_entries (giveaway_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING user_id', [id, userId]);
  return result.rowCount > 0;
}
export async function removeGiveawayEntry(id, userId) { await query('DELETE FROM giveaway_entries WHERE giveaway_id=$1 AND user_id=$2', [id, userId]); }
export async function getGiveawayEntries(id) { const { rows } = await query('SELECT user_id FROM giveaway_entries WHERE giveaway_id=$1', [id]); return rows.map(row => row.user_id); }
export async function getPreviousGiveawayWinners(guildId, excludeId) {
  const { rows } = await query("SELECT winner_user_ids FROM giveaways WHERE guild_id=$1 AND status='ended' AND id<>$2 ORDER BY COALESCE(ended_at,created_at) DESC,id DESC LIMIT 1", [guildId, excludeId]);
  return rows[0]?.winner_user_ids ?? [];
}
export async function setGiveawayWinners(id, winners) { await query("UPDATE giveaways SET winner_user_ids=$2 WHERE id=$1 AND status='ended'",[id,winners]); }
export async function finishGiveaway(id, winners) { await query("UPDATE giveaways SET status='ended', winner_user_ids=$2, ended_at=NOW() WHERE id=$1", [id, winners]); }
