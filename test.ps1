# Offline check of Debaite: JavaScript and PHP syntax, then the tests (same checks as CI). Exit 0 when everything passes.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$failed = 0

node --check script.js
if ($LASTEXITCODE -ne 0) { $failed++ }

Get-ChildItem api -Recurse -Filter *.php | ForEach-Object {
    php -l $_.FullName | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Host "PHP syntax error: $($_.FullName)"; $failed++ }
}

# PHP for Windows ships without a php.ini, so without mbstring nor curl: a temporary one loads them for the tests.
if ($IsWindows -and (php -m) -notcontains 'mbstring') {
    $ini = Join-Path ([IO.Path]::GetTempPath()) 'debaite-test-php'
    [IO.Directory]::CreateDirectory($ini) | Out-Null
    $ext = Join-Path (Split-Path (php -r 'echo PHP_BINARY;')) 'ext'
    Set-Content -LiteralPath (Join-Path $ini 'php.ini') "extension_dir=`"$ext`"", 'extension=mbstring', 'extension=curl', 'extension=openssl'
    $env:PHPRC = $ini
}
$env:PYTHONDONTWRITEBYTECODE = '1'
python -m unittest discover -s tests
if ($LASTEXITCODE -ne 0) { $failed++ }

if ($failed) { Write-Host "test.ps1: $failed failure(s)"; exit 1 }
Write-Host 'test.ps1: OK (JavaScript and PHP syntax, tests)'
