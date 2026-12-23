# ZOULA Creative Studio — Startup Script
# Run with: .\start-zoula.ps1

$ErrorActionPreference = "Continue"
$ZulaDir = $PSScriptRoot

Write-Host ""
Write-Host "  ====================================" -ForegroundColor Magenta
Write-Host "   ZOULA Creative Studio" -ForegroundColor White
Write-Host "  ====================================" -ForegroundColor Magenta
Write-Host ""

Set-Location $ZulaDir

# Pull latest
Write-Host "[1/4] Updating from GitHub..." -ForegroundColor Cyan
git pull origin main 2>$null

# Install deps
Write-Host "[2/4] Checking dependencies..." -ForegroundColor Cyan
pnpm install --frozen-lockfile 2>$null | Out-Null

# Build API
Write-Host "[3/4] Building API..." -ForegroundColor Cyan
pnpm --filter "@zula/api" build 2>$null | Out-Null

# Start API server
Write-Host "[4/4] Starting API server on :4100..." -ForegroundColor Cyan
$api = Start-Process powershell -ArgumentList "-NoExit -Command Set-Location '$ZulaDir\apps\api'; node dist/server.js" -PassThru -WindowStyle Normal

Start-Sleep -Seconds 3

# Start Web dev server
Write-Host "       Starting Web app on :5173..." -ForegroundColor Cyan
$web = Start-Process powershell -ArgumentList "-NoExit -Command Set-Location '$ZulaDir'; pnpm --filter '@zula/web' dev" -PassThru -WindowStyle Normal

Start-Sleep -Seconds 5

# Open browser
Write-Host ""
Write-Host "  ====================================" -ForegroundColor Green
Write-Host "   ZOULA is ready!" -ForegroundColor Green
Write-Host "   http://localhost:5173" -ForegroundColor White
Write-Host "  ====================================" -ForegroundColor Green
Write-Host ""

Start-Process "http://localhost:5173"

Write-Host "  Press Enter to stop all servers..." -ForegroundColor Yellow
Read-Host

Stop-Process -Id $api.Id -Force -ErrorAction SilentlyContinue
Stop-Process -Id $web.Id -Force -ErrorAction SilentlyContinue
Write-Host "  ZOULA stopped." -ForegroundColor Red
