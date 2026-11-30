@echo off
setlocal
where winget >nul 2>&1 || (echo Instale o Instalador de Aplicativo da Microsoft Store. & pause & exit /b 1)
where javac >nul 2>&1 || winget install --id Microsoft.OpenJDK.21 --exact
where node >nul 2>&1 || winget install --id OpenJS.NodeJS.LTS --exact
if not exist "%ProgramFiles%\PostgreSQL\18\bin\psql.exe" winget install --id PostgreSQL.PostgreSQL.18 --exact --interactive
echo Confira java -version e node --version em um novo terminal antes de configurar o banco.
pause
