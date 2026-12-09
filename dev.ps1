$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$serverExe = Join-Path $root 'backend\stackbreaker_server.exe'
$frontendDir = Join-Path $root 'frontend'
$healthUrl = 'http://127.0.0.1:8080/api/health'

if (-not (Test-Path $serverExe)) {
    Write-Error "Missing $serverExe. Build the backend first (bash backend/check.sh)."
    exit 1
}

$serverProc = $null

try {
    Write-Host "Starting STACKBREAKER C++ backend ($serverExe)..." -ForegroundColor Cyan
    $serverProc = Start-Process -FilePath $serverExe -WorkingDirectory $root -PassThru -NoNewWindow

    $ready = $false
    for ($i = 0; $i -lt 40; $i++) {
        if ($serverProc.HasExited) {
            throw "Backend exited early with code $($serverProc.ExitCode)."
        }
        try {
            $resp = Invoke-RestMethod -Uri $healthUrl -Method Get -TimeoutSec 1
            if ($resp.ok -eq $true) {
                $ready = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 250
        }
    }

    if (-not $ready) {
        throw "Timed out waiting for $healthUrl."
    }

    Write-Host "Backend ready at http://127.0.0.1:8080 (PID $($serverProc.Id))." -ForegroundColor Green
    Write-Host "Starting Vite dev server in $frontendDir..." -ForegroundColor Cyan

    Push-Location $frontendDir
    try {
        npm run dev
    } finally {
        Pop-Location
    }
} finally {
    if ($null -ne $serverProc -and -not $serverProc.HasExited) {
        Write-Host "`nStopping STACKBREAKER backend (PID $($serverProc.Id))..." -ForegroundColor Yellow
        Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue
    }
}
