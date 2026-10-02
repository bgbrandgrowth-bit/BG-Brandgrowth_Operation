@echo off
setlocal
title Uninstall BG Operation Windows Services
cd /d "%~dp0"

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo ============================================================
  echo   Administrator privileges required. Requesting elevation...
  echo ============================================================
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
  exit /b
)

echo ============================================================
echo   Uninstalling BG Operation Windows Services
echo ============================================================
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" uninstall

echo.
echo Press any key to close this window...
pause >nul
exit /b
