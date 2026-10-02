@echo off
set "PATH=C:\php;C:\composer;%PATH%"
cd /d "%~dp0"
echo ============================================
echo   Starting Reverb WebSocket (Port 8080)
echo ============================================
php artisan reverb:start --host 0.0.0.0 --port 8080
