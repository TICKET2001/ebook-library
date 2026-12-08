@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
set "START_EXIT=%ERRORLEVEL%"
if errorlevel 1 pause
exit /b %START_EXIT%
