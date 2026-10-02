# BG Agency Development Servers Startup Script
param(
    [switch]$NoWait
)
$env:PHP_CLI_SERVER_WORKERS = "8"
Write-Host "Starting BG Agency Development Servers (8 PHP Workers)..." -ForegroundColor Cyan
Write-Host ""

# Returns process info for a listening TCP port, or $null if free.
function Get-ListeningProcess {
    param(
        [int]$Port
    )

    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $conn) {
        return $null
    }

    try {
        $proc = Get-Process -Id $conn.OwningProcess -ErrorAction Stop
        return [PSCustomObject]@{
            Port = $Port
            ProcessId = $proc.Id
            ProcessName = $proc.ProcessName
        }
    }
    catch {
        return [PSCustomObject]@{
            Port = $Port
            ProcessId = $conn.OwningProcess
            ProcessName = "unknown"
        }
    }
}

# Resolve php and npm executables even when PATH is not configured.
$phpCommand = "php"
if (-not (Get-Command php -ErrorAction SilentlyContinue)) {
    if (Test-Path "F:\xampp\php\php.exe") {
        $phpCommand = "F:\xampp\php\php.exe"
    }
    elseif (Test-Path "C:\xampp\php\php.exe") {
        $phpCommand = "C:\xampp\php\php.exe"
    }
    else {
        Write-Host "ERROR: PHP not found at F:\xampp\php\php.exe or C:\xampp\php\php.exe" -ForegroundColor Red
        exit 1
    }
}

$npmCommand = "npm"
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    if (Test-Path "C:\Program Files\nodejs\npm.cmd") {
        $npmCommand = "C:\Program Files\nodejs\npm.cmd"
    }
}

# Load environment variables from .env.local if it exists
$envFile = Join-Path $PSScriptRoot ".env.local"
$frontendPort = 5000  # Default
$backendPort = 7000   # Default

if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^PORT=(\d+)') {
            $frontendPort = $matches[1]
        }
        if ($_ -match '^BACKEND_PORT=(\d+)') {
            $backendPort = $matches[1]
        }
    }
    Write-Host "Using ports from .env.local: Frontend=$frontendPort, Backend=$backendPort" -ForegroundColor Green
} else {
    Write-Host "Using default ports: Frontend=$frontendPort, Backend=$backendPort" -ForegroundColor Yellow
}
Write-Host ""

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254*' } | Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $lanIp) {
    $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Manual -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254*' } | Select-Object -First 1 -ExpandProperty IPAddress)
}
if ($lanIp) {
    Write-Host "LAN IP detected: $lanIp" -ForegroundColor Green
    Write-Host "Team URLs: http://${lanIp}:${frontendPort}  |  http://${lanIp}:${backendPort}/api" -ForegroundColor Green
    Write-Host ""
}

# Keep backend env in sync with dynamic network settings each startup.
$backendEnvPath = Join-Path $PSScriptRoot "backend\.env"
if (Test-Path $backendEnvPath) {
    $appUrl = if ($lanIp) { "http://${lanIp}:${backendPort}" } else { "http://localhost:${backendPort}" }
    $statefulDomains = if ($lanIp) {
        "localhost:${frontendPort},127.0.0.1:${frontendPort},${lanIp}:${frontendPort}"
    } else {
        "localhost:${frontendPort},127.0.0.1:${frontendPort}"
    }

    $backendEnv = Get-Content $backendEnvPath
    $hasAppUrl = $false
    $hasSanctum = $false

    $backendEnv = $backendEnv | ForEach-Object {
        if ($_ -match '^APP_URL=') {
            $hasAppUrl = $true
            "APP_URL=$appUrl"
        }
        elseif ($_ -match '^SANCTUM_STATEFUL_DOMAINS=') {
            $hasSanctum = $true
            "SANCTUM_STATEFUL_DOMAINS=$statefulDomains"
        }
        else {
            $_
        }
    }

    if (-not $hasAppUrl) {
        $backendEnv += "APP_URL=$appUrl"
    }
    if (-not $hasSanctum) {
        $backendEnv += "SANCTUM_STATEFUL_DOMAINS=$statefulDomains"
    }

    Set-Content -Path $backendEnvPath -Value $backendEnv -Encoding UTF8
    Write-Host "Updated backend/.env APP_URL and SANCTUM_STATEFUL_DOMAINS for dynamic IP." -ForegroundColor Green
    Write-Host ""
}

# Start Laravel Backend
$backendExisting = Get-ListeningProcess -Port $backendPort
if ($backendExisting) {
    Write-Host "[1/3] Backend port $backendPort already in use by $($backendExisting.ProcessName) (PID $($backendExisting.ProcessId)). Reusing existing service." -ForegroundColor Yellow
}
else {
    Write-Host "[1/3] Starting Laravel Backend (http://localhost:$backendPort)..." -ForegroundColor Yellow
    $backendCommand = "cd '$PSScriptRoot\backend'; `$env:PHP_CLI_SERVER_WORKERS = '8'; & '$phpCommand' artisan config:clear | Out-Null; & '$phpCommand' artisan cache:clear | Out-Null; Write-Host 'Backend starting (8 workers)...' -ForegroundColor Cyan; while (`$true) { & '$phpCommand' artisan serve --host 0.0.0.0 --port $backendPort --no-reload; Write-Host 'Backend crashed - restarting in 3s...' -ForegroundColor Red; Start-Sleep 3 }"
    $backend = Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCommand -PassThru
    Write-Host "Backend process started (PID: $($backend.Id))" -ForegroundColor Green
    Start-Sleep -Seconds 2
}

# Start Laravel Reverb WebSocket
$reverbPort = 8080
$reverbExisting = Get-ListeningProcess -Port $reverbPort
if ($reverbExisting) {
    Write-Host "[2/3] WebSocket port $reverbPort already in use by $($reverbExisting.ProcessName) (PID $($reverbExisting.ProcessId)). Reusing existing service." -ForegroundColor Yellow
}
else {
    Write-Host "[2/3] Starting Laravel Reverb WebSocket (ws://localhost:$reverbPort)..." -ForegroundColor Yellow
    $reverbCommand = "cd '$PSScriptRoot\backend'; Write-Host 'WebSocket server starting...' -ForegroundColor Cyan; while (`$true) { & '$phpCommand' artisan reverb:start --host 0.0.0.0 --port $reverbPort; Write-Host 'WebSocket crashed - restarting in 3s...' -ForegroundColor Red; Start-Sleep 3 }"
    $reverb = Start-Process powershell -ArgumentList "-NoExit", "-Command", $reverbCommand -PassThru
    Write-Host "WebSocket process started (PID: $($reverb.Id))" -ForegroundColor Green
    Start-Sleep -Seconds 1
}

# Start Next.js Frontend
$frontendExisting = Get-ListeningProcess -Port $frontendPort
if ($frontendExisting) {
    Write-Host "[3/3] Frontend port $frontendPort already in use by $($frontendExisting.ProcessName) (PID $($frontendExisting.ProcessId)). Reusing existing service." -ForegroundColor Yellow
}
else {
    Write-Host "[3/3] Starting Next.js Frontend (http://localhost:$frontendPort)..." -ForegroundColor Yellow
    $frontendCommand = "cd '$PSScriptRoot'; `$env:Path='C:\Program Files\nodejs;' + `$env:Path; `$env:PORT='$frontendPort'; `$env:HOSTNAME='0.0.0.0'; & '$npmCommand' run dev"
    $frontend = Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $frontendCommand -PassThru
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  All 3 servers are running!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Backend:   http://localhost:$backendPort/api" -ForegroundColor White
Write-Host "  WebSocket: ws://localhost:8080" -ForegroundColor White
Write-Host "  Frontend:  http://localhost:$frontendPort" -ForegroundColor White
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "Press Ctrl+C to stop this script (servers will keep running)" -ForegroundColor Gray
Write-Host "To stop servers, close their individual windows" -ForegroundColor Gray

# Keep script alive (only if -NoWait was not passed)
if (-not $NoWait) {
    try {
        while ($true) {
            Start-Sleep -Seconds 1
        }
    }
    finally {
        Write-Host "Script terminated" -ForegroundColor Red
    }
}
