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
$LogDir = Join-Path $Root 'logs\smartcare'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

Write-Host '[SmartCare Backend] Starting Windows backend stack...' -ForegroundColor Cyan

# 1. Load .env safely (preserving special characters like @ and ! in passwords)
$EnvPath = Join-Path $Root '.env'
if (-not (Test-Path -LiteralPath $EnvPath)) {
    Write-Host '[SmartCare Backend] ERROR: .env file not found in project root.' -ForegroundColor Red
    Write-Host 'Copy .env.example to .env and configure DB_URL, DB_USERNAME, DB_PASSWORD, and JWT_SECRET.' -ForegroundColor Yellow
    exit 1
}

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
    if ($key) {
        [Environment]::SetEnvironmentVariable($key, $val, 'Process')
    }
}

if (-not $env:SPRING_PROFILES_ACTIVE) { $env:SPRING_PROFILES_ACTIVE = 'dev' }
if (-not $env:SMARTCARE_ENVIRONMENT) { $env:SMARTCARE_ENVIRONMENT = 'dev' }
if (-not $env:CORS_ALLOWED_ORIGINS) {
    $env:CORS_ALLOWED_ORIGINS = 'http://localhost:5173,http://127.0.0.1:5173,http://[::1]:5173,http://localhost:3000,http://localhost:5174,http://127.0.0.1:5174,http://localhost:4173'
}
if (-not $env:JWT_SECRET -or $env:JWT_SECRET.Length -lt 32) {
    Write-Host '[SmartCare Backend] ERROR: JWT_SECRET in .env must be at least 32 characters.' -ForegroundColor Red
    exit 1
}

if ($env:SPRING_PROFILES_ACTIVE -eq 'dev' -and $env:SMARTCARE_USE_EXTERNAL_DB -ne '1') {
    Write-Host '[SmartCare Backend] Using embedded H2 dev databases (set SMARTCARE_USE_EXTERNAL_DB=1 in .env for Supabase PostgreSQL).' -ForegroundColor Yellow
    [Environment]::SetEnvironmentVariable('DB_URL', $null, 'Process')
    [Environment]::SetEnvironmentVariable('DB_USERNAME', $null, 'Process')
    [Environment]::SetEnvironmentVariable('DB_PASSWORD', $null, 'Process')
} elseif ($env:DB_HOST) {
    $dbPort = 5432
    if ($env:DB_PORT) { [void][int]::TryParse($env:DB_PORT, [ref]$dbPort) }
    Write-Host "[SmartCare Backend] Checking PostgreSQL connectivity to $($env:DB_HOST):$dbPort..."
    $tcpOk = $false
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $task = $client.ConnectAsync($env:DB_HOST, $dbPort)
        $tcpOk = $task.Wait(3000) -and $client.Connected
        $client.Close()
    } catch {
        $tcpOk = $false
    }
    if (-not $tcpOk) {
        Write-Host "[SmartCare Backend] WARNING: Could not reach $($env:DB_HOST):$dbPort from this Windows network." -ForegroundColor Yellow
        Write-Host '  Note: db.*.supabase.co direct hosts use IPv6 only. If your Wi-Fi/ISP lacks IPv6,' -ForegroundColor Yellow
        Write-Host '  update DB_URL and DB_HOST in .env to your Supabase Session Pooler host (IPv4+IPv6),' -ForegroundColor Yellow
        Write-Host '  or switch to a network/hotspot with IPv6 support.' -ForegroundColor Yellow
    } else {
        Write-Host "[SmartCare Backend] PostgreSQL TCP connection to $($env:DB_HOST):$dbPort succeeded." -ForegroundColor Green
    }
}

# 2. Check Java 17+
$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if (-not $javaCmd) {
    Write-Host '[SmartCare Backend] ERROR: Java 17+ is not installed or not in PATH.' -ForegroundColor Red
    Write-Host 'Install Eclipse Temurin JDK 17 from https://adoptium.net/temurin/releases/?version=17' -ForegroundColor Yellow
    exit 1
}
$javaVerOut = (& java -version 2>&1 | Out-String)
if ($javaVerOut -match 'version "(\d+)') {
    $javaMajor = [int]$Matches[1]
    if ($javaMajor -lt 17) {
        Write-Host "[SmartCare Backend] ERROR: Found Java $javaMajor, but SmartCare requires Java 17 or newer." -ForegroundColor Red
        exit 1
    }
}

# 3. Check or bootstrap Python AI virtualenv
$AiDir = Join-Path $Root 'ai-service'
$VenvPy = Join-Path $AiDir '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $VenvPy)) {
    $hostPy = $null
    foreach ($candidate in @(
        @{ Exe = 'py'; Args = @('-3.12') },
        @{ Exe = 'py'; Args = @('-3.11') },
        @{ Exe = 'py'; Args = @('-3.13') },
        @{ Exe = 'py'; Args = @('-3') },
        @{ Exe = 'python'; Args = @() }
    )) {
        $found = Get-Command $candidate.Exe -ErrorAction SilentlyContinue
        if (-not $found) { continue }
        try {
            $verStr = (& $found.Source @($candidate.Args + @('-c', 'import sys; print("{}.{}".format(*sys.version_info[:2]))')) 2>$null | Out-String).Trim()
            if ($verStr -match '^3\.(\d+)$' -and [int]$Matches[1] -ge 10) {
                $hostPy = @{ Exe = $found.Source; Args = $candidate.Args; Ver = $verStr }
                break
            }
        } catch { }
    }
    if (-not $hostPy) {
        Write-Host '[SmartCare Backend] ERROR: Python 3.11 or 3.12 is required for ai-service.' -ForegroundColor Red
        Write-Host 'Download Python 3.12 from https://www.python.org/downloads/release/python-31210/ (check Add to PATH).' -ForegroundColor Yellow
        exit 1
    }
    if ($hostPy.Ver -eq '3.14') {
        Write-Host '[SmartCare Backend] WARNING: Python 3.14 detected; Python 3.12 is recommended for FastAPI/uvicorn.' -ForegroundColor Yellow
    }
    Write-Host "[SmartCare Backend] Creating ai-service\.venv with Python $($hostPy.Ver)..." -ForegroundColor Cyan
    & $hostPy.Exe @($hostPy.Args + @('-m', 'venv', (Join-Path $AiDir '.venv')))
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $VenvPy)) {
        Write-Host '[SmartCare Backend] ERROR: Failed to create Python virtual environment.' -ForegroundColor Red
        exit 1
    }
    Write-Host '[SmartCare Backend] Installing AI service dependencies (hash-verified)...' -ForegroundColor Cyan
    & $VenvPy -m pip install --upgrade pip
    & $VenvPy -m pip install --require-hashes -r (Join-Path $AiDir 'requirements.txt')
    if ($LASTEXITCODE -ne 0) {
        Write-Host '[SmartCare Backend] ERROR: Failed to install AI service Python dependencies.' -ForegroundColor Red
        exit 1
    }
}

# 4. Ensure all backend service JARs exist (build via mvnw.cmd only if missing)
$Services = @(
    @{ Name = 'user-service'; Port = 8081; Db = 'smartcare_user_db'; Schema = 'user_service'; Health = 'http://127.0.0.1:8081/actuator/health' },
    @{ Name = 'patient-service'; Port = 8082; Db = 'smartcare_patient_db'; Schema = 'patient_service'; Health = 'http://127.0.0.1:8082/actuator/health' },
    @{ Name = 'hospital-service'; Port = 8083; Db = 'smartcare_hospital_db'; Schema = 'hospital_service'; Health = 'http://127.0.0.1:8083/actuator/health' },
    @{ Name = 'caretaker-service'; Port = 8084; Db = 'smartcare_caretaker_db'; Schema = 'caretaker_service'; Health = 'http://127.0.0.1:8084/actuator/health' },
    @{ Name = 'health-service'; Port = 8085; Db = 'smartcare_health_db'; Schema = 'health_service'; Health = 'http://127.0.0.1:8085/actuator/health' },
    @{ Name = 'api-gateway'; Port = 8080; Db = $null; Schema = $null; Health = 'http://127.0.0.1:8080/actuator/health' }
)

$NeedBuild = $false
foreach ($svc in $Services) {
    $targetDir = Join-Path $Root "backend\$($svc.Name)\target"
    $jar = Get-ChildItem -Path $targetDir -Filter "$($svc.Name)-*.jar" -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notlike '*.original' } | Select-Object -First 1
    if (-not $jar) { $NeedBuild = $true; break }
}

if ($NeedBuild) {
    Write-Host '[SmartCare Backend] Prebuilt JAR missing; compiling Maven modules with mvnw.cmd...' -ForegroundColor Cyan
    Push-Location (Join-Path $Root 'backend')
    try {
        & .\mvnw.cmd -B -DskipTests package
        if ($LASTEXITCODE -ne 0) {
            Write-Host '[SmartCare Backend] ERROR: Maven build failed.' -ForegroundColor Red
            exit 1
        }
    } finally {
        Pop-Location
    }
}

# Check for occupied ports before launch
$allPorts = @(8080, 8081, 8082, 8083, 8084, 8085, 8000)
try {
    $busy = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $allPorts -contains $_.LocalPort }
    if ($busy) {
        $busyPorts = ($busy | Select-Object -ExpandProperty LocalPort -Unique | Sort-Object) -join ', '
        Write-Host "[SmartCare Backend] ERROR: Port(s) already in use: $busyPorts. Close existing Java/Python backend processes first." -ForegroundColor Red
        exit 1
    }
} catch { }

$Procs = New-Object System.Collections.Generic.List[System.Diagnostics.Process]

try {
    foreach ($svc in $Services) {
        $targetDir = Join-Path $Root "backend\$($svc.Name)\target"
        $jar = Get-ChildItem -Path $targetDir -Filter "$($svc.Name)-*.jar" -ErrorAction Stop |
            Where-Object { $_.Name -notlike '*.original' } | Select-Object -First 1
        $outLog = Join-Path $LogDir "$($svc.Name).out.log"
        $errLog = Join-Path $LogDir "$($svc.Name).err.log"
        Write-Host "[SmartCare Backend] Starting $($svc.Name) on :$($svc.Port)..."
        $prevMultipart = $env:SPRING_SERVLET_MULTIPART_ENABLED
        $prevDbUrl = $env:DB_URL
        $prevDbUser = $env:DB_USERNAME
        $prevDbPass = $env:DB_PASSWORD
        if ($svc.Name -eq 'api-gateway') {
            [Environment]::SetEnvironmentVariable('SPRING_SERVLET_MULTIPART_ENABLED', 'false', 'Process')
        }
        if ($env:SPRING_PROFILES_ACTIVE -eq 'dev' -and $env:SMARTCARE_USE_EXTERNAL_DB -ne '1' -and $svc.Db) {
            $h2Url = "jdbc:h2:mem:$($svc.Db);MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS $($svc.Schema)\;CREATE DOMAIN IF NOT EXISTS $($svc.Schema).TIMESTAMPTZ AS TIMESTAMP WITH TIME ZONE\;CREATE DOMAIN IF NOT EXISTS PUBLIC.TIMESTAMPTZ AS TIMESTAMP WITH TIME ZONE"
            [Environment]::SetEnvironmentVariable('DB_URL', $h2Url, 'Process')
            [Environment]::SetEnvironmentVariable('DB_USERNAME', 'sa', 'Process')
            [Environment]::SetEnvironmentVariable('DB_PASSWORD', '', 'Process')
        }
        $p = Start-Process -FilePath $javaCmd.Source -ArgumentList @('-Xmx256m', '-jar', $jar.FullName) `
            -WorkingDirectory $Root -RedirectStandardOutput $outLog -RedirectStandardError $errLog -NoNewWindow -PassThru
        [Environment]::SetEnvironmentVariable('SPRING_SERVLET_MULTIPART_ENABLED', $prevMultipart, 'Process')
        [Environment]::SetEnvironmentVariable('DB_URL', $prevDbUrl, 'Process')
        [Environment]::SetEnvironmentVariable('DB_USERNAME', $prevDbUser, 'Process')
        [Environment]::SetEnvironmentVariable('DB_PASSWORD', $prevDbPass, 'Process')
        $Procs.Add($p)
    }

    Write-Host '[SmartCare Backend] Starting ai-service on :8000 (h11)...'
    $prevPyPath = $env:PYTHONPATH
    [Environment]::SetEnvironmentVariable('PYTHONPATH', '.', 'Process')
    $aiOut = Join-Path $LogDir 'ai-service.out.log'
    $aiErr = Join-Path $LogDir 'ai-service.err.log'
    $aiProc = Start-Process -FilePath $VenvPy -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--host', '0.0.0.0', '--port', '8000', '--http', 'h11') `
        -WorkingDirectory $AiDir -RedirectStandardOutput $aiOut -RedirectStandardError $aiErr -NoNewWindow -PassThru
    [Environment]::SetEnvironmentVariable('PYTHONPATH', $prevPyPath, 'Process')
    $Procs.Add($aiProc)

    Write-Host '[SmartCare Backend] Waiting for services to become healthy (up to 90s)...' -ForegroundColor Cyan
    $deadline = (Get-Date).AddSeconds(90)
    $ready = $false
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 3
        $gwUp = $false
        $aiUp = $false
        try {
            $gwResp = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8080/api/v1/gateway/status' -TimeoutSec 3
            if ($gwResp.StatusCode -eq 200 -and $gwResp.Content -notmatch '"DOWN"') { $gwUp = $true }
        } catch { }
        try {
            $aiResp = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 3
            if ($aiResp.StatusCode -eq 200) { $aiUp = $true }
        } catch { }
        if ($gwUp -and $aiUp) { $ready = $true; break }
    }

    if ($ready) {
        Write-Host '[SmartCare Backend] ALL 7 backend services are UP!' -ForegroundColor Green
    } else {
        Write-Host "[SmartCare Backend] Some services are still starting or failed. Check logs in: $LogDir" -ForegroundColor Yellow
    }

    Write-Host "  - API Gateway:  http://localhost:8080/api/v1/gateway/status"
    Write-Host "  - AI Service:   http://localhost:8000/health"
    Write-Host "  - Logs folder:  $LogDir"
    Write-Host '[SmartCare Backend] Keep this terminal open. Press Ctrl+C to stop all backend services.' -ForegroundColor Cyan

    while ($true) {
        Start-Sleep -Seconds 2
        if ($Procs | Where-Object { $_.HasExited }) {
            $exited = ($Procs | Where-Object { $_.HasExited } | ForEach-Object { $_.Id }) -join ', '
            Write-Host "[SmartCare Backend] Process exited unexpectedly (PID $exited). Inspect $LogDir for errors." -ForegroundColor Yellow
            break
        }
    }
} finally {
    Write-Host '[SmartCare Backend] Stopping backend processes...' -ForegroundColor Yellow
    foreach ($p in $Procs) {
        if ($p -and -not $p.HasExited) {
            try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch { }
        }
    }
    Write-Host '[SmartCare Backend] All backend processes stopped.' -ForegroundColor Cyan
}
