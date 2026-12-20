set -eu
export DOZZLE_DISABLE_SETUP_WIZARD=true DOZZLE_RELEASE_CHECK_MODE=manual DOZZLE_IMAGE_CHECK_MODE=off
export DOZZLE_ENABLE_ACTIONS=false DOZZLE_ENABLE_SHELL=false DOZZLE_NO_ANALYTICS=true
export DOZZLE_REMOTE_HOST="tcp://127.0.0.1:2375|Sample logs"
cd /data
exec runuser -u node -- node /tmp/logs.mjs
