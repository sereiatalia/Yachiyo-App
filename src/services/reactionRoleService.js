import { query } from '../database/db.js';

let ready = false;
async function ensureTables() {
  if (ready) return;
  await query(`CREATE TABLE IF NOT EXISTS reaction_role_panels (
    id BIGSERIAL PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL,
    message_id TEXT, title TEXT NOT NULL, description TEXT NOT NULL,
    color INTEGER NOT NULL DEFAULT 15902919, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await query(`CREATE TABLE IF NOT EXISTS reaction_role_options (
    panel_id BIGINT NOT NULL REFERENCES reaction_role_panels(id) ON DELETE CASCADE,
    role_id TEXT NOT NULL, emoji TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (panel_id, role_id)
  )`);
  ready = true;
}
export async function createReactionRolePanel(guildId, channelId, title, description, color = 15902919) { await ensureTables(); return (await query('INSERT INTO reaction_role_panels (guild_id,channel_id,title,description,color) VALUES ($1,$2,$3,$4,$5) RETURNING *',[guildId,channelId,title,description,color])).rows[0]; }
export async function getReactionRolePanels(guildId) { await ensureTables(); return (await query('SELECT * FROM reaction_role_panels WHERE guild_id=$1 ORDER BY id',[guildId])).rows; }
export async function getReactionRolePanel(id, guildId) { await ensureTables(); const panel=(await query('SELECT * FROM reaction_role_panels WHERE id=$1 AND guild_id=$2',[id,guildId])).rows[0]; if(!panel) return null; panel.options=(await query('SELECT * FROM reaction_role_options WHERE panel_id=$1 ORDER BY position,role_id',[id])).rows; return panel; }
export async function addReactionRoleOption(panelId, roleId, emoji) {
  await ensureTables();
  const existing=(await query('SELECT p.message_id,o.emoji FROM reaction_role_panels p JOIN reaction_role_options o ON o.panel_id=p.id WHERE p.id=$1 AND o.role_id=$2',[panelId,roleId])).rows[0];
  if(existing?.message_id&&emojiKey(existing.emoji)!==emojiKey(emoji))throw new Error('Published roles keep their original emoji to preserve member reactions. Use a new panel for a different emoji.');
  const next=(await query('SELECT COALESCE(MAX(position),-1)+1 AS next FROM reaction_role_options WHERE panel_id=$1',[panelId])).rows[0].next;
  await query(`INSERT INTO reaction_role_options (panel_id,role_id,emoji,position) VALUES ($1,$2,$3,$4) ON CONFLICT (panel_id,role_id) DO UPDATE SET emoji=EXCLUDED.emoji`,[panelId,roleId,emoji,next]);
}
export async function removeReactionRoleOption(panelId, roleId) { await ensureTables(); await query('DELETE FROM reaction_role_options WHERE panel_id=$1 AND role_id=$2',[panelId,roleId]); }
export async function setReactionRolePanelMessage(panelId, messageId) { await ensureTables(); await query('UPDATE reaction_role_panels SET message_id=$2,updated_at=NOW() WHERE id=$1',[panelId,messageId]); }
export async function deleteReactionRolePanel(panelId, guildId) { await ensureTables(); await query('DELETE FROM reaction_role_panels WHERE id=$1 AND guild_id=$2',[panelId,guildId]); }

function emojiKey(value) {
  const emoji = String(value ?? '');
  const custom = emoji.match(/^<a?:[^:]+:(\d+)>$/);
  return custom ? `custom:${custom[1]}` : emoji.normalize('NFC').replace(/[\uFE0E\uFE0F]/g, '');
}

export async function getReactionRoleByMessage(messageId, emoji) {
  await ensureTables();
  const options = (await query('SELECT p.*,o.role_id,o.emoji FROM reaction_role_panels p JOIN reaction_role_options o ON o.panel_id=p.id WHERE p.message_id=$1',[messageId])).rows;
  const key = emojiKey(emoji);
  return options.find(option => emojiKey(option.emoji) === key) ?? null;
}
