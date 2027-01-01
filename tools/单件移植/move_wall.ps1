# 单件移植：只问墙的名字和摆放坐标
. "$PSScriptRoot\..\common\读设置.ps1"
. "$PSScriptRoot\..\common\问坐标.ps1"
Assert-Path 'Game', 'Ds2', 'Project', 'Smithbox'
# 想转方向、放大、只做单面，改这三个数
$turn = 0      # 转多少度
$size = 1      # 放大几倍
$both = 1      # 1 两面都看得见，0 只有正面

do { $name = (Read-Host '墙的名字（直接回车用 m0315）').Trim().ToLower(); if ($name -eq '') { $name = 'm0315' }
  $ok = $name -match '^m\d{4}$'; if (-not $ok) { Write-Host '名字是 m 加四个数字，比如 m0315。全部名字双击「列出模型.bat」看' -ForegroundColor Yellow } } until ($ok)
$p = Read-Three '摆在哪里，三个数 X 高度 Z' '30 78.8 -45'
Invoke-Tool "$PSScriptRoot\bin\Mover.dll" wall $S.Game $S.Ds2 $S.Project m10_16_00_00 $name 00 $p[0] $p[1] $p[2] $turn $size $both
Write-Host "文件在你的项目文件夹：$($S.Project)" -ForegroundColor Green
