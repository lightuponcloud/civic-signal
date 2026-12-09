@echo off
rem Starts a local web server for the site (needs only Windows PowerShell) and opens it in your browser.
rem Close this window to stop the server.
cd /d "%~dp0"
start "" http://127.0.0.1:8000/
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8000
