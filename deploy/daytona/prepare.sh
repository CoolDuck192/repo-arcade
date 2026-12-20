#!/usr/bin/env bash
# Run only inside a fresh, private daytona-large builder.
set -euo pipefail
cd /home/daytona/arcade
ref=90ba15b0d4ab97c32414a363463f66e8e9215b18
if ! test -f gnm-source/pyproject.toml; then
  git init -q gnm-source
  git -C gnm-source fetch --depth=1 --filter=blob:none https://github.com/google/GNM.git "$ref"
  git -C gnm-source checkout --quiet --detach FETCH_HEAD
fi
test "$(git -C gnm-source rev-parse HEAD)" = "$ref"
sudo apt-get update -qq
sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends libgl1 libglib2.0-0 ffmpeg
uv venv --allow-existing --python 3.12 .venv
uv pip install --no-cache "./gnm-source[predict-all]" fastapi uvicorn python-multipart huggingface-hub
npm install --no-audit --no-fund --ignore-scripts three@0.187.0
cp node_modules/three/build/three.*.js static/
cp node_modules/three/LICENSE static/THREE-LICENSE
source ./environment.sh
.venv/bin/python -c "import main; print(len(main.generate(intensity=1,seed=42).body)); print(len(main.generate(expression=\"HAPPY\",intensity=1,seed=42).body)); main.predictors()"
df -h /
