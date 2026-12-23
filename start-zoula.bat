@echo off
title ZOULA Creative Studio
color 0D

echo.
echo  ====================================
echo   ZOULA Creative Studio - Starting
echo  ====================================
echo.

cd /d "%~dp0"

REM Check if pnpm is installed
where pnpm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] pnpm not found. Install from https://pnpm.io
    pause
    exit /b 1
)

REM Pull latest code
echo [1/4] Updating from GitHub...
git pull origin main 2>nul

REM Install dependencies if needed
echo [2/4] Checking dependencies...
pnpm install --frozen-lockfile 2>nul

REM Build API if needed
echo [3/4] Building API...
pnpm --filter @zula/api build >nul 2>nul

REM Start API in background window
echo [4/4] Starting servers...
start "ZOULA API :4100" cmd /k "cd apps\api && node dist/server.js"
timeout /t 3 /nobreak >nul

REM Start Web in background window
start "ZOULA Web :5173" cmd /k "pnpm --filter @zula/web dev"
timeout /t 5 /nobreak >nul

REM Open browser
echo.
echo  ====================================
echo   Opening ZOULA at http://localhost:5173
echo  ====================================
echo.
start "" "http://localhost:5173"

echo.
echo  ZOULA is running!
echo  API:  http://localhost:4100
echo  App:  http://localhost:5173
echo.
echo  Close the two server windows to stop ZOULA.
echo.
pause
