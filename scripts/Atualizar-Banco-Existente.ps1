$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$bin=Join-Path $env:ProgramFiles 'PostgreSQL\18\bin'
$cred=Read-Host 'Senha de postgres para backup e atualizacao do banco agrosense' -AsSecureString
try {
 $env:PGPASSWORD=[Net.NetworkCredential]::new('', $cred).Password
 $conn=@('-h','127.0.0.1','-U','postgres','-d','agrosense','-w')
 $backup=Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('AgroSense-backup-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.dump')
 & "$bin\pg_dump.exe" @conn -Fc -f $backup
 if($LASTEXITCODE){throw 'Backup falhou.'}
 $existe= & "$bin\psql.exe" @conn -Atc "SELECT to_regclass('public.categoria_maquina') IS NOT NULL"
 if($LASTEXITCODE){throw 'Consulta falhou.'}
 if ($existe -eq 'f') {
   & "$bin\psql.exe" @conn -v ON_ERROR_STOP=1 -f backend/sql/05_categorias.sql
   if($LASTEXITCODE){throw 'Migracao falhou.'}
 }
 & "$bin\psql.exe" @conn -v ON_ERROR_STOP=1 -f banco/limpar-inativas.sql
 if($LASTEXITCODE){throw 'Limpeza falhou.'}
 Write-Host "Backup em $backup"
} finally {Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue; $cred.Dispose()}
