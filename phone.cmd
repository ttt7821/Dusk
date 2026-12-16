@echo off
cd /d "%~dp0"
set /p "DUSK_LAN_IP=PC private IPv4 address: "
node server.mjs
pause
