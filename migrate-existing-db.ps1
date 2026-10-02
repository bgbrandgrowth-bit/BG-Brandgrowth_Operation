param(
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $root "backend"
$envPath = Join-Path $backendPath ".env"

Write-Host "BG Agency - Existing DB Migration" -ForegroundColor Cyan
Write-Host "Root:    $root"
Write-Host "Backend: $backendPath"
Write-Host ""

if (-not (Test-Path $backendPath)) {
    throw "Backend folder not found: $backendPath"
}

if (-not (Test-Path $envPath)) {
    throw "Missing backend/.env. Create it before running migrations."
}

Push-Location $backendPath
try {
    Write-Host "[1/4] Clearing Laravel config/cache..." -ForegroundColor Yellow
    php artisan config:clear | Out-Host
    php artisan cache:clear | Out-Host

    Write-Host "[2/4] Checking migration status..." -ForegroundColor Yellow
    php artisan migrate:status | Out-Host

    if ($DryRun) {
        Write-Host "[3/4] Dry-run mode: generating SQL with --pretend..." -ForegroundColor Yellow
        php artisan migrate --pretend | Out-Host
        Write-Host ""
        Write-Host "Dry-run completed. No DB changes were applied." -ForegroundColor Green
        return
    }

    Write-Host "[3/4] Running migrations safely on existing DB..." -ForegroundColor Yellow
    php artisan migrate --force | Out-Host

    Write-Host "[4/4] Seeder step disabled by design (no mock/new data)." -ForegroundColor DarkYellow

    Write-Host ""
    Write-Host "Migration finished successfully." -ForegroundColor Green
    Write-Host "Tip: Start servers with ./start-dev.ps1" -ForegroundColor Gray
}
finally {
    Pop-Location
}
