# Rebuilds tests/fixtures/published/ from data/reviewed/ by running tools/publish.html in headless Chrome. No Node.js, no Python.
# Usage: powershell -ExecutionPolicy Bypass -File tools\publish.ps1 [-Now 2026-12-08T09:00:00Z] [-Chrome path] [-Port 8766]
# Prints the publication report (withheld records and why). Commit the changed files under tests/fixtures/published/ afterwards.
param(
  [string]$Now = ([DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')),
  [string]$Chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe',
  [int]$Port = 8766
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$server = Start-Process -FilePath powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'serve.ps1'), '-Port', $Port -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 2
$profile = Join-Path $env:TEMP ("cs-pub-" + [guid]::NewGuid())
$out = Join-Path $env:TEMP ("cs-pub-" + [guid]::NewGuid() + '.html')
try {
  Start-Process -FilePath $Chrome -ArgumentList '--headless=new', '--disable-gpu', '--no-sandbox', '--virtual-time-budget=60000', "--user-data-dir=$profile", '--dump-dom', "http://127.0.0.1:$Port/tools/publish.html?auto=1&now=$Now" -RedirectStandardOutput $out -RedirectStandardError "$out.err" -Wait -NoNewWindow
  $dom = Get-Content $out -Raw -Encoding UTF8
  $m = [regex]::Match($dom, '<textarea[^>]*id="out"[^>]*>(.*?)</textarea>', 'Singleline')
  if (-not $m.Success) { throw 'The publisher page did not produce output.' }
  $result = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value) | ConvertFrom-Json
  if (-not $result.ok) { throw "Publish failed: $($result.error)" }
  $dir = Join-Path $root 'tests\fixtures\published'
  New-Item -ItemType Directory -Force $dir | Out-Null
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  foreach ($p in $result.files.PSObject.Properties) { [IO.File]::WriteAllText((Join-Path $dir $p.Name), $p.Value, $utf8) }
  "Snapshot: $($result.report.snapshotId)"
  "Integrity errors: $(@($result.report.integrityErrors).Count)"
  foreach ($w in $result.report.withheld) { "Withheld $($w.collection)/$($w.id): $($w.reasons -join '; ')" }
} finally {
  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
  Remove-Item $out, "$out.err" -ErrorAction SilentlyContinue
  Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue
}
