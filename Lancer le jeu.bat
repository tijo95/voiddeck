@echo off
cd /d %~dp0
start "VOIDDECK - Serveur local" cmd /k python -m http.server 8124
timeout /t 1 >nul
start "" http://127.0.0.1:8124/index.html
