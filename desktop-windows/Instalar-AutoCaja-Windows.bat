@echo off
setlocal
title Instalar AutoCaja en Windows
echo ============================================
echo   AutoCaja - Acceso Directo como App Windows
echo ============================================
echo.
set "SERVER_URL=https://autos-rm47.github.io/autocaja/"
echo Conectando a: %SERVER_URL%

set "BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if "%BROWSER%"=="" if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if "%BROWSER%"=="" if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

if "%BROWSER%"=="" (
  start "" "%SERVER_URL%"
  exit /b 0
)

set "SHORTCUT=%USERPROFILE%\Desktop\AutoCaja.lnk"
powershell -NoProfile -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut('%SHORTCUT%'); $s.TargetPath='%BROWSER%'; $s.Arguments='--app=%SERVER_URL%'; $s.Save()"
echo.
echo Listo! Se creo el acceso directo "AutoCaja" en tu Escritorio.
start "" "%BROWSER%" --app=%SERVER_URL%
