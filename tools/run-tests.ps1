# Headless-browser test runner for Windows. No Node.js, no Python: uses the built-in PowerShell server (tools\serve.ps1) and Chrome/Edge.
# Usage: powershell -ExecutionPolicy Bypass -File tools\run-tests.ps1  [-Chrome "C:\path\chrome.exe"] [-Port 8765]
param(
  [string]$Chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe',
  [int]$Port = 8765
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$server = Start-Process -FilePath powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'serve.ps1'), '-Port', $Port -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 2
$status = 0
try {
  foreach ($page in 'tests/run.html', 'tests/app.html') {
    $profile = Join-Path $env:TEMP ("cs-tests-" + [guid]::NewGuid())
    $out = Join-Path $env:TEMP ("cs-out-" + [guid]::NewGuid() + '.html')
    Start-Process -FilePath $Chrome -ArgumentList '--headless=new', '--disable-gpu', '--no-sandbox', '--virtual-time-budget=300000', "--user-data-dir=$profile", '--dump-dom', "http://127.0.0.1:$Port/$page" -RedirectStandardOutput $out -RedirectStandardError "$out.err" -Wait -NoNewWindow
    $dom = Get-Content $out -Raw -Encoding UTF8
    $m = [regex]::Match($dom, 'RESULT total=\d+ passed=\d+ failed=\d+')
    if ($m.Success) { "$page : $($m.Value)" } else { "$page : NO RESULT (page did not finish)"; $status = 1 }
    foreach ($f in [regex]::Matches($dom, '<li class="fail">(.*?)</li>', 'Singleline')) { '  ' + [System.Net.WebUtility]::HtmlDecode($f.Groups[1].Value) }
    if ($m.Success -and $m.Value -notmatch 'failed=0') { $status = 1 }
    Remove-Item $out, "$out.err" -ErrorAction SilentlyContinue
    Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue
  }
} finally { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
exit $status

