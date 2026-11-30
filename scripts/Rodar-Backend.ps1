$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath (Join-Path $root 'backend')
$cred=Read-Host "Senha PostgreSQL de $env:AGROSENSE_DB_USER" -AsSecureString
try {
 $env:AGROSENSE_DB_PASSWORD=[Net.NetworkCredential]::new('', $cred).Password
 if (Test-Path -LiteralPath '.\agrosense.jar') {
  & java -jar .\agrosense.jar
 } else {
  & .\mvnw.cmd spring-boot:run
 }
 exit $LASTEXITCODE
} finally {Remove-Item Env:AGROSENSE_DB_PASSWORD -ErrorAction SilentlyContinue; $cred.Dispose()}
