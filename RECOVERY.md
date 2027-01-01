# Yachiyo recovery

Use the same Discord application and retain the existing Discord roles, channels, emojis and panel messages. Firebase stores database records and object IDs. It cannot reconstruct deleted Discord messages with their original reaction counts.

## Preview

Run from the Yachiyo project with its PostgreSQL and Firebase environment configured.

    node scripts/restore-firebase.js SERVER_ID SNAPSHOT_ID

This prints validation results and row counts only. Munch requires a snapshot containing its custom archive. Downloading a standard dashboard export still omits that archive.

## Apply after review

Stop Yachiyo and its backup scheduler first. Keep PostgreSQL available. Select a snapshot from before the incident. The command saves and verifies a recovery copy of the current database before replacement.

    node scripts/restore-firebase.js SERVER_ID SNAPSHOT_ID --apply SERVER_ID/SNAPSHOT_ID

The selected server records and Munch archive are restored in one database transaction. Failure rolls back the transaction. Other server rows are preserved. The command makes no Discord API changes. Restart Yachiyo with the same application and database after checking the restore output.

For a replacement database, run the normal schema migrations and initialize the Munch tables before preview. Preserve the exact original schema. Never restore directly over a healthy live database merely to test recovery.

## Monitoring

Munch and servers named Ajinomoto receive private owner alerts on backup failure, overdue snapshots, missing panel references, guest access issues, or permission findings. Alerts repeat at most every six hours for each category. If owner DMs fail, the failure is written to Northflank logs.

Server checks run 30 seconds after backup scheduling starts and hourly thereafter. Process memory is sampled each minute and alerts after three consecutive samples above 220 MiB. This measures the Node process, so Northflank's container total may be higher.

Future Ajinomoto confession audit events omit sender identity and content. Existing log messages and stored history are retained. Munch's owner-only confession lookup is unchanged.

## Verification scope

Recovery was tested in an isolated SQLite database with a PostgreSQL query adapter, including transaction rollback and preservation of a second server. No production restore was performed.
