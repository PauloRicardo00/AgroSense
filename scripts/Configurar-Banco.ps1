$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
function Read-Secret($prompt) {
    $value = Read-Host $prompt -AsSecureString
    try { return [Net.NetworkCredential]::new('', $value).Password } finally { $value.Dispose() }
}
$env:DEMO_POSTGRES_USER='postgres'
$env:DEMO_POSTGRES_PASSWORD=Read-Secret 'Senha do postgres'
$env:DEMO_APP_DB_PASSWORD=Read-Secret 'Crie a senha do banco AgroSense (15 a 128 caracteres)'
$env:DEMO_WEB_PASSWORD=Read-Secret 'Crie outra senha para gestor@agrosense.test (15 a 128 caracteres)'
$env:DEMO_TECNICO_PASSWORD=Read-Secret 'Senha de tecnico@agrosense.test (15 a 128 caracteres)'
$env:DEMO_OPERADOR_PASSWORD=Read-Secret 'Senha de operador@agrosense.test (15 a 128 caracteres)'
& java -cp 'banco/lib/*' banco/PrepararBanco.java 5432 (Resolve-Path banco).Path
exit $LASTEXITCODE
