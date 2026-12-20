$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path -LiteralPath '.env')) { throw 'Configure the backend .env first.' }
$key = (Read-Host 'Razorpay TEST Key ID (rzp_test_...)').Trim()
if ($key -notmatch '^rzp_test_[a-zA-Z0-9]+$') { throw 'A Razorpay test key is required.' }
$secure = Read-Host 'Razorpay test Key Secret' -AsSecureString
try {
    $secret = [Net.NetworkCredential]::new('', $secure).Password
    if ($secret -notmatch '^[a-zA-Z0-9]+$') { throw 'Invalid key secret format.' }
    $auth = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($key + ':' + $secret))
    try {
        Invoke-RestMethod -Uri 'https://api.razorpay.com/v1/orders?count=1' -Headers @{Authorization="Basic $auth"} -TimeoutSec 20 | Out-Null
    } catch {
        throw 'Razorpay could not validate these test credentials. Check the key pair and network connection.'
    }
    function Set-CozznoEnvValue([string]$Path,[string]$Name,[string]$Value) {
        $file = [IO.Path]::GetFullPath((Join-Path $PWD.Path $Path))
        $contents = if (Test-Path -LiteralPath $file) { [IO.File]::ReadAllText($file) } else { '' }
        $pattern = '(?m)^' + [regex]::Escape($Name) + '=.*$'
        if ([regex]::IsMatch($contents,$pattern)) {
            $contents = [regex]::Replace($contents,$pattern,($Name + '=' + $Value))
        } else {
            $contents = $contents.TrimEnd() + "`r`n" + $Name + '=' + $Value + "`r`n"
        }
        [IO.File]::WriteAllText($file,$contents)
    }
    Set-CozznoEnvValue '.env' 'RAZORPAY_KEY' $key
    Set-CozznoEnvValue '.env' 'RAZORPAY_SECRET' $secret
    Set-CozznoEnvValue 'frontend/.env' 'VITE_RAZORPAY_KEY_ID' $key
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
    npm.cmd --prefix frontend run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
    Write-Host 'Test credentials validated and saved. Restart the local API and frontend to use them.'
} finally {
    $secret = $null
    $auth = $null
    $secure.Dispose()
}
