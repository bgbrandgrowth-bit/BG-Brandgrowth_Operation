@echo off
setlocal enabledelayedexpansion
title BG Operation - Windows Services Control Panel
cd /d "%~dp0"

:menu
cls
echo ============================================================
echo      BG Operation System â€” Windows Services Manager
echo ============================================================
echo   1. View Services Status ^& Network Health
echo   2. Install ^& Start Services (Automatic Boot Startup)
echo   3. Start Services
echo   4. Stop Services
echo   5. Restart Services
echo   6. Uninstall Services
echo   Q. Exit
echo ============================================================
set /p choice="Select an option [1-6, Q]: "

if /i "%choice%"=="1" goto :status
if /i "%choice%"=="2" goto :install
if /i "%choice%"=="3" goto :start
if /i "%choice%"=="4" goto :stop
if /i "%choice%"=="5" goto :restart
if /i "%choice%"=="6" goto :uninstall
if /i "%choice%"=="q" exit /b 0
goto :menu

:check_admin
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Administrator privileges required. Requesting elevation...
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd -ArgumentList '/c \"\"%~f0\"\"' -Verb RunAs"
  exit /b 1
)
exit /b 0

:status
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" status
echo.
pause
goto :menu

:install
call :check_admin
if errorlevel 1 exit /b
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" install
echo.
pause
goto :menu

:start
call :check_admin
if errorlevel 1 exit /b
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" start
echo.
pause
goto :menu

:stop
call :check_admin
if errorlevel 1 exit /b
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" stop
echo.
pause
goto :menu

:restart
call :check_admin
if errorlevel 1 exit /b
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" restart
echo.
pause
goto :menu

:uninstall
call :check_admin
if errorlevel 1 exit /b
cls
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\service\service-manager.ps1" uninstall
echo.
pause
goto :menu
