@echo off
set "PATH=C:\php;C:\composer;C:\Program Files\MySQL\MySQL Server 26.7\bin;%PATH%"
set PHP_CLI_SERVER_WORKERS=8
cd /d "%~dp0"

REM Free port 7000 from any orphan process
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":7000" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo ============================================
echo   Starting Laravel Backend (Port 7000, 8 Workers)
echo ============================================
php artisan config:clear
php artisan cache:clear
php artisan serve --host 0.0.0.0 --port 7000 --no-reload
