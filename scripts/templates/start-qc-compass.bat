@echo off
setlocal
cd /d "%~dp0"

node --version >nul 2>&1
if errorlevel 1 (
  echo [QC Compass] Node.js 22 以降が必要です。
  echo https://nodejs.org/ から Node.js をインストールして、もう一度実行してください。
  pause
  exit /b 9
)

node server\serve-local.mjs %*
set "QC_COMPASS_EXIT=%ERRORLEVEL%"
if not "%QC_COMPASS_EXIT%"=="0" pause
exit /b %QC_COMPASS_EXIT%
