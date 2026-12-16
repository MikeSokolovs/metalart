#!/usr/bin/env bash
#
# Daily logical backup of the production Postgres to an S3 bucket.
# Runs as a Railway cron service: one compressed pg_dump (custom format) named
# pg_<UTC timestamp>.dump, then dumps past the retention window are removed.
#
# Required env: DATABASE_URL, AWS_ENDPOINT_URL, AWS_S3_BUCKET_NAME,
#               AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
# Optional env: AWS_DEFAULT_REGION (auto), BACKUP_PREFIX (daily),
#               BACKUP_RETENTION_DAYS (30)
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${AWS_ENDPOINT_URL:?AWS_ENDPOINT_URL is required}"
: "${AWS_S3_BUCKET_NAME:?AWS_S3_BUCKET_NAME is required}"
: "${AWS_ACCESS_KEY_ID:?AWS_ACCESS_KEY_ID is required}"
: "${AWS_SECRET_ACCESS_KEY:?AWS_SECRET_ACCESS_KEY is required}"

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-auto}"
PREFIX="${BACKUP_PREFIX:-daily}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

log() { echo "[$(date -u +%FT%TZ)] $*"; }
s3() { aws --endpoint-url "${AWS_ENDPOINT_URL}" s3 "$@"; }

# The database sleeps when idle; the first connection only wakes it up.
for attempt in $(seq 1 24); do
  if psql "${DATABASE_URL}" -qAtc 'select 1' >/dev/null 2>&1; then break; fi
  if [ "${attempt}" = 24 ]; then log "database is not reachable"; exit 1; fi
  sleep 5
done

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="pg_${stamp}.dump"
tmp="/tmp/${file}"
s3_base="s3://${AWS_S3_BUCKET_NAME}/${PREFIX}"

log "dumping"
pg_dump --format=custom --no-owner --no-privileges \
  --dbname="${DATABASE_URL}" --file="${tmp}"

# A dump that cannot be listed, or has no orders table, must not count as a backup.
# (Listed into a variable: "grep -q" on a pipe would break it under pipefail.)
toc="$(pg_restore --list "${tmp}")"
if ! grep -q 'TABLE DATA public Order ' <<< "${toc}"; then
  log "the dump has no Order table data"
  exit 1
fi

log "uploading $(du -h "${tmp}" | cut -f1) to ${PREFIX}/${file}"
s3 cp --only-show-errors "${tmp}" "${s3_base}/${file}"
rm -f "${tmp}"

# Reached only after a successful upload, so failures never eat old backups.
cutoff="$(date -u -d "-${RETENTION_DAYS} days" +%Y%m%dT%H%M%SZ)"
log "removing dumps older than ${cutoff}"
listing="$(s3 ls "${s3_base}/")"
while read -r _ _ _ key; do
  [[ "${key}" =~ ^pg_([0-9TZ]+)\.dump$ ]] || continue
  if [[ "${BASH_REMATCH[1]}" < "${cutoff}" ]]; then
    log "removing ${key}"
    s3 rm --only-show-errors "${s3_base}/${key}"
  fi
done <<< "${listing}"

log "backup complete: ${PREFIX}/${file}"
