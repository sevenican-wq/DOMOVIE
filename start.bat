@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting Cinema12 Server...
node server.js
pause
