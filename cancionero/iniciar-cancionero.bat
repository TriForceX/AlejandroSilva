@echo off
title Cancionero
cd /d "%~dp0"
where powershell.exe >nul 2>nul
if %errorlevel%==0 (
  start "Servidor Cancionero" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor-local.ps1"
  timeout /t 2 /nobreak >nul
  start "Cancionero" http://localhost:8000
  exit /b
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "Servidor Cancionero" py -m http.server 8000 --bind 127.0.0.1
  timeout /t 2 /nobreak >nul
  start "Cancionero" http://localhost:8000
  exit /b
)
echo No se encontro PowerShell ni Python para iniciar el servidor local.
pause
