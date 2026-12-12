param([string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$localDir = Join-Path $projectRoot '.local'
$dataDir = Join-Path $localDir 'postgres'
New-Item -ItemType Directory -Force $localDir | Out-Null
$configPath = Join-Path $localDir 'development.json'
if (!(Test-Path -LiteralPath $configPath)) {
    $bytes = [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
    $config = @{ DatabasePassword = [Convert]::ToHexString($bytes); AdminEmail = 'admin@docflow.local'; AdminPassword = 'Df!' + [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(16)) + 'a' }
    $config | ConvertTo-Json | Set-Content -LiteralPath $configPath
}
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
if (!(Test-Path -LiteralPath (Join-Path $dataDir 'PG_VERSION'))) {
    $passwordFile = Join-Path $localDir 'pg-init-password'
    try {
        Set-Content -LiteralPath $passwordFile -Value $config.DatabasePassword -NoNewline
        & (Join-Path $PostgresBin 'initdb.exe') -D $dataDir -U docflow --encoding=UTF8 --locale=C --auth=scram-sha-256 --pwfile=$passwordFile
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed' }
        Add-Content -LiteralPath (Join-Path $dataDir 'postgresql.conf') -Value "`nlisten_addresses = '127.0.0.1'`nport = 55439"
    } finally { if (Test-Path -LiteralPath $passwordFile) { Remove-Item -LiteralPath $passwordFile } }
}
& (Join-Path $PostgresBin 'pg_ctl.exe') -D $dataDir status *> $null
if ($LASTEXITCODE -ne 0) {
    $pg = Start-Process -FilePath (Join-Path $PostgresBin 'pg_ctl.exe') -ArgumentList @('-D', ('"' + $dataDir + '"'), '-l', ('"' + (Join-Path $localDir 'postgres.log') + '"'), '-w', 'start') -WindowStyle Hidden -PassThru
    $pg.WaitForExit()
    if ($pg.ExitCode -ne 0) { throw 'Could not start project PostgreSQL; see .local/postgres.log' }
}
$env:PGPASSWORD = $config.DatabasePassword
try {
    $exists = & (Join-Path $PostgresBin 'psql.exe') -h 127.0.0.1 -p 55439 -U docflow -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='docflow'"
    if ($exists -ne '1') { & (Join-Path $PostgresBin 'createdb.exe') -h 127.0.0.1 -p 55439 -U docflow docflow }
} finally { Remove-Item Env:PGPASSWORD }
Write-Output 'Project PostgreSQL ready on 127.0.0.1:55439'
