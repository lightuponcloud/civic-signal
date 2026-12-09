# Minimal static file server using only what ships with Windows PowerShell. Local convenience only:
# any static server works (VS Code "Live Server", `python -m http.server`, nginx, ...). ES modules need http://, not file://.
# Usage: powershell -ExecutionPolicy Bypass -File tools\serve.ps1 [-Port 8000]
param([int]$Port = 8000, [string]$Root = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath($Root).TrimEnd('\')
$mime = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png' }
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "Serving $Root at http://127.0.0.1:$Port/  (site: /site/index.html, tests: /tests/run.html)"
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $rel = [uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ($rel -eq '') { $res.StatusCode = 302; $res.RedirectLocation = '/site/index.html'; continue }
      $path = [IO.Path]::GetFullPath((Join-Path $Root $rel))
      if (-not $path.StartsWith($Root + '\')) { $res.StatusCode = 403; continue }   # no path traversal
      if (Test-Path -LiteralPath $path -PathType Container) { $path = Join-Path $path 'index.html' }
      if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { $res.StatusCode = 404; continue }
      $ext = [IO.Path]::GetExtension($path).ToLower()
      $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-store')
      $bytes = [IO.File]::ReadAllBytes($path)
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch { $res.StatusCode = 500 } finally { $res.Close() }
  }
} finally { $listener.Stop() }
