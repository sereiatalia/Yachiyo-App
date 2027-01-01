import { MUNCH_ID } from '../ui/munch.js';
import { db, query } from '../database/db.js';
import { getReactionRolePanels } from './reactionRoleService.js';

export async function exportGuildData(guildId, { firebase = false } = {}) {
  await getReactionRolePanels(guildId);
  const client = await db.connect();
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const names = (await client.query(`SELECT table_name FROM information_schema.columns
      WHERE table_schema='public' AND column_name='guild_id' GROUP BY table_name ORDER BY table_name`)).rows.map(row => row.table_name);
    const tables = {};
    for (const name of names) tables[name] = (await client.query(`SELECT * FROM "${name.replace(/"/g, '""')}" WHERE guild_id=$1`, [guildId])).rows;
    if (names.includes('reaction_role_panels')) {
      tables.reaction_role_options = (await client.query(`SELECT options.* FROM reaction_role_options options
        JOIN reaction_role_panels panels ON panels.id=options.panel_id
        WHERE panels.guild_id=$1 ORDER BY options.panel_id,options.position,options.role_id`, [guildId])).rows;
    }
    const snapshot = { schemaVersion: 1, exportedAt: new Date().toISOString(), guildId, tables };
    // These tables have no guild_id. Keep them out of ordinary downloads and restores.
    if (firebase && guildId === MUNCH_ID) {
      snapshot.munchArchive = {
        munch_state: (await client.query('SELECT key, value FROM public.munch_state ORDER BY key')).rows,
        munch_week: (await client.query('SELECT week::text AS week, user_id, chat, voice FROM public.munch_week ORDER BY week, user_id')).rows,
      };
    }
    await client.query('COMMIT');
    return snapshot;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export function validateGuildBackupData(guildId, backup, existingTables) {
  const errors = [], warnings = [];
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) errors.push('Backup must be a JSON object.');
  if (backup?.guildId !== guildId) errors.push('Backup server ID does not match the selected server.');
  if (backup?.schemaVersion !== 1) errors.push('Unsupported or missing backup schema version.');
  if (!backup?.tables || typeof backup.tables !== 'object' || Array.isArray(backup.tables)) errors.push('Backup has no tables object.');
  if (errors.length) return { valid: false, errors, warnings, tables: [] };
  const panels = new Set((Array.isArray(backup.tables.reaction_role_panels) ? backup.tables.reaction_role_panels : [])
    .filter(row => row && typeof row === 'object').map(row => String(row.id)));
  const tables = Object.entries(backup.tables).map(([name, rows]) => ({ name, records: Array.isArray(rows) ? rows.length : 0, available: existingTables.has(name) }));
  for (const table of tables) {
    const rows = backup.tables[table.name];
    if (!Array.isArray(rows)) { errors.push(`Table ${table.name} must contain a list of records.`); continue; }
    if (!table.available && rows.length) errors.push(`Table ${table.name} is missing from the database.`);
    else if (!table.available) warnings.push(`Table ${table.name} is not present and will be skipped.`);
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) { errors.push(`Table ${table.name} contains an invalid record.`); break; }
      if (table.name === 'reaction_role_options' ? !panels.has(String(row.panel_id)) : String(row.guild_id) !== String(guildId)) {
        errors.push(`Table ${table.name} contains records from another server or panel.`); break;
      }
    }
  }
  if (!tables.some(table => table.records > 0)) warnings.push('This backup contains no records.');
  return { valid: errors.length === 0, errors, warnings, tables, totalRecords: tables.reduce((sum, table) => sum + table.records, 0) };
}

export async function validateGuildBackup(guildId, backup) {
  const existing = new Set((await query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public'`)).rows.map(row => row.table_name));
  return validateGuildBackupData(guildId, backup, existing);
}

export function validateMunchArchive(guildId, archive) {
  if (archive === undefined) return;
  if (guildId !== MUNCH_ID || !archive || Object.keys(archive).sort().join() !== 'munch_state,munch_week') throw new Error('Invalid Munch archive scope');
  for (const name of ['munch_state','munch_week']) {
    if (!Array.isArray(archive[name])) throw new Error('Invalid archive table ' + name);
    const keys = new Set();
    for (const row of archive[name]) {
      if (!row || typeof row !== 'object') throw new Error('Invalid archive record');
      let key;
      if (name === 'munch_state') {
        if (typeof row.key !== 'string' || !Object.hasOwn(row,'value')) throw new Error('Invalid state record');
        key=row.key;
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(row.week) || typeof row.user_id !== 'string' ||
          !Number.isInteger(row.chat) || !Number.isInteger(row.voice) || row.chat<0 || row.voice<0) throw new Error('Invalid leaderboard record');
        key=row.week+':'+row.user_id;
      }
      if (keys.has(key)) throw new Error('Duplicate archive key');
      keys.add(key);
    }
  }
}

export async function importGuildData(guildId, tables, munchArchive) {
  validateMunchArchive(guildId, munchArchive);
  await getReactionRolePanels(guildId);
  const connection = await db.connect();
  const imported = {};
  try {
    await connection.query('BEGIN');
    const schema = (await connection.query(`SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name = ANY($1::text[])`, [Object.keys(tables)])).rows;
    const allowed = new Map();
    const columnTypes = new Map();
    for (const column of schema) { if (!allowed.has(column.table_name)) allowed.set(column.table_name, new Set()); allowed.get(column.table_name).add(column.column_name); if (!columnTypes.has(column.table_name)) columnTypes.set(column.table_name, new Map()); columnTypes.get(column.table_name).set(column.column_name, column.data_type); }
    // Insert panel parents before options; reverse deletion removes children first.
    const priority = ['guild_settings', 'reaction_role_panels', 'confessions', 'confession_counters', 'confession_replies'];
    const childPriority = ['reaction_role_options'];
    const orderedTables = Object.keys(tables).filter(table => allowed.has(table)).sort((left, right) => {
      const leftOrder = priority.includes(left) ? priority.indexOf(left) : childPriority.includes(left) ? 1000 + childPriority.indexOf(left) : 500;
      const rightOrder = priority.includes(right) ? priority.indexOf(right) : childPriority.includes(right) ? 1000 + childPriority.indexOf(right) : 500;
      return leftOrder - rightOrder || left.localeCompare(right);
    });
    for (const table of [...orderedTables].reverse()) {
      if (!Array.isArray(tables[table])) continue;
      const safeTable = table.replace(/"/g, '""');
      if (table === 'reaction_role_options' && allowed.get(table)?.has('panel_id')) {
        await connection.query(`DELETE FROM "${safeTable}" WHERE panel_id IN (SELECT id FROM reaction_role_panels WHERE guild_id=$1)`, [guildId]);
        continue;
      }
      if (!allowed.get(table).has('guild_id')) continue;
      await connection.query(`DELETE FROM "${safeTable}" WHERE guild_id=$1`, [guildId]);
    }
    const backupPanelIds = new Set((tables.reaction_role_panels ?? []).filter(row => String(row.guild_id) === String(guildId)).map(row => String(row.id)));
    for (const table of orderedTables) {
      const rows = tables[table];
      if (!Array.isArray(rows) || !rows.length) continue;
      const columns = [...allowed.get(table)];
      if (table === 'reaction_role_options') {
        if (!columns.includes('panel_id') || !columns.includes('role_id') || !columns.includes('emoji')) continue;
      } else if (!columns.includes('guild_id')) continue;
      const safeTable = table.replace(/"/g, '""');
      let count = 0;
      for (const row of rows) {
        const keys = Object.keys(row).filter(key => columns.includes(key));
        if (table === 'reaction_role_options') {
          if (!backupPanelIds.has(String(row.panel_id))) continue;
        } else if (!keys.includes('guild_id') || String(row.guild_id) !== String(guildId)) continue;
        const values = keys.map(key => {
          const value = row[key];
          const type = columnTypes.get(table)?.get(key);
          // node-postgres serializes JS objects as JSON, but passes strings
          // through as raw SQL text. Explicitly stringify JSON columns so
          // legacy exports containing JSON strings remain valid JSONB input.
          if (type === 'json' || type === 'jsonb') return value == null ? null : JSON.stringify(typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return value; } })() : value);
          return value;
        });
        const placeholders = values.map((_, index) => `$${index + 1}`).join(',');
        try { await connection.query(`INSERT INTO "${safeTable}" (${keys.map(key => `"${key.replace(/"/g, '""')}"`).join(',')}) VALUES (${placeholders})`, values); }
        catch (error) { error.message = `Table ${table}, row ${count + 1}: ${error.message}`; throw error; }
        count++;
      }
      imported[table] = count;
    }
    for (const table of orderedTables) {
      const safeTable = table.replace(/"/g, '""');
      const serialColumns = (await connection.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_default LIKE 'nextval(%'`, [table])).rows;
      for (const { column_name: column } of serialColumns) {
        const sequence = (await connection.query('SELECT pg_get_serial_sequence($1,$2) AS sequence', [table, column])).rows[0]?.sequence;
        if (sequence) await connection.query(`SELECT setval($1, COALESCE((SELECT MAX("${column.replace(/"/g, '""')}") FROM "${safeTable}"), 1), EXISTS (SELECT 1 FROM "${safeTable}"))`, [sequence]);
      }
    }
    if (munchArchive) {
      await connection.query('DELETE FROM munch_state');
      await connection.query('DELETE FROM munch_week');
      for (const row of munchArchive.munch_state) await connection.query('INSERT INTO munch_state(key,value) VALUES($1,$2)',[row.key,JSON.stringify(row.value)]);
      for (const row of munchArchive.munch_week) await connection.query('INSERT INTO munch_week(week,user_id,chat,voice) VALUES($1,$2,$3,$4)',[row.week,row.user_id,row.chat,row.voice]);
      imported.munch_state=munchArchive.munch_state.length;
      imported.munch_week=munchArchive.munch_week.length;
    }
    await connection.query('COMMIT');
    return imported;
  } catch (error) { await connection.query('ROLLBACK'); throw error; }
  finally { connection.release(); }
}
