set -eu
mkdir -p /tmp/desk/uploads
cd /tmp/desk
tar -xzf /tmp/release.tar.gz
pg_ctlcluster "$(pg_lsclusters -h | head -1 | cut -d" " -f1)" main start
quote=$(printf "\047")
runuser -u postgres -- psql -v ON_ERROR_STOP=1 -c "CREATE ROLE libredesk LOGIN PASSWORD $quote$DB_SECRET$quote"
runuser -u postgres -- createdb -O libredesk libredesk
redis-server --daemonize yes --bind 127.0.0.1 --dir /tmp
sed -e "s/host = \"db\"/host = \"127.0.0.1\"/" \
    -e "s/address = \"redis:6379\"/address = \"127.0.0.1:6379\"/" \
    -e "s/password = \"libredesk\"/password = \"$DB_SECRET\"/" \
    -e "s/your-32-char-random-string-here!/$APP_KEY/" \
    -e "s/check_updates = true/check_updates = false/" \
    -e "s/env = \"dev\"/env = \"prod\"/" config.sample.toml > config.toml
chown -R node:node /tmp/desk
chmod 600 config.toml
unset DB_SECRET APP_KEY
export LIBREDESK_SYSTEM_USER_PASSWORD="$TRIAL_PASSWORD"
unset TRIAL_PASSWORD
runuser -u node -- ./libredesk --install --idempotent-install --yes --config config.toml
unset LIBREDESK_SYSTEM_USER_PASSWORD
runuser -u node -- ./libredesk --upgrade --yes --config config.toml
exec runuser -u node -- ./libredesk --config config.toml
