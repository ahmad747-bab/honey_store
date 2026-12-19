@echo off
rem ============================================================
rem  Esraa Royal Honey - start the local site + the ngrok tunnel
rem  Site  : http://127.0.0.1:8000   (Apache from Laragon, port 8000)
rem  Tunnel: https://chuck-rind-golf.ngrok-free.dev
rem  Note : Laragon "Start All" also serves port 8000 (same config),
rem         so use either this file OR Laragon's Start button, not both.
rem ============================================================

set APACHE=C:\laragon\bin\apache\httpd-2.4.69-261002-Win64-VS18\bin\httpd.exe
set NGROK=C:\laragon\bin\ngrok\ngrok.exe

tasklist /FI "IMAGENAME eq httpd.exe" | find /I "httpd.exe" >nul
if errorlevel 1 (
    echo Starting Apache on port 8000 ...
    start "Honey - Apache" /min "%APACHE%"
) else (
    echo Apache is already running.
)

tasklist /FI "IMAGENAME eq ngrok.exe" | find /I "ngrok.exe" >nul
if errorlevel 1 (
    echo Starting the ngrok tunnel ...
    start "Honey - ngrok" /min "%NGROK%" http 8000
) else (
    echo ngrok is already running.
)

echo.
echo   Site  : http://127.0.0.1:8000
echo   Tunnel: https://chuck-rind-golf.ngrok-free.dev
echo.
timeout /t 4 >nul
start "" http://127.0.0.1:8000
