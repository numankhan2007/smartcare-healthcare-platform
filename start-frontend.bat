@echo off
setlocal
set "SMARTCARE_ROOT=%~dp0"
set "SMARTCARE_BAT=%~f0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& ([ScriptBlock]::Create(([System.IO.File]::ReadAllText($env:SMARTCARE_BAT) -split '###POWERSHELL###',2)[1])) $env:SMARTCARE_ROOT"
exit /b %ERRORLEVEL%
###POWERSHELL###
param([string]$RootDir)

$ErrorActionPreference = 'Stop'
$Root = $RootDir.TrimEnd('\', '/')
$FrontendDir = Join-Path $Root 'frontend'

Write-Host '[SmartCare Frontend] Starting Windows Vite dev server...' -ForegroundColor Cyan

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    Write-Host '[SmartCare Frontend] ERROR: Node.js 20+ and npm are required.' -ForegroundColor Red
    Write-Host 'Download Node.js LTS from https://nodejs.org/' -ForegroundColor Yellow
    exit 1
}

$EnvPath = Join-Path $Root '.env'
if (Test-Path -LiteralPath $EnvPath) {
    foreach ($rawLine in [System.IO.File]::ReadAllLines($EnvPath)) {
        $line = $rawLine.Trim()
        if (-not $line -or $line.StartsWith('#')) { continue }
        $eqIdx = $line.IndexOf('=')
        if ($eqIdx -le 0) { continue }
        $key = $line.Substring(0, $eqIdx).Trim()
        $val = $line.Substring($eqIdx + 1).Trim()
        if ($val.Length -ge 2 -and (($val.StartsWith("'") -and $val.EndsWith("'")) -or ($val.StartsWith('"') -and $val.EndsWith('"')))) {
            $val = $val.Substring(1, $val.Length - 2)
        }
        if ($key.StartsWith('VITE_')) {
            [Environment]::SetEnvironmentVariable($key, $val, 'Process')
        }
    }
}

$NodeModules = Join-Path $FrontendDir 'node_modules'
$WinRollup = Test-Path (Join-Path $NodeModules '@rollup\rollup-win32-*')
$ViteBin = Join-Path $NodeModules '.bin\vite.cmd'
$NeedNpmInstall = (-not (Test-Path -LiteralPath $ViteBin)) -or (-not $WinRollup)

Push-Location $FrontendDir
try {
    if ($NeedNpmInstall) {
        if ((Test-Path -LiteralPath $NodeModules) -and (-not $WinRollup)) {
            Write-Host '[SmartCare Frontend] Detected non-Windows node_modules; running clean npm ci...' -ForegroundColor Yellow
            Remove-Item -Recurse -Force $NodeModules
        } else {
            Write-Host '[SmartCare Frontend] Installing frontend dependencies with npm ci...' -ForegroundColor Cyan
        }
        & $npmCmd.Source ci
        if ($LASTEXITCODE -ne 0) {
            Write-Host '[SmartCare Frontend] Fallback to npm install...' -ForegroundColor Yellow
            & $npmCmd.Source install
            if ($LASTEXITCODE -ne 0) { exit 1 }
        }
    }

    Write-Host '[SmartCare Frontend] Open http://localhost:5173 once ready. Press Ctrl+C to stop.' -ForegroundColor Green
    & $npmCmd.Source run dev -- --host 0.0.0.0 --port 5173
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
