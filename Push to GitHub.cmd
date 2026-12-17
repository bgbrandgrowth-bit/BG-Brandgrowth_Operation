@echo off
cd /d "%~dp0"
title Push to GitHub - BG Operation
echo ============================================================
echo   Pushing BG Operation to GitHub...
echo   Repository: https://github.com/bgbrandgrowth-bit/BG-Operation-system-.git
echo ============================================================
echo.
echo If a browser window appears, click "Authorize Git Credential Manager".
echo.
git push -u github main
echo.
if %errorlevel% equ 0 (
    echo [SUCCESS] Code pushed successfully to GitHub!
) else (
    echo [ERROR] Push failed. Check the error message above.
)
echo.
pause

