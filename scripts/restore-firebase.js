import 'dotenv/config';
import { db } from '../src/database/db.js';
import { getGuildBackup, backupGuildToFirebase } from '../src/services/firebaseBackupService.js';
import { validateGuildBackup, validateMunchArchive, importGuildData } from '../src/services/guildBackupService.js';
import { MUNCH_ID } from '../src/ui/munch.js';

const [guildId, snapshotId, action, confirmation] = process.argv.slice(2);
try {
  if (!guildId || !snapshotId) throw Error('Usage: node scripts/restore-firebase.js SERVER_ID SNAPSHOT_ID [--apply SERVER_ID/SNAPSHOT_ID]');
  const backup = await getGuildBackup(guildId,snapshotId,{includeArchive:true});
  if (!backup) throw Error('Snapshot not found');
  const preview = await validateGuildBackup(guildId,backup);
  validateMunchArchive(guildId,backup.munchArchive);
  if(guildId===MUNCH_ID && !backup.munchArchive) throw Error('This snapshot predates Munch archive coverage. Select a complete snapshot.');
  console.log(JSON.stringify({guildId,snapshotId,exportedAt:backup.exportedAt,...preview,
    archive:backup.munchArchive ? Object.fromEntries(Object.entries(backup.munchArchive).map(([name,rows])=>[name,rows.length])) : undefined},null,2));
  if(!preview.valid) throw Error('Validation failed');
  if(action===undefined) console.log('Preview only. Stop Yachiyo before applying. Applying replaces the selected server database records with this snapshot. Existing Discord objects are not modified.');
  else {
    if(action!=='--apply'||confirmation!==guildId+'/'+snapshotId) throw Error('Apply requires the exact SERVER_ID/SNAPSHOT_ID confirmation');
    const safety=await backupGuildToFirebase(guildId,true);
    if(safety.skipped) throw Error('Recovery copy could not be saved');
    await importGuildData(guildId,backup.tables,backup.munchArchive);
    console.log('Restore committed. Recovery copy saved at '+safety.exportedAt);
  }
} catch(error) { console.error(error.message);process.exitCode=1; }
finally { await db.end(); }
