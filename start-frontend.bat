@echo off
set "PATH=%LOCALAPPDATA%\Programs\nodejs;C:\Program Files\nodejs;%PATH%"
set PORT=5000
set HOSTNAME=0.0.0.0
set NODE_ENV=production
cd /d "%~dp0"
echo ============================================
echo   Starting Next.js Frontend (Port 5000 - Production)
echo ============================================
npm run start
