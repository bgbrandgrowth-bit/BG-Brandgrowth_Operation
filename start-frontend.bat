@echo off
set "PATH=%LOCALAPPDATA%\Programs\nodejs;C:\Program Files\nodejs;%PATH%"
set PORT=5000
set HOSTNAME=0.0.0.0
set NODE_ENV=production
cd /d "%~dp0"

REM Free port 5000 from any orphan process
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo ============================================
echo   Starting Next.js Frontend (Port 5000 - Production)
echo ============================================
node "%~dp0node_modules\next\dist\bin\next" start -p 5000 -H 0.0.0.0
