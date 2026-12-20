#!/bin/bash
set -euo pipefail
cd /usr/src/app
export PATH=/usr/lib/postgresql/19/bin:$PATH
export DB_HOSTNAME=127.0.0.1 DB_DATABASE_NAME=immich DB_USERNAME=postgres DB_VECTOR_EXTENSION=vectorchord
export REDIS_HOSTNAME=127.0.0.1 IMMICH_HOST=0.0.0.0 IMMICH_PORT=2283
export PGDATA=/tmp/arcade-pg
install -d -o postgres -g postgres -m 700 "$PGDATA"
pw=$(mktemp)
echo "$DB_PASSWORD" > "$pw"
chown postgres:postgres "$pw"
runuser -u postgres -- initdb --encoding=UTF8 --locale=C.UTF-8 --auth-local=trust --auth-host=scram-sha-256 --pwfile="$pw"
rm "$pw"
runuser -u postgres -- pg_ctl -w -o "-h 127.0.0.1 -k /tmp -c shared_preload_libraries=vchord.so" -l "$PGDATA/log" start
runuser -u postgres -- createdb -h /tmp immich
runuser -u redis -- redis-server --bind 127.0.0.1 --dir /tmp --daemonize yes --maxmemory-policy noeviction
mkdir -p /data
chown node:node /data
exec runuser -u node -- start.sh
