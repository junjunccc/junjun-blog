@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [JUNJUN // ARCHIVE] 正在启动本地写作环境...
start "" "http://localhost:5173/"
pnpm dev --port 5173
pause
