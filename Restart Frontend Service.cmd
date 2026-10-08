@echo off
setlocal
cd /d "%~dp0"

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Administrator privileges required. Requesting elevation...
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
  exit /b
)

echo ============================================================
echo   Restarting BG Operation Frontend Service...
echo ============================================================
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Restart-Service BGOperationFrontend -Force"
echo.
echo Done! Frontend service restarted.
timeout /t 3
