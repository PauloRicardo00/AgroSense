@echo off
setlocal
set "AGROSENSE_DB_USER=agrosense"
set "AGROSENSE_DB_URL=jdbc:postgresql://localhost:5432/agrosense"
call "%~dp0Iniciar-AgroSense.cmd"
