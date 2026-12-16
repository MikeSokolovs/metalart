# Database backups (pg_dump to a Railway bucket)

A daily logical backup of the production Postgres, separate from Railway's volume
snapshots: a dump can be downloaded, restored next to production, and read table by table.

- **What runs:** [`backup.sh`](./backup.sh) wakes the database, runs `pg_dump`
  (custom format), uploads `daily/pg_<UTC time>.dump`, removes dumps older than 30 days.
- **Where:** Railway service `db-backup`: root directory `/ops/db-backup`, cron
  `0 2 * * *` (UTC), restart policy "never", watch path `/ops/db-backup/**`. These are
  set in the service settings on Railway; config files in the repo are deprecated there.
- **Bucket:** `db-backups` (region `ams`).
- **Not included:** customers' photos. They are files on the `api` volume, not in Postgres.

A run fails (and shows as failed in Railway) if the database is unreachable, the dump
has no `Order` table, or the upload fails.

## Read data from a backup

Needs the Postgres 18 client (`brew install postgresql@18`) and `awscli`. Run from the
repository root. The first line loads the bucket credentials into the shell only.

```bash
eval "$(railway bucket credentials --bucket db-backups --json | python3 -c '
import json,sys,shlex
c=json.load(sys.stdin)
for k,v in {"AWS_ACCESS_KEY_ID":c["accessKeyId"],"AWS_SECRET_ACCESS_KEY":c["secretAccessKey"],"AWS_ENDPOINT_URL":c["endpoint"],"B":c["bucketName"]}.items(): print(f"export {k}={shlex.quote(v)}")')"
export AWS_DEFAULT_REGION=auto

aws s3 ls "s3://$B/daily/"
aws s3 cp "s3://$B/daily/pg_<stamp>.dump" restore.dump
```

One table, as plain text, without any database:

```bash
pg_restore --data-only --table=Order --file=- restore.dump
```

Everything, into a local throwaway database (never over production):

```bash
createdb metalart_restore
pg_restore --no-owner --no-privileges --dbname=metalart_restore restore.dump
```
