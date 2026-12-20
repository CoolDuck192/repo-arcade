#!/bin/bash
set -euo pipefail
cd /app/packages/twenty-server
export PATH=/usr/libexec/postgresql18:$PATH
export PGDATA=/tmp/arcade-pg
mkdir -m 700 "$PGDATA"
chown postgres:postgres "$PGDATA"
pw=$(mktemp)
echo "$DB_PASSWORD" > "$pw"
chown postgres:postgres "$pw"
su-exec postgres initdb --encoding=UTF8 --locale=C --auth-local=trust --auth-host=scram-sha-256 --pwfile="$pw"
rm "$pw"
su-exec postgres pg_ctl -w -o "-h 127.0.0.1 -k /tmp" -l "$PGDATA/log" start
su-exec postgres createdb -h /tmp twenty
su-exec redis redis-server --bind 127.0.0.1 --dir /tmp --daemonize yes --maxmemory-policy noeviction
export PG_DATABASE_URL="postgresql://postgres:$DB_PASSWORD@127.0.0.1:5432/twenty"
export NODE_PORT=3000 REDIS_URL=redis://127.0.0.1:6379 STORAGE_TYPE=local TELEMETRY_ENABLED=false
export HOME=/home/node
su-exec node /app/entrypoint.sh true
su-exec node yarn worker:prod > /tmp/worker.log 2>&1 &
exec su-exec node node dist/main
