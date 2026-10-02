@echo off
setlocal
title Install BG Operation Windows Services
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
echo   Installing BG Operation Windows Services
echo ============================================================
echo.

set "PATH=C:\php;C:\composer;%LOCALAPPDATA%\Programs\nodejs;C:\Program Files\nodejs;%ProgramFiles%\MySQL\MySQL Server 26.7\bin;%ProgramFiles%\Git\cmd;%PATH%"

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" install

echo.
echo Press any key to close this installer...
pause >nul
exit /b
