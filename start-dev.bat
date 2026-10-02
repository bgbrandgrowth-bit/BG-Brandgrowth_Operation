@echo off
setlocal enabledelayedexpansion
echo Starting BG Agency Development Servers...
echo (Laravel + Reverb WebSocket + Next.js)
echo.

REM Detect PHP location (Check PATH first, then XAMPP)
set PHP_CMD=php
where /q php
if %errorlevel% equ 0 (
    set PHP_CMD=php
) else if exist "F:\xampp\php\php.exe" (
    set PHP_CMD=F:\xampp\php\php.exe
) else if exist "C:\xampp\php\php.exe" (
    set PHP_CMD=C:\xampp\php\php.exe
) else (
    echo ERROR: PHP executable not found in PATH or XAMPP.
    echo Please install PHP 8.2+ or update the PHP path in this script.
    pause
    exit /b 1
)

REM Load ports from .env.local or use defaults
set FRONTEND_PORT=5000
set BACKEND_PORT=7000
set APP_NAME=BG Agency

if exist ".env.local" (
    for /f "usebackq tokens=1,2 delims==" %%a in (".env.local") do (
        if "%%a"=="PORT" set FRONTEND_PORT=%%b
        if "%%a"=="BACKEND_PORT" set BACKEND_PORT=%%b
    )
    echo Using ports from .env.local: Frontend=%FRONTEND_PORT%, Backend=%BACKEND_PORT%
) else (
    echo Using default ports: Frontend=%FRONTEND_PORT%, Backend=%BACKEND_PORT%
)

REM Read APP_NAME from backend/.env
if exist "backend\.env" (
    for /f "usebackq tokens=1,* delims==" %%a in ("backend\.env") do (
        if "%%a"=="APP_NAME" set APP_NAME=%%b
    )
)
REM Strip surrounding quotes if present
set APP_NAME=%APP_NAME:"=%
echo.

for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr "IPv4" ^| findstr /v "169.254"') do (
    set "LAN_IP=%%a"
    set "LAN_IP=!LAN_IP: =!"
    goto :ip_done
)
:ip_done
if not "%LAN_IP%"=="" (
	echo LAN IP detected: %LAN_IP%
	echo Team URLs: http://%LAN_IP%:%FRONTEND_PORT%  ^|  http://%LAN_IP%:%BACKEND_PORT%/api
	echo.
)

REM Keep backend/.env network-related values in sync on each startup
if exist "backend\.env" (
    if not "!LAN_IP!"=="" (
        set "APP_URL=http://!LAN_IP!:%BACKEND_PORT%"
        set "STATEFUL_DOMAINS=localhost:%FRONTEND_PORT%,127.0.0.1:%FRONTEND_PORT%,!LAN_IP!:%FRONTEND_PORT%"
    ) else (
        set "APP_URL=http://localhost:%BACKEND_PORT%"
        set "STATEFUL_DOMAINS=localhost:%FRONTEND_PORT%,127.0.0.1:%FRONTEND_PORT%"
    )

    powershell -NoProfile -ExecutionPolicy Bypass -Command "$path='backend/.env'; $app='!APP_URL!'; $stateful='!STATEFUL_DOMAINS!'; $lines=Get-Content -Path $path; $hasApp=$false; $hasSanctum=$false; $updated=$lines | ForEach-Object { if ($_ -match '^APP_URL=') { $hasApp=$true; 'APP_URL=' + $app } elseif ($_ -match '^SANCTUM_STATEFUL_DOMAINS=') { $hasSanctum=$true; 'SANCTUM_STATEFUL_DOMAINS=' + $stateful } else { $_ } }; if (-not $hasApp) { $updated += 'APP_URL=' + $app }; if (-not $hasSanctum) { $updated += 'SANCTUM_STATEFUL_DOMAINS=' + $stateful }; Set-Content -Path $path -Value $updated -Encoding UTF8"
    echo Updated backend/.env APP_URL and SANCTUM_STATEFUL_DOMAINS for current network.
    echo.
)

REM Start Laravel Backend in new window
echo [1/3] Starting Laravel Backend (http://localhost:%BACKEND_PORT%)...
start "%APP_NAME% - Backend :%BACKEND_PORT%" /D "%~dp0backend" cmd /k "set PHP_CLI_SERVER_WORKERS=8 && "%PHP_CMD%" artisan config:clear >nul 2>&1 && "%PHP_CMD%" artisan cache:clear >nul 2>&1 && "%PHP_CMD%" artisan serve --host 0.0.0.0 --port %BACKEND_PORT% --no-reload"

REM Wait 2 seconds for backend to start
ping 127.0.0.1 -n 3 > nul

REM Start Laravel Reverb WebSocket server in new window
echo [2/3] Starting Reverb WebSocket (ws://localhost:8080)...
start "%APP_NAME% - WebSocket :8080" /D "%~dp0backend" cmd /k ""%PHP_CMD%" artisan reverb:start --host=0.0.0.0 --port=8080"

REM Wait 1 second for Reverb to start
ping 127.0.0.1 -n 2 > nul

REM Start Next.js Frontend in new window
echo [3/3] Starting Next.js Frontend (http://localhost:%FRONTEND_PORT%)...
start "%APP_NAME% - Frontend :%FRONTEND_PORT%" /D "%~dp0" cmd /k "set PORT=%FRONTEND_PORT% && set HOSTNAME=0.0.0.0 && npm run dev"

echo.
echo ============================================
echo   All 3 servers are starting!
echo ============================================
echo   Backend:   http://localhost:%BACKEND_PORT%/api
echo   WebSocket: ws://localhost:8080
echo   Frontend:  http://localhost:%FRONTEND_PORT%
echo.
if not "%LAN_IP%"=="" (
   echo   LAN Backend:   http://%LAN_IP%:%BACKEND_PORT%/api
   echo   LAN WebSocket: ws://%LAN_IP%:8080
   echo   LAN Frontend:  http://%LAN_IP%:%FRONTEND_PORT%
)
echo ============================================
echo.
echo Press any key to close this window...
pause > nul
