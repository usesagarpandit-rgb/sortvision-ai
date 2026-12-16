#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
python3 -c "import sys; assert (3, 11) <= sys.version_info[:2] <= (3, 14), 'Install Python 3.11 through 3.14'"
node -e "const [major, minor] = process.versions.node.split('.').map(Number); if (major < 22 || (major === 22 && minor < 12)) throw Error('Install Node.js 22.12 or newer')"
python3 -m venv .venv
.venv/bin/python -m pip install torch==2.14.0 torchvision==0.29.0 --index-url https://download.pytorch.org/whl/cpu
.venv/bin/python -m pip install -r backend/requirements.txt -r backend/requirements-test.txt
(cd frontend && npm ci)
mkdir -p data/uploads datasets/raw weights reports
.venv/bin/python -c "from pathlib import Path; from backend.app.storage import open_database; engine, _ = open_database(Path('data/sortvision.db')); engine.dispose()"
test -f weights/model.pt && test -f weights/model.json || printf '%s\n' 'Model files are missing. See the training instructions in README.md.'
printf '%s\n' 'Setup complete. Run sh scripts/start.sh.'
