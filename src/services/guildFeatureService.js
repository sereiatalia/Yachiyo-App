import { query } from '../database/db.js';

export const FEATURES = ['activity', 'welcome', 'backups', 'games', 'confessions', 'auto_react', 'moderation_filters', 'pza'];
const disabled = new Map();

export async function loadGuildFeatures() {
  await query(`CREATE TABLE IF NOT EXISTS guild_feature_settings (
    guild_id TEXT NOT NULL, feature TEXT NOT NULL, enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (guild_id,feature)
  )`);
  const rows = (await query('SELECT guild_id, feature FROM guild_feature_settings WHERE enabled=FALSE')).rows;
  disabled.clear();
  for (const { guild_id, feature } of rows) {
    if (!disabled.has(guild_id)) disabled.set(guild_id, new Set());
    disabled.get(guild_id).add(feature);
  }
}

export function isFeatureEnabled(guildId, feature) {
  return !disabled.get(guildId)?.has(feature);
}

export function guildFeatures(guildId) {
  return Object.fromEntries(FEATURES.map(feature => [feature, isFeatureEnabled(guildId, feature)]));
}

export async function setGuildFeature(guildId, feature, enabled) {
  if (!FEATURES.includes(feature)) throw new Error('Unknown Yachiyo feature.');
  await query(`INSERT INTO guild_feature_settings (guild_id,feature,enabled) VALUES ($1,$2,$3)
    ON CONFLICT (guild_id,feature) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=NOW()`, [guildId, feature, enabled]);
  if (!disabled.has(guildId)) disabled.set(guildId, new Set());
  if (enabled) disabled.get(guildId).delete(feature);
  else disabled.get(guildId).add(feature);
}
