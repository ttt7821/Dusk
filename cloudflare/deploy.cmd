@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS and try again.
  exit /b 1
)
if not exist "node_modules\.bin\cf.cmd" call npm.cmd ci
if errorlevel 1 exit /b 1
if not defined CLOUDFLARE_API_TOKEN call node_modules\.bin\cf.cmd auth login
if errorlevel 1 exit /b 1
call npm.cmd run deploy
exit /b %errorlevel%
