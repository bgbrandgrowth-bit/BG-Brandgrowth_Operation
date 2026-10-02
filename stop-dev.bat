@echo off
echo Stopping BG Agency Development Servers...
echo.

REM Kill PHP artisan processes
echo Stopping Laravel Backend...
taskkill /F /IM php.exe /T 2>nul
if %errorlevel% equ 0 (
    echo Laravel Backend stopped
) else (
    echo No Laravel Backend process found
)

REM Kill Node.js processes
echo Stopping Next.js Frontend...
taskkill /F /IM node.exe /T 2>nul
if %errorlevel% equ 0 (
    echo Next.js Frontend stopped
) else (
    echo No Next.js Frontend process found
)

echo.
echo All development servers stopped!
echo.
pause
