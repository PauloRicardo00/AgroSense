@echo off
setlocal
cd /d "%~dp0.."
if not defined AGROSENSE_DB_URL set "AGROSENSE_DB_URL=jdbc:postgresql://localhost:5432/agrosense_demo"
if not defined AGROSENSE_DB_USER set "AGROSENSE_DB_USER=agrosense_demo_app"
if not defined AGROSENSE_FRONT_PORT set "AGROSENSE_FRONT_PORT=5500"
if not defined AGROSENSE_FRONTEND_ORIGINS set "AGROSENSE_FRONTEND_ORIGINS=http://127.0.0.1:8080"
start "AgroSense backend" powershell -NoExit -ExecutionPolicy Bypass -File "%~dp0Rodar-Backend.ps1"
start "AgroSense frontend" powershell -NoExit -ExecutionPolicy Bypass -File "%~dp0..\frontend\iniciar-front.ps1"
