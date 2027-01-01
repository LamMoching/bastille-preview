# 打开预览：在自己电脑上开一个小网站，只有这台电脑能看，再用浏览器打开它。关掉这个窗口就停了
param([switch]$NoBrowser)
. "$PSScriptRoot\..\common\读设置.ps1"
if (-not (Test-Path -LiteralPath "$PSScriptRoot\数据\scene.json")) { Stop-Kit '还没有数据，先双击「1_导出地图.bat」' }
$web = "$PSScriptRoot\web"; $data = "$PSScriptRoot\数据"; $h = $null
foreach ($port in 8765, 8766, 8767, 8768) { $h = New-Object Net.HttpListener; $h.Prefixes.Add("http://localhost:$port/"); try { $h.Start(); break } catch { $h = $null } }
if (-not $h) { Stop-Kit '8765 到 8768 四个端口都被占了。是不是已经开着几个预览窗口？关掉再来' }
$url = "http://localhost:$port/"; Write-Host "预览开好了：$url" -ForegroundColor Green; Write-Host '看的时候这个窗口不要关。看完把它关掉。'
if (-not $NoBrowser) { Start-Process $url }
$type = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8' }
try {
  while ($h.IsListening) {
    $wait = $h.GetContextAsync(); while (-not $wait.Wait(300)) { }
    $c = $wait.Result
    try {
      $p = $c.Request.Url.AbsolutePath.TrimStart('/'); if ($p -eq '') { $p = 'index.html' }
      # 只给网页自己的文件和三个数据文件，别的一律不给
      $f = if ($p -match '^data/(scene\.json|geo\.bin|tex\.bin)$') { "$data\$($Matches[1])" } elseif ($p -match '^[A-Za-z0-9_\-/]+(\.[A-Za-z0-9_\-]+)+$') { "$web\$($p.Replace('/', '\'))" } else { '' }
      if ($c.Request.HttpMethod -eq 'GET' -and $f -and (Test-Path -LiteralPath $f -PathType Leaf)) {
        $x = $type[[IO.Path]::GetExtension($f)]; $c.Response.ContentType = if ($x) { $x } else { 'application/octet-stream' }; $c.Response.Headers.Add('Cache-Control', 'no-store')
        $s = [IO.File]::OpenRead($f); try { $c.Response.ContentLength64 = $s.Length; $s.CopyTo($c.Response.OutputStream, 1MB) } finally { $s.Close() }
      } else { $c.Response.StatusCode = 404 }
    } catch { } finally { try { $c.Response.Close() } catch { } }
  }
} finally { $h.Close() }
