$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path .venv/Scripts/python.exe) -or !(Test-Path frontend/node_modules)) {
    throw 'Run .\scripts\setup.ps1 first.'
}
Write-Host 'Frontend http://localhost:5173'
Write-Host 'Backend http://localhost:8000/docs'
New-Item -ItemType Directory -Force data | Out-Null
Write-Host 'Backend log: data\backend.stderr.log'
$Backend = Start-Process -FilePath (Resolve-Path .venv/Scripts/python.exe) `
    -ArgumentList '-m','uvicorn','backend.app.main:app','--host','127.0.0.1','--port','8000' `
    -WindowStyle Hidden -PassThru -RedirectStandardOutput data/backend.stdout.log `
    -RedirectStandardError data/backend.stderr.log
try {
    Push-Location frontend
    try { npm.cmd run dev } finally { Pop-Location }
} finally {
    if (!$Backend.HasExited) { Stop-Process -Id $Backend.Id }
}
