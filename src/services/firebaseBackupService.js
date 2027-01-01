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

export async function backupGuildToFirebase(guildId) {
  const store = getBackupStore();
  if (!store) return { skipped: true, reason: 'Firebase credentials are not configured.' };
  const snapshot = await exportGuildData(guildId);
  await store.collection('yachiyo_backups').doc(guildId).collection('snapshots').doc(snapshot.exportedAt.replace(/[:.]/g, '-')).set(snapshot);
  await store.collection('yachiyo_backups').doc(guildId).set({ guildId, lastBackupAt: snapshot.exportedAt, tableCount: Object.keys(snapshot.tables).length }, { merge: true });
  return { skipped: false, exportedAt: snapshot.exportedAt, tableCount: Object.keys(snapshot.tables).length };
}

export async function listGuildBackups(guildId, limit = 30) {
  const store = getBackupStore();
  if (!store) return [];
  const snapshots = store.collection('yachiyo_backups').doc(guildId).collection('snapshots');
  const summaries = [];
  for await (const doc of snapshots.orderBy('exportedAt', 'desc').limit(limit).stream()) {
    const data = doc.data();
    summaries.push({ id: doc.id, exportedAt: data.exportedAt, tableCount: Object.keys(data.tables || {}).length });
  }
  return summaries;
}

export async function getGuildBackup(guildId, snapshotId) {
  const store = getBackupStore();
  if (!store) return null;
  const doc = await store.collection('yachiyo_backups').doc(guildId).collection('snapshots').doc(snapshotId).get();
  return doc.exists ? doc.data() : null;
}

export function startFirebaseBackups(client, intervalMs = 15 * 60 * 1000) {
  const run = skipOverlap(async () => {
    for (const guild of client.guilds.cache.values()) {
      if (isGuildPaused(guild.id) || !isFeatureEnabled(guild.id,'backups')) continue;
      await backupGuildToFirebase(guild.id).catch(error => console.error('[FIREBASE_BACKUP]', guild.id, error));
    }
  });
  run();
  return setInterval(run, intervalMs);
}

