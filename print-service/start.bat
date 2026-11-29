@echo off
title Dryclean Print Service
echo Starting Dryclean Print Service on port 9100...
echo.
if exist "%~dp0dist\PrintService.exe" (
  "%~dp0dist\PrintService.exe"
) else (
  where node >nul 2>&1
  if %errorlevel% equ 0 (
    node "%~dp0server.js"
  ) else (
    echo ERROR: Node.js not found and PrintService.exe is missing.
    echo Please install Node.js from https://nodejs.org or place PrintService.exe in dist\
  )
)
pause
