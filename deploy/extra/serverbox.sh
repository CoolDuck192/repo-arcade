set -eu
cd /tmp
tar -xzf release.tar.gz
cd server-box-monitor
cat > config.toml <<CONFIG
[server]
host = "127.0.0.1"
port = 3771
name = "Repo Arcade"
[monitoring]
interval_seconds = 3
CONFIG
./server_box_monitor password --password-env TRIAL_PASSWORD
unset TRIAL_PASSWORD
./server_box_monitor serve &
exec node /tmp/monitor.mjs
