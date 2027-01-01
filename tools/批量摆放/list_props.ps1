# 列出物件：看一张地图里用了哪些物件，每种给一个例子的坐标，写进一张表
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Game', 'Project', 'Smithbox'
do { $map = (Read-Host '哪张地图（直接回车用 m60_42_36_00）').Trim().ToLower(); if ($map -eq '') { $map = 'm60_42_36_00' }
  $ok = $map -match '^m\d\d_\d\d_\d\d_\d\d$'; if (-not $ok) { Write-Host '写法是 m60_42_36_00 这样' -ForegroundColor Yellow } } until ($ok)
$tmp = Join-Path ([IO.Path]::GetTempPath()) "list_$PID.tsv"; $out = "$PSScriptRoot\物件_$map.csv"
Invoke-Tool "$PSScriptRoot\bin\PropTable.dll" list $S.Game $S.Project $map $tmp
$rows = @('地图,物件,X,高度,Z,转向,大小,一共几件') + @([IO.File]::ReadAllLines($tmp) | % { $_.Replace("`t", ',') }); [IO.File]::Delete($tmp)
try { [IO.File]::WriteAllLines($out, [string[]]$rows, (New-Object Text.UTF8Encoding $true)) } catch { Stop-Kit "写不进 $out。先在 Excel 里关掉它" }
Write-Host "写在：$out" -ForegroundColor Green
