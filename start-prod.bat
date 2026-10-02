@echo off
setlocal
echo Starting BG Agency Production Servers...
echo.

REM ── Resolve PHP executable (PATH or common XAMPP locations) ───────────────
set "PHP_CMD=php"
where /q php
if %errorlevel% neq 0 (
    if exist "F:\xampp\php\php.exe" set "PHP_CMD=F:\xampp\php\php.exe"
    if exist "C:\xampp\php\php.exe" set "PHP_CMD=C:\xampp\php\php.exe"
)

REM ── Resolve npm executable robustly ────────────────────────────────────────
set "NPM_CMD=npm"
if exist "C:\Program Files\nodejs\npm.cmd" set "NPM_CMD=C:\Program Files\nodejs\npm.cmd"

REM ── Preflight checks (fail fast with clear messages) ──────────────────────
if not exist "%~dp0backend\artisan" (
  echo [ERROR] Cannot find backend\artisan. Run this script from the project root.
  echo.
  pause > nul
  exit /b 1
)

set "PHP_OK="
if exist "%PHP_CMD%" set "PHP_OK=1"
if not defined PHP_OK (
  where /q "%PHP_CMD%" && set "PHP_OK=1"
)
if not defined PHP_OK (
  echo [ERROR] PHP executable not found.
  echo Checked: "%PHP_CMD%" and PATH.
  echo Install PHP or update PHP_CMD in this script.
  echo.
  pause > nul
  exit /b 1
)

set "NPM_OK="
if exist "%NPM_CMD%" set "NPM_OK=1"
if not defined NPM_OK (
  where /q "%NPM_CMD%" && set "NPM_OK=1"
)
if not defined NPM_OK (
  echo [ERROR] npm executable not found.
  echo Checked: "%NPM_CMD%" and PATH.
  echo Install Node.js or update NPM_CMD in this script.
  echo.
  pause > nul
  exit /b 1
)

REM ── Detect local network IP dynamically ─────────────────────────────────────
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /R /C:"IPv4 Address"') do (
  set LOCAL_IP=%%A
  goto :ip_found
)
:ip_found
REM Trim leading space from IP
set LOCAL_IP=%LOCAL_IP: =%

REM ── Ports ───────────────────────────────────────────────────────────────────
set BACKEND_PORT=7000
set FRONTEND_PORT=5000

if exist ".env.local" (
    for /f "usebackq tokens=1,2 delims==" %%a in (".env.local") do (
        if "%%a"=="PORT" set FRONTEND_PORT=%%b
        if "%%a"=="BACKEND_PORT" set BACKEND_PORT=%%b
    )
    echo Using ports from .env.local: Frontend=%FRONTEND_PORT%, Backend=%BACKEND_PORT%
) else (
    echo Using default ports: Frontend=%FRONTEND_PORT%, Backend=%BACKEND_PORT%
)
echo.

REM ── Keep backend auth/network env in sync ──────────────────────────────────
if exist "backend\.env" (
  if not "%LOCAL_IP%"=="" (
    set "APP_URL=http://%LOCAL_IP%:%BACKEND_PORT%"
    set "STATEFUL_DOMAINS=localhost:%FRONTEND_PORT%,127.0.0.1:%FRONTEND_PORT%,%LOCAL_IP%:%FRONTEND_PORT%"
  ) else (
    set "APP_URL=http://localhost:%BACKEND_PORT%"
    set "STATEFUL_DOMAINS=localhost:%FRONTEND_PORT%,127.0.0.1:%FRONTEND_PORT%"
  )

  powershell -NoProfile -ExecutionPolicy Bypass -Command "$path='backend/.env'; $app='%APP_URL%'; $stateful='%STATEFUL_DOMAINS%'; $lines=Get-Content -Path $path; $hasApp=$false; $hasSanctum=$false; $updated=$lines | ForEach-Object { if ($_ -match '^APP_URL=') { $hasApp=$true; 'APP_URL=' + $app } elseif ($_ -match '^SANCTUM_STATEFUL_DOMAINS=') { $hasSanctum=$true; 'SANCTUM_STATEFUL_DOMAINS=' + $stateful } else { $_ } }; if (-not $hasApp) { $updated += 'APP_URL=' + $app }; if (-not $hasSanctum) { $updated += 'SANCTUM_STATEFUL_DOMAINS=' + $stateful }; Set-Content -Path $path -Value $updated -Encoding UTF8"
  echo Updated backend/.env APP_URL and SANCTUM_STATEFUL_DOMAINS for current network.
  echo.
)

REM ── Terminate any stale processes listening on ports 5000, 7000, 8080 ─────────
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort %FRONTEND_PORT%, %BACKEND_PORT%, 8080 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force }"
echo Cleared any existing processes on ports %FRONTEND_PORT%, %BACKEND_PORT%, 8080.
echo.

REM ── [1/4] Start Laravel Backend ─────────────────────────────────────────────
echo [1/4] Starting Laravel Backend (port %BACKEND_PORT%)...
pushd "%~dp0backend"
"%PHP_CMD%" artisan config:clear >nul 2>&1
"%PHP_CMD%" artisan cache:clear >nul 2>&1
popd
start "Laravel Backend" /D "%~dp0backend" cmd /k "set PHP_CLI_SERVER_WORKERS=8 && "%PHP_CMD%" artisan serve --host=0.0.0.0 --port=%BACKEND_PORT% --no-reload"

REM Wait for backend to initialise
ping 127.0.0.1 -n 3 > nul

REM ── [2/4] Start Laravel Reverb WebSocket ──────────────────────────────────
echo [2/4] Starting Reverb WebSocket (port 8080)...
start "Laravel Reverb WebSocket" /D "%~dp0backend" cmd /k ""%PHP_CMD%" artisan reverb:start --host=0.0.0.0 --port=8080"

REM ── [3/4] Build Next.js Frontend ────────────────────────────────────────────
echo [3/4] Building Next.js Frontend...
set NODE_ENV=production
set BACKEND_PORT=%BACKEND_PORT%
set PORT=%FRONTEND_PORT%

call "%NPM_CMD%" run build
if errorlevel 1 (
  echo.
  echo Next.js build failed. Check the errors above.
  echo.
  pause > nul
  exit /b 1
)

REM ── [4/4] Start Next.js Frontend ────────────────────────────────────────────
echo [4/4] Starting Next.js Frontend (port %FRONTEND_PORT%)...
start "Next.js Frontend" /D "%~dp0" "%NPM_CMD%" run start

echo.
echo ============================================
echo   Production servers are running!
echo ============================================
echo   Backend  (localhost)  : http://localhost:%BACKEND_PORT%/api
echo   Backend  (network)    : http://%LOCAL_IP%:%BACKEND_PORT%/api
echo   Frontend (localhost)  : http://localhost:%FRONTEND_PORT%
echo   Frontend (network)    : http://%LOCAL_IP%:%FRONTEND_PORT%
echo ============================================
echo.
echo Press any key to close this window...
pause > nul
