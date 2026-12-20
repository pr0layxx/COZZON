# Run in a private local terminal with the intended backend .env already configured.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path -LiteralPath '.env')) {throw 'Configure .env first.'}
$env:BOOTSTRAP_EMAIL = (Read-Host 'New administrator email').Trim()
if (-not $env:BOOTSTRAP_EMAIL) {throw 'Email is required.'}
try {
    $password = Read-Host 'Unique password with at least 20 characters' -AsSecureString
    if ($password.Length -lt 20) {throw 'Password is too short.'}
    $env:BOOTSTRAP_PASSWORD = [Net.NetworkCredential]::new('', $password).Password
    node dist/seed.js
    if ($LASTEXITCODE -ne 0) {throw 'Administrator creation failed. Verify the database connection and that the email and bootstrap role are unused.'}
} finally {
    Remove-Item -LiteralPath Env:BOOTSTRAP_PASSWORD,Env:BOOTSTRAP_EMAIL -ErrorAction SilentlyContinue
    if ($password) { $password.Dispose() }
}
