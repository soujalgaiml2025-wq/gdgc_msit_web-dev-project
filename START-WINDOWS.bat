@echo off
title GDGC MSIT - Server
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo.
    echo  [X] Node.js is NOT installed / not found on this PC.
    echo.
    echo  Fix:
    echo    1. Download the LTS installer from https://nodejs.org
    echo    2. Run it and keep the default options ^("Add to PATH" checked^)
    echo    3. CLOSE this window completely, then double-click this file again.
    echo.
    echo  Tip: or run in PowerShell:  winget install OpenJS.NodeJS.LTS
    echo.
    pause
    exit /b
)

for /f "tokens=*" %%v in ('node -v') do echo  Node version: %%v
echo  Starting GDGC MSIT server...
echo  Keep the server window OPEN while using the site. Close it to stop.
echo.

start "GDGC MSIT Server - keep this open" cmd /k node server.js
timeout /t 3 /nobreak >nul
start "" http://localhost:3000

echo  Browser opened at http://localhost:3000
echo  You can close THIS window now - leave the server window running.
timeout /t 5 /nobreak >nul
