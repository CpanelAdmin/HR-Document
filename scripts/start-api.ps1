$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$config = Get-Content (Join-Path $projectRoot '.local/development.json') -Raw | ConvertFrom-Json
$env:ConnectionStrings__Docflow = "Host=127.0.0.1;Port=55439;Database=docflow;Username=docflow;Password=$($config.DatabasePassword)"
$env:BootstrapAdmin__Email = $config.AdminEmail
$env:BootstrapAdmin__Password = $config.AdminPassword

$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project (Join-Path $projectRoot 'api/Docflow.Api.csproj') --no-launch-profile --urls http://127.0.0.1:5087
