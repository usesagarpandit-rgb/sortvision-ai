$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$Python = (Get-Command python -ErrorAction Stop).Source
& $Python -c "import sys; assert (3, 11) <= sys.version_info[:2] <= (3, 14), 'Install Python 3.11 through 3.14'"
if ($LASTEXITCODE) { throw 'Install Python 3.11 through 3.14 and add python to PATH.' }
$NodeVersion = & node -p "process.versions.node"
if ($LASTEXITCODE -or [version]$NodeVersion -lt [version]'22.12') { throw 'Install Node.js 22.12 or newer.' }
if (!(Test-Path .venv/Scripts/python.exe)) {
    & $Python -m venv .venv
    if ($LASTEXITCODE) { throw 'Could not create the virtual environment.' }
}
$VenvPython = '.venv/Scripts/python.exe'
& $VenvPython -m pip install torch==2.14.0 torchvision==0.29.0 --index-url https://download.pytorch.org/whl/cpu
if ($LASTEXITCODE) { throw 'PyTorch installation failed.' }
& $VenvPython -m pip install -r backend/requirements.txt -r backend/requirements-test.txt
if ($LASTEXITCODE) { throw 'Python dependency installation failed.' }
Push-Location frontend
try {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'Frontend dependency installation failed.' }
} finally { Pop-Location }
New-Item -ItemType Directory -Force data/uploads,datasets/raw,weights,reports | Out-Null
& $VenvPython -c "from pathlib import Path; from backend.app.storage import open_database; engine, _ = open_database(Path('data/sortvision.db')); engine.dispose()"
if ($LASTEXITCODE) { throw 'Database initialization failed.' }
if (!(Test-Path weights/model.pt) -or !(Test-Path weights/model.json)) {
    Write-Host 'Model files are missing. Run python -m ml.prepare_dataset --download and python -m ml.train with the virtual-environment Python.'
} else {
    Write-Host 'Model files found. FastAPI checks the metadata and checksum on startup.'
}
Write-Host 'Setup complete. Run .\scripts\start.ps1.'
