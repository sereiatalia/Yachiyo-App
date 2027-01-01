import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { skipOverlap } from './maintenance.js';
import { getFirestore } from 'firebase-admin/firestore';
import { isGuildPaused } from './botPauseService.js';
import { isFeatureEnabled } from './guildFeatureService.js';
import { exportGuildData } from './guildBackupService.js';

let firestore = null;

function getBackupStore() {
  if (firestore) return firestore;
  if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) return null;
  const app = getApps()[0] ?? initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
  firestore = getFirestore(app);
  return firestore;
}

const compress = promisify(gzip);
const decompress = promisify(gunzip);
const partSize = 768 * 1024; // Leave space for Firestore metadata under the 1 MiB limit.

function tableCount(snapshot) {
  return Object.keys(snapshot.tables).length + Object.keys(snapshot.munchArchive ?? {}).length;
}

export async function saveSnapshot(ref, snapshot) {
  const { guildId, exportedAt } = snapshot;
  const data = await compress(JSON.stringify(snapshot));
  const meta = { guildId, exportedAt, tableCount: tableCount(snapshot), encoding: 'gzip-json' };
  if (data.length <= partSize) return ref.create({ ...meta, data });

  // Publish the parent last so incomplete backups never appear in the restore list.
  const parts = Math.ceil(data.length / partSize);
  for (let i = 0; i < parts; i++) {
    await ref.collection('parts').doc(String(i)).create({ data: data.subarray(i * partSize, (i + 1) * partSize) });
  }
  await ref.create({ ...meta, parts });
}

export async function readSnapshot(ref, guildId) {
  const doc = await ref.get();
  if (!doc.exists) return null;
  const meta = doc.data();
  if (meta.tables && !meta.encoding) return meta; // Legacy single-document export.
  if (meta.encoding !== 'gzip-json' || meta.guildId !== guildId) throw new Error('Invalid backup metadata');
  let data = meta.data;
  if (meta.parts !== undefined) {
    if (!Number.isSafeInteger(meta.parts) || meta.parts < 1) throw new Error('Invalid backup part count');
    const chunks = [];
    for (let i = 0; i < meta.parts; i++) {
      const part = await ref.collection('parts').doc(String(i)).get();
      if (!part.exists) throw new Error('Missing backup part ' + i);
      chunks.push(part.data().data);
    }
    data = Buffer.concat(chunks);
  }
  const snapshot = JSON.parse((await decompress(data)).toString('utf8'));
  if (snapshot.guildId !== guildId || snapshot.exportedAt !== meta.exportedAt ||
      tableCount(snapshot) !== meta.tableCount) throw new Error('Backup metadata mismatch');
  return snapshot;
}

export async function backupGuildToFirebase(guildId, verify = false) {
  const store = getBackupStore();
  if (!store) return { skipped: true, reason: 'Firebase credentials are not configured.' };
  const snapshot = await exportGuildData(guildId, { firebase: true });
  const ref = store.collection('yachiyo_backups').doc(guildId).collection('snapshots').doc(snapshot.exportedAt.replace(/[:.]/g, '-'));
  await saveSnapshot(ref, snapshot);
  if (verify) {
    const saved = await readSnapshot(ref, guildId);
    if (JSON.stringify(saved) !== JSON.stringify(snapshot)) throw new Error('Backup readback mismatch');
    console.log('[FIREBASE_BACKUP] verified', guildId, tableCount(saved), 'tables',
      saved.munchArchive ? { stateRows: saved.munchArchive.munch_state.length, weeklyRows: saved.munchArchive.munch_week.length } : '');
  }
  await store.collection('yachiyo_backups').doc(guildId).set({ guildId, lastBackupAt: snapshot.exportedAt, tableCount: tableCount(snapshot) }, { merge: true });
  return { skipped: false, exportedAt: snapshot.exportedAt, tableCount: tableCount(snapshot) };
}

export async function listGuildBackups(guildId, limit = 30) {
  const store = getBackupStore();
  if (!store) return [];
  const snapshots = store.collection('yachiyo_backups').doc(guildId).collection('snapshots');
  const summaries = [];
  for await (const doc of snapshots.orderBy('exportedAt', 'desc').limit(limit).stream()) {
    const data = doc.data();
    summaries.push({ id: doc.id, exportedAt: data.exportedAt, tableCount: data.tableCount ?? Object.keys(data.tables || {}).length });
  }
  return summaries;
}

export async function getGuildBackup(guildId, snapshotId, { includeArchive = false } = {}) {
  const store = getBackupStore();
  if (!store) return null;
  const snapshot = await readSnapshot(store.collection('yachiyo_backups').doc(guildId).collection('snapshots').doc(snapshotId), guildId);
  // Dashboard downloads and automatic restores only handle guild-scoped tables.
  if (!snapshot) return null;
  if (includeArchive) return snapshot;
  const { munchArchive, ...standard } = snapshot;
  return standard;
}

export function startFirebaseBackups(client, intervalMs = 15 * 60 * 1000) {
  let verify = true;
  const run = skipOverlap(async () => {
    for (const guild of client.guilds.cache.values()) {
      if (isGuildPaused(guild.id) || !isFeatureEnabled(guild.id,'backups')) continue;
      try {
        const result=await backupGuildToFirebase(guild.id, verify);
        if(result.skipped)throw Error(result.reason);
      } catch(error) {
        console.error('[FIREBASE_BACKUP]',guild.id,error.message);
        const {monitored,ownerAlert}=await import('./serverHealth.js');
        if(monitored(guild))await ownerAlert(guild,'backup-failed','Firebase backup failed. Existing snapshots are retained. Please check the Yachiyo service logs.');
      }
    }
    verify = false;
  });
  run();
  return setInterval(run, intervalMs);
}

