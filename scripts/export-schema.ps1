param([string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$config = Get-Content -LiteralPath (Join-Path $projectRoot '.local/development.json') -Raw | ConvertFrom-Json
$sqlDirectory = Join-Path $projectRoot 'database'
New-Item -ItemType Directory -Force $sqlDirectory | Out-Null
$tempFile = Join-Path $projectRoot '.local/schema-export.sql'
$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $config.DatabasePassword
    & (Join-Path $PostgresBin 'pg_dump.exe') -h 127.0.0.1 -p 55439 -U docflow -d docflow --schema-only --no-owner --no-privileges --no-comments --file=$tempFile
    if ($LASTEXITCODE -ne 0) { throw 'Schema export failed' }
    # Remove psql-only random restriction markers to support SQL editors as well.
    $sql = Get-Content -LiteralPath $tempFile | Where-Object { $_ -notmatch '^\\(un)?restrict\s' }
    $header = '-- Docflow schema for an EMPTY PostgreSQL database. Contains no employee data, passwords or template files.'
    @($header, '-- Apply this file before 002_reference_data.sql.', '') + $sql | Set-Content -LiteralPath (Join-Path $sqlDirectory '001_schema.sql') -Encoding utf8
    Write-Output 'Saved database/001_schema.sql'
} finally {
    $env:PGPASSWORD = $previousPassword
    if (Test-Path -LiteralPath $tempFile) { Remove-Item -LiteralPath $tempFile }
}
